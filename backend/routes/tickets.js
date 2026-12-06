'use strict';

const express = require('express');
const { pool } = require('../config/db');
const {
  parseId,
  validOptionalDate,
  apiError,
  withActivityTransaction,
  sendDatabaseError,
} = require('./helpers');
const { requireAdmin } = require('./auth');

const router = express.Router();
const statuses = ['open', 'in_progress', 'resolved', 'closed'];
const priorities = ['low', 'medium', 'high'];
const ticketSelect = `SELECT t.ticket_id, t.project_id, p.project_name, t.title,
                             t.description, t.priority, t.status, t.assigned_to,
                             u.full_name AS assignee_name,
                             DATE_FORMAT(t.due_date, '%Y-%m-%d') AS due_date
                      FROM tickets t
                      JOIN projects p ON p.project_id = t.project_id
                      LEFT JOIN users u ON u.user_id = t.assigned_to`;

function validateTicket(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Request body must be a JSON object' };
  }
  const projectId = Number(body.project_id);
  const assigneeId = body.assigned_to === undefined || body.assigned_to === '' ||
    body.assigned_to === null ? null : Number(body.assigned_to);
  const status = body.status === undefined ? 'open' : body.status;
  const priority = body.priority === undefined ? 'medium' : body.priority;

  if (typeof body.title !== 'string' || !body.title.trim()) {
    return { error: 'title is required' };
  }
  if (!/^[1-9]\d*$/.test(String(body.project_id)) || !Number.isSafeInteger(projectId)) {
    return { error: 'project_id must be a positive integer' };
  }
  if (
    assigneeId !== null &&
    (!/^[1-9]\d*$/.test(String(body.assigned_to)) || !Number.isSafeInteger(assigneeId))
  ) {
    return { error: 'assigned_to must be a positive integer or null' };
  }
  if (!statuses.includes(status) || !priorities.includes(priority)) {
    return { error: 'status or priority is invalid' };
  }
  if (!validOptionalDate(body.due_date)) {
    return { error: 'due_date must use YYYY-MM-DD format' };
  }
  if (body.description !== undefined && body.description !== null && typeof body.description !== 'string') {
    return { error: 'description must be a string or null' };
  }

  return {
    values: [
      projectId,
      body.title.trim(),
      body.description || null,
      priority,
      status,
      assigneeId,
      body.due_date || null,
    ],
  };
}

function validateMemberTicketUpdate(body) {
  const allowedFields = new Set(['title', 'description', 'priority', 'status', 'due_date']);
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Request body must be a JSON object' };
  }
  if (Object.keys(body).some((field) => !allowedFields.has(field))) {
    return { forbidden: true };
  }

  const updates = [];
  if (Object.prototype.hasOwnProperty.call(body, 'title')) {
    if (typeof body.title !== 'string' || !body.title.trim()) {
      return { error: 'title must be a non-empty string' };
    }
    updates.push(['title', body.title.trim()]);
  }
  if (Object.prototype.hasOwnProperty.call(body, 'description')) {
    if (body.description !== null && typeof body.description !== 'string') {
      return { error: 'description must be a string or null' };
    }
    updates.push(['description', body.description || null]);
  }
  if (Object.prototype.hasOwnProperty.call(body, 'priority')) {
    if (!priorities.includes(body.priority)) {
      return { error: 'priority is invalid' };
    }
    updates.push(['priority', body.priority]);
  }
  if (Object.prototype.hasOwnProperty.call(body, 'status')) {
    if (!statuses.includes(body.status)) {
      return { error: 'status is invalid' };
    }
    updates.push(['status', body.status]);
  }
  if (Object.prototype.hasOwnProperty.call(body, 'due_date')) {
    if (!validOptionalDate(body.due_date)) {
      return { error: 'due_date must use YYYY-MM-DD format' };
    }
    updates.push(['due_date', body.due_date || null]);
  }
  if (updates.length === 0) {
    return { error: 'Provide at least one editable ticket field' };
  }
  return { updates };
}

router.get('/', async (req, res) => {
  const memberOnly = req.authUser.role === 'member';
  const visibilityFilter = memberOnly
    ? `WHERE EXISTS (
         SELECT 1 FROM project_members pm
         WHERE pm.project_id = t.project_id AND pm.user_id = ?
       )`
    : '';
  try {
    const [tickets] = await pool.execute(
      `${ticketSelect} ${visibilityFilter} ORDER BY t.ticket_id`,
      memberOnly ? [req.authUser.user_id] : []
    );
    return res.status(200).json({ status: 'success', data: tickets });
  } catch (error) {
    return sendDatabaseError(res, error, 'tickets', 'fetch');
  }
});

