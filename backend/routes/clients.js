'use strict';

const express = require('express');
const { pool } = require('../config/db');
const { requireAdmin } = require('./auth');
const {
  apiError,
  withActivityTransaction,
} = require('./helpers');

const router = express.Router();
const requiredTextFields = ['company_name', 'contact_person', 'email'];

function parseId(value) {
  if (!/^[1-9]\d*$/.test(value)) {
    return null;
  }

  const id = Number(value);
  return Number.isSafeInteger(id) ? id : null;
}

function validateClient(body, includeCreator = false) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Request body must be a JSON object' };
  }

  for (const field of requiredTextFields) {
    if (typeof body[field] !== 'string' || body[field].trim() === '') {
      return { error: `${field} is required` };
    }
  }

  if (includeCreator) {
    const creatorId = Number(body.created_by);
    if (
      (typeof body.created_by !== 'number' && typeof body.created_by !== 'string') ||
      !/^[1-9]\d*$/.test(String(body.created_by)) ||
      !Number.isSafeInteger(creatorId)
    ) {
      return { error: 'created_by must be a positive integer' };
    }
  }

  if (
    body.phone !== undefined &&
    body.phone !== null &&
    typeof body.phone !== 'string'
  ) {
    return { error: 'phone must be a string or null' };
  }

  return {
    values: {
      company_name: body.company_name.trim(),
      contact_person: body.contact_person.trim(),
      email: body.email.trim(),
      phone: typeof body.phone === 'string' ? body.phone.trim() || null : null,
      ...(includeCreator ? { created_by: Number(body.created_by) } : {}),
    },
  };
}

function sendDatabaseError(res, error, operation) {
  console.error(`${operation} clients error:`, error.message);

  if (error.statusCode) {
    return res.status(error.statusCode).json({
      status: 'error',
      message: error.message,
      ...(error.details ? { details: error.details } : {}),
    });
  }

  if (error.code === 'ER_NO_REFERENCED_ROW_2') {
    return res.status(400).json({
      status: 'error',
      message: 'created_by must reference an existing user',
    });
  }

  if (error.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({
      status: 'error',
      message: 'A client with that unique value already exists',
    });
  }

  if (error.code === 'ER_ROW_IS_REFERENCED_2') {
    return res.status(409).json({
      status: 'error',
      message: 'Client cannot be deleted because it is linked to existing projects',
    });
  }

  return res.status(500).json({
    status: 'error',
    message: `Unable to ${operation} client${operation === 'fetch' ? 's' : ''}`,
  });
}

router.get('/', async (req, res) => {
  const memberOnly = req.authUser.role === 'member';
  const visibilityFilter = memberOnly
    ? `AND EXISTS (
         SELECT 1
         FROM projects p
         JOIN project_members pm ON pm.project_id = p.project_id
         WHERE p.client_id = c.client_id AND pm.user_id = ?
       )`
    : '';
  try {
    const [clients] = await pool.execute(
      `SELECT c.client_id, c.company_name, c.contact_person, c.email, c.phone,
              c.created_by, c.created_at, u.full_name AS creator_name
       FROM clients c
       JOIN users u ON u.user_id = c.created_by
       WHERE 1 = 1 ${visibilityFilter}
       ORDER BY c.client_id`,
      memberOnly ? [req.authUser.user_id] : []
    );

    return res.status(200).json({ status: 'success', data: clients });
  } catch (error) {
    return sendDatabaseError(res, error, 'fetch');
  }
});

router.get('/:id', async (req, res) => {
  const clientId = parseId(req.params.id);
  if (clientId === null) {
    return res.status(400).json({ status: 'error', message: 'Invalid client ID' });
  }

  const memberOnly = req.authUser.role === 'member';
  const visibilityFilter = memberOnly
    ? ` AND EXISTS (
          SELECT 1
          FROM projects p
          JOIN project_members pm ON pm.project_id = p.project_id
          WHERE p.client_id = c.client_id AND pm.user_id = ?
        )`
    : '';
  try {
    const [clients] = await pool.execute(
      `SELECT c.client_id, c.company_name, c.contact_person, c.email, c.phone,
              c.created_by, c.created_at, u.full_name AS creator_name
       FROM clients c
       JOIN users u ON u.user_id = c.created_by
       WHERE c.client_id = ?${visibilityFilter}`,
      memberOnly ? [clientId, req.authUser.user_id] : [clientId]
    );

    if (clients.length === 0) {
      return res.status(404).json({ status: 'error', message: 'Client not found' });
    }

    return res.status(200).json({ status: 'success', data: clients[0] });
  } catch (error) {
    return sendDatabaseError(res, error, 'fetch');
  }
});

