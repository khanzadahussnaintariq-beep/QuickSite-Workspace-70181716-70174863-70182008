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
const projectStatuses = ['planning', 'in_progress', 'on_hold', 'completed'];

function validateProject(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Request body must be a JSON object' };
  }

  const clientId = Number(body.client_id);
  const managerId = Number(body.manager_id);
  const status = body.status === undefined ? 'planning' : body.status;
  const budget = body.budget === undefined || body.budget === '' ? null : Number(body.budget);
  const memberId = body.member_id === undefined || body.member_id === '' || body.member_id === null
    ? null
    : Number(body.member_id);

  if (typeof body.project_name !== 'string' || !body.project_name.trim()) {
    return { error: 'project_name is required' };
  }
  if (
    !/^[1-9]\d*$/.test(String(body.client_id)) ||
    !Number.isSafeInteger(clientId) ||
    !/^[1-9]\d*$/.test(String(body.manager_id)) ||
    !Number.isSafeInteger(managerId)
  ) {
    return { error: 'client_id and manager_id must be positive integers' };
  }
  if (
    memberId !== null &&
    (!/^[1-9]\d*$/.test(String(body.member_id)) || !Number.isSafeInteger(memberId))
  ) {
    return { error: 'member_id must be a positive integer or null' };
  }
  if (body.description !== undefined && body.description !== null && typeof body.description !== 'string') {
    return { error: 'description must be a string or null' };
  }
  if (!projectStatuses.includes(status)) {
    return { error: 'status is invalid' };
  }
  if (!validOptionalDate(body.start_date) || !validOptionalDate(body.deadline)) {
    return { error: 'start_date and deadline must use YYYY-MM-DD format' };
  }
  if (budget !== null && (!Number.isFinite(budget) || budget < 0)) {
    return { error: 'budget must be a non-negative number or null' };
  }

  return {
    values: [
      body.project_name.trim(),
      body.description || null,
      clientId,
      managerId,
      status,
      body.start_date || null,
      body.deadline || null,
      budget,
    ],
    memberId,
  };
}

async function ensureMember(connection, memberId) {
  const [members] = await connection.execute(
    "SELECT user_id FROM users WHERE user_id = ? AND LOWER(role) = 'member'",
    [memberId]
  );
  if (members.length === 0) {
    throw apiError(400, 'member_id must reference an existing Member account');
  }
}

const projectSelect = `SELECT p.project_id, p.project_name, p.description, p.client_id,
                              c.company_name, p.manager_id, u.full_name AS manager_name,
                              p.status, DATE_FORMAT(p.start_date, '%Y-%m-%d') AS start_date,
                              DATE_FORMAT(p.deadline, '%Y-%m-%d') AS deadline, p.budget
                       FROM projects p
                       JOIN clients c ON c.client_id = p.client_id
                       JOIN users u ON u.user_id = p.manager_id`;

router.get('/', async (req, res) => {
  const memberOnly = req.authUser.role === 'member';
  const visibilityFilter = memberOnly
    ? `WHERE EXISTS (
         SELECT 1 FROM project_members pm
         WHERE pm.project_id = p.project_id AND pm.user_id = ?
       )`
    : '';
  try {
    const [projects] = await pool.execute(
      `${projectSelect} ${visibilityFilter} ORDER BY p.project_id`,
      memberOnly ? [req.authUser.user_id] : []
    );
    return res.status(200).json({ status: 'success', data: projects });
  } catch (error) {
    return sendDatabaseError(res, error, 'projects', 'fetch');
  }
});

router.get('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) {
    return res.status(400).json({ status: 'error', message: 'Invalid project ID' });
  }

  const memberOnly = req.authUser.role === 'member';
  const visibilityFilter = memberOnly
    ? ` AND EXISTS (
          SELECT 1 FROM project_members pm
          WHERE pm.project_id = p.project_id AND pm.user_id = ?
        )`
    : '';
  try {
    const [projects] = await pool.execute(
      `${projectSelect} WHERE p.project_id = ?${visibilityFilter}`,
      memberOnly ? [id, req.authUser.user_id] : [id]
    );
    if (projects.length === 0) {
      return res.status(404).json({ status: 'error', message: 'Project not found' });
    }
    return res.status(200).json({ status: 'success', data: projects[0] });
  } catch (error) {
    return sendDatabaseError(res, error, 'project', 'fetch');
  }
});