router.get('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) {
    return res.status(400).json({ status: 'error', message: 'Invalid ticket ID' });
  }
  try {
    const memberOnly = req.authUser.role === 'member';
    const visibilityFilter = memberOnly
      ? ` AND EXISTS (
            SELECT 1 FROM project_members pm
            WHERE pm.project_id = t.project_id AND pm.user_id = ?
          )`
      : '';
    const [tickets] = await pool.execute(
      `${ticketSelect} WHERE t.ticket_id = ?${visibilityFilter}`,
      memberOnly ? [id, req.authUser.user_id] : [id]
    );
    if (tickets.length === 0) {
      return res.status(404).json({ status: 'error', message: 'Ticket not found' });
    }
    return res.status(200).json({ status: 'success', data: tickets[0] });
  } catch (error) {
    return sendDatabaseError(res, error, 'ticket', 'fetch');
  }
});

router.post('/', requireAdmin, async (req, res) => {
  const validation = validateTicket(req.body);
  if (validation.error) {
    return res.status(400).json({ status: 'error', message: validation.error });
  }
  try {
    const ticketId = await withActivityTransaction(
      pool,
      req.authUser.user_id,
      'Created ticket',
      async (connection) => {
        const [result] = await connection.execute(
          `INSERT INTO tickets
             (project_id, title, description, priority, status, assigned_to, due_date)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          validation.values
        );
        return {
          value: result.insertId,
          actionText: `Created ticket #${result.insertId}`,
        };
      }
    );
    return res.status(201).json({
      status: 'success',
      message: 'Ticket created successfully',
      data: { ticket_id: ticketId },
    });
  } catch (error) {
    return sendDatabaseError(res, error, 'ticket', 'create');
  }
});

router.put('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) {
    return res.status(400).json({ status: 'error', message: 'Invalid ticket ID' });
  }

  if (req.authUser.role === 'member') {
    const validation = validateMemberTicketUpdate(req.body);
    if (validation.forbidden) {
      return res.status(403).json({
        status: 'error',
        message: 'Members cannot change a ticket project or assignee.',
      });
    }
    if (validation.error) {
      return res.status(400).json({ status: 'error', message: validation.error });
    }

    const userId = req.authUser.user_id;
    try {
      await withActivityTransaction(
        pool,
        userId,
        `Updated ticket #${id}`,
        async (connection) => {
          const [tickets] = await connection.execute(
            `SELECT t.ticket_id
             FROM tickets t
             JOIN project_members pm ON pm.project_id = t.project_id
             WHERE t.ticket_id = ? AND pm.user_id = ?
             LIMIT 1 FOR UPDATE`,
            [id, userId]
          );
          if (tickets.length === 0) {
            throw apiError(404, 'Ticket not found');
          }

          const assignments = validation.updates.map(([field]) => `${field} = ?`).join(', ');
          const values = validation.updates.map(([, value]) => value);
          await connection.execute(
            `UPDATE tickets
             SET ${assignments}
             WHERE ticket_id = ?
               AND EXISTS (
                 SELECT 1 FROM project_members pm
                 WHERE pm.project_id = tickets.project_id AND pm.user_id = ?
               )`,
            [...values, id, userId]
          );
          return { value: undefined };
        }
      );
      return res.status(200).json({ status: 'success', message: 'Ticket updated successfully' });
    } catch (error) {
      return sendDatabaseError(res, error, 'ticket', 'update');
    }
  }

  const validation = validateTicket(req.body);
  if (validation.error) {
    return res.status(400).json({ status: 'error', message: validation.error });
  }
  try {
    await withActivityTransaction(
      pool,
      req.authUser.user_id,
      `Updated ticket #${id}`,
      async (connection) => {
        const [tickets] = await connection.execute(
          'SELECT ticket_id FROM tickets WHERE ticket_id = ? FOR UPDATE',
          [id]
        );
        if (tickets.length === 0) {
          throw apiError(404, 'Ticket not found');
        }
        await connection.execute(
          `UPDATE tickets
           SET project_id = ?, title = ?, description = ?, priority = ?, status = ?,
               assigned_to = ?, due_date = ?
           WHERE ticket_id = ?`,
          [...validation.values, id]
        );
        return { value: undefined };
      }
    );
    return res.status(200).json({ status: 'success', message: 'Ticket updated successfully' });
  } catch (error) {
    return sendDatabaseError(res, error, 'ticket', 'update');
  }
});

router.delete('/:id', requireAdmin, async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) {
    return res.status(400).json({ status: 'error', message: 'Invalid ticket ID' });
  }
  try {
    await withActivityTransaction(
      pool,
      req.authUser.user_id,
      `Deleted ticket #${id}`,
      async (connection) => {
        const [tickets] = await connection.execute(
          'SELECT ticket_id FROM tickets WHERE ticket_id = ? FOR UPDATE',
          [id]
        );
        if (tickets.length === 0) {
          throw apiError(404, 'Ticket not found');
        }
        await connection.execute('DELETE FROM tickets WHERE ticket_id = ?', [id]);
        return { value: undefined };
      }
    );
    return res.status(200).json({ status: 'success', message: 'Ticket deleted successfully' });
  } catch (error) {
    return sendDatabaseError(res, error, 'ticket', 'delete');
  }
});

module.exports = router;