router.post('/', requireAdmin, async (req, res) => {
  const validation = validateClient(req.body, true);
  if (validation.error) {
    return res.status(400).json({ status: 'error', message: validation.error });
  }

  const { values } = validation;
  try {
    const clientId = await withActivityTransaction(
      pool,
      req.authUser.user_id,
      'Created client',
      async (connection) => {
        const [result] = await connection.execute(
          `INSERT INTO clients
             (company_name, contact_person, email, phone, created_by)
           VALUES (?, ?, ?, ?, ?)`,
          [
            values.company_name,
            values.contact_person,
            values.email,
            values.phone,
            values.created_by,
          ]
        );
        return {
          value: result.insertId,
          actionText: `Created client #${result.insertId}`,
        };
      }
    );

    return res.status(201).json({
      status: 'success',
      message: 'Client created successfully',
      data: { client_id: clientId },
    });
  } catch (error) {
    return sendDatabaseError(res, error, 'create');
  }
});

router.put('/:id', requireAdmin, async (req, res) => {
  const clientId = parseId(req.params.id);
  if (clientId === null) {
    return res.status(400).json({ status: 'error', message: 'Invalid client ID' });
  }

  const validation = validateClient(req.body);
  if (validation.error) {
    return res.status(400).json({ status: 'error', message: validation.error });
  }

  const { values } = validation;
  try {
    await withActivityTransaction(
      pool,
      req.authUser.user_id,
      `Updated client #${clientId}`,
      async (connection) => {
        const [existing] = await connection.execute(
          'SELECT client_id FROM clients WHERE client_id = ? FOR UPDATE',
          [clientId]
        );
        if (existing.length === 0) {
          throw apiError(404, 'Client not found');
        }
        await connection.execute(
          `UPDATE clients
           SET company_name = ?, contact_person = ?, email = ?, phone = ?
           WHERE client_id = ?`,
          [
            values.company_name,
            values.contact_person,
            values.email,
            values.phone,
            clientId,
          ]
        );
        return { value: undefined };
      }
    );

    return res.status(200).json({
      status: 'success',
      message: 'Client updated successfully',
    });
  } catch (error) {
    return sendDatabaseError(res, error, 'update');
  }
});

router.delete('/:id', requireAdmin, async (req, res) => {
  const clientId = parseId(req.params.id);
  if (clientId === null) {
    return res.status(400).json({ status: 'error', message: 'Invalid client ID' });
  }

  try {
    await withActivityTransaction(
      pool,
      req.authUser.user_id,
      `Deleted client #${clientId}`,
      async (connection) => {
        const [clients] = await connection.execute(
          'SELECT client_id FROM clients WHERE client_id = ? FOR UPDATE',
          [clientId]
        );
        if (clients.length === 0) {
          throw apiError(404, 'Client not found');
        }

        const [[projects]] = await connection.execute(
          'SELECT COUNT(*) AS total FROM projects WHERE client_id = ?',
          [clientId]
        );
        if (projects.total > 0) {
          throw apiError(
            409,
            `Client cannot be deleted because it is linked to ${projects.total} project(s). Delete or reassign those projects first.`,
            { projectCount: projects.total }
          );
        }

        await connection.execute('DELETE FROM clients WHERE client_id = ?', [clientId]);
        return { value: undefined };
      }
    );

    return res.status(200).json({
      status: 'success',
      message: 'Client deleted successfully',
    });
  } catch (error) {
    return sendDatabaseError(res, error, 'delete');
  }
});

module.exports = router;