router.post('/', requireAdmin, async (req, res) => {
  const validation = validateProject(req.body);
  if (validation.error) {
    return res.status(400).json({ status: 'error', message: validation.error });
  }

  try {
    const projectId = await withActivityTransaction(
      pool,
      req.authUser.user_id,
      'Created project',
      async (connection) => {
        const [result] = await connection.execute(
          `INSERT INTO projects
             (project_name, description, client_id, manager_id, status, start_date, deadline, budget)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          validation.values
        );
        if (validation.memberId !== null) {
          await ensureMember(connection, validation.memberId);
          await connection.execute(
            `INSERT INTO project_members (project_id, user_id, member_role, assigned_date)
             VALUES (?, ?, 'Developer', CURRENT_DATE)`,
            [result.insertId, validation.memberId]
          );
        }
        return {
          value: result.insertId,
          actionText: validation.memberId === null
            ? `Created project #${result.insertId}`
            : `Created project #${result.insertId} and assigned member #${validation.memberId}`,
        };
      }
    );
    return res.status(201).json({
      status: 'success',
      message: 'Project created successfully',
      data: { project_id: projectId },
    });
  } catch (error) {
    return sendDatabaseError(res, error, 'project', 'create');
  }
});

router.put('/:id', requireAdmin, async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) {
    return res.status(400).json({ status: 'error', message: 'Invalid project ID' });
  }

  const validation = validateProject(req.body);
  if (validation.error) {
    return res.status(400).json({ status: 'error', message: validation.error });
  }

  try {
    await withActivityTransaction(
      pool,
      req.authUser.user_id,
      `Updated project #${id}`,
      async (connection) => {
        const [existing] = await connection.execute(
          'SELECT project_id FROM projects WHERE project_id = ? FOR UPDATE',
          [id]
        );
        if (existing.length === 0) {
          throw apiError(404, 'Project not found');
        }
        await connection.execute(
          `UPDATE projects
           SET project_name = ?, description = ?, client_id = ?, manager_id = ?,
               status = ?, start_date = ?, deadline = ?, budget = ?
           WHERE project_id = ?`,
          [...validation.values, id]
        );
        let actionText = `Updated project #${id}`;
        if (validation.memberId !== null) {
          await ensureMember(connection, validation.memberId);
          const [assignments] = await connection.execute(
            'SELECT project_id FROM project_members WHERE project_id = ? AND user_id = ?',
            [id, validation.memberId]
          );
          if (assignments.length === 0) {
            await connection.execute(
              `INSERT INTO project_members (project_id, user_id, member_role, assigned_date)
               VALUES (?, ?, 'Developer', CURRENT_DATE)`,
              [id, validation.memberId]
            );
            actionText += ` and assigned member #${validation.memberId}`;
          }
        }
        return { value: undefined, actionText };
      }
    );
    return res.status(200).json({ status: 'success', message: 'Project updated successfully' });
  } catch (error) {
    return sendDatabaseError(res, error, 'project', 'update');
  }
});

router.delete('/:id', requireAdmin, async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) {
    return res.status(400).json({ status: 'error', message: 'Invalid project ID' });
  }

  try {
    const deleted = await withActivityTransaction(
      pool,
      req.authUser.user_id,
      `Deleted project #${id}`,
      async (connection) => {
        const [projects] = await connection.execute(
          'SELECT project_id FROM projects WHERE project_id = ? FOR UPDATE',
          [id]
        );
        if (projects.length === 0) {
          throw apiError(404, 'Project not found');
        }

        const [[ticketCount]] = await connection.execute(
          'SELECT COUNT(*) AS total FROM tickets WHERE project_id = ?',
          [id]
        );
        const [[meetingCount]] = await connection.execute(
          'SELECT COUNT(*) AS total FROM meetings WHERE project_id = ?',
          [id]
        );
        const [[memberCount]] = await connection.execute(
          'SELECT COUNT(*) AS total FROM project_members WHERE project_id = ?',
          [id]
        );
        const [[participantCount]] = await connection.execute(
          `SELECT COUNT(*) AS total
           FROM meeting_participants mp
           JOIN meetings m ON m.meeting_id = mp.meeting_id
           WHERE m.project_id = ?`,
          [id]
        );

        await connection.execute(
          `DELETE FROM meeting_participants
           WHERE meeting_id IN (SELECT meeting_id FROM meetings WHERE project_id = ?)`,
          [id]
        );
        await connection.execute('DELETE FROM meetings WHERE project_id = ?', [id]);
        await connection.execute('DELETE FROM tickets WHERE project_id = ?', [id]);
        await connection.execute('DELETE FROM project_members WHERE project_id = ?', [id]);
        await connection.execute('DELETE FROM projects WHERE project_id = ?', [id]);

        return {
          value: {
            ticketCount: ticketCount.total,
            meetingCount: meetingCount.total,
            memberCount: memberCount.total,
            participantCount: participantCount.total,
          },
        };
      }
    );
    const dependencySummary = [
      `${deleted.ticketCount} ticket(s)`,
      `${deleted.meetingCount} meeting(s)`,
      `${deleted.memberCount} member assignment(s)`,
      `${deleted.participantCount} meeting participant(s)`,
    ].join(', ');
    return res.status(200).json({
      status: 'success',
      message: `Project deleted successfully along with ${dependencySummary}.`,
      data: deleted,
    });
  } catch (error) {
    return sendDatabaseError(res, error, 'project', 'delete');
  }
});

module.exports = router;
