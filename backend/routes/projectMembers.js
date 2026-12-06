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

const router = express.Router();

router.get('/:projectId/members', async (req, res) => {
  const projectId = parseId(req.params.projectId);
  if (projectId === null) {
    return res.status(400).json({ status: 'error', message: 'Invalid project ID' });
  }
  try {
    const [members] = await pool.execute(
      `SELECT pm.project_id, pm.user_id, u.full_name, u.email,
              pm.member_role, DATE_FORMAT(pm.assigned_date, '%Y-%m-%d') AS assigned_date
       FROM project_members pm
       JOIN users u ON u.user_id = pm.user_id
       WHERE pm.project_id = ?
       ORDER BY u.full_name`,
      [projectId]
    );
    return res.status(200).json({ status: 'success', data: members });
  } catch (error) {
    return sendDatabaseError(res, error, 'project members', 'fetch');
  }
});

router.post('/:projectId/members', async (req, res) => {
  const projectId = parseId(req.params.projectId);
  const userId = req.body && parseId(String(req.body.user_id));
  const memberRole = req.body && req.body.member_role === undefined
    ? 'Developer'
    : req.body && req.body.member_role;
  const assignedDate = req.body && (req.body.assigned_date || null);
  if (projectId === null || userId === null) {
    return res.status(400).json({ status: 'error', message: 'Valid project_id and user_id are required' });
  }
  if (typeof memberRole !== 'string' || !memberRole.trim() || memberRole.length > 40) {
    return res.status(400).json({ status: 'error', message: 'member_role is invalid' });
  }
  if (!validOptionalDate(assignedDate)) {
    return res.status(400).json({ status: 'error', message: 'assigned_date must use YYYY-MM-DD format' });
  }
  try {
    await withActivityTransaction(
      pool,
      req.authUser.user_id,
      `Assigned member #${userId} to project #${projectId}`,
      async (connection) => {
        const [members] = await connection.execute(
          "SELECT user_id FROM users WHERE user_id = ? AND LOWER(role) = 'member'",
          [userId]
        );
        if (members.length === 0) {
          throw apiError(400, 'user_id must reference an existing Member account');
        }
        await connection.execute(
          `INSERT INTO project_members (project_id, user_id, member_role, assigned_date)
           VALUES (?, ?, ?, ?)`,
          [projectId, userId, memberRole.trim(), assignedDate]
        );
        return { value: undefined };
      }
    );
    return res.status(201).json({ status: 'success', message: 'Project member added' });
  } catch (error) {
    return sendDatabaseError(res, error, 'project member', 'create');
  }
});

router.put('/:projectId/members/:userId', async (req, res) => {
  const projectId = parseId(req.params.projectId);
  const userId = parseId(req.params.userId);
  const body = req.body;
  if (projectId === null || userId === null) {
    return res.status(400).json({ status: 'error', message: 'Invalid project or user ID' });
  }
  if (!body || typeof body.member_role !== 'string' || !body.member_role.trim() || body.member_role.length > 40) {
    return res.status(400).json({ status: 'error', message: 'member_role is required and must be at most 40 characters' });
  }
  const assignedDate = body.assigned_date || null;
  if (!validOptionalDate(assignedDate)) {
    return res.status(400).json({ status: 'error', message: 'assigned_date must use YYYY-MM-DD format' });
  }
  try {
    await withActivityTransaction(
      pool,
      req.authUser.user_id,
      `Updated member #${userId} assignment on project #${projectId}`,
      async (connection) => {
        const [existing] = await connection.execute(
          'SELECT project_id FROM project_members WHERE project_id = ? AND user_id = ? FOR UPDATE',
          [projectId, userId]
        );
        if (existing.length === 0) {
          throw apiError(404, 'Project member not found');
        }
        await connection.execute(
          `UPDATE project_members SET member_role = ?, assigned_date = ?
           WHERE project_id = ? AND user_id = ?`,
          [body.member_role.trim(), assignedDate, projectId, userId]
        );
        return { value: undefined };
      }
    );
    return res.status(200).json({ status: 'success', message: 'Project member updated' });
  } catch (error) {
    return sendDatabaseError(res, error, 'project member', 'update');
  }
});

router.delete('/:projectId/members/:userId', async (req, res) => {
  const projectId = parseId(req.params.projectId);
  const userId = parseId(req.params.userId);
  if (projectId === null || userId === null) {
    return res.status(400).json({ status: 'error', message: 'Invalid project or user ID' });
  }
  try {
    await withActivityTransaction(
      pool,
      req.authUser.user_id,
      `Removed member #${userId} from project #${projectId}`,
      async (connection) => {
        const [existing] = await connection.execute(
          'SELECT project_id FROM project_members WHERE project_id = ? AND user_id = ? FOR UPDATE',
          [projectId, userId]
        );
        if (existing.length === 0) {
          throw apiError(404, 'Project member not found');
        }
        await connection.execute(
          'DELETE FROM project_members WHERE project_id = ? AND user_id = ?',
          [projectId, userId]
        );
        return { value: undefined };
      }
    );
    return res.status(200).json({ status: 'success', message: 'Project member removed' });
  } catch (error) {
    return sendDatabaseError(res, error, 'project member', 'delete');
  }
});

module.exports = router;
