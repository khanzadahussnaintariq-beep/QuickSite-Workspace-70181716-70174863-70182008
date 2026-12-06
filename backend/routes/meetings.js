'use strict';

const express = require('express');
const { pool } = require('../config/db');
const {
  parseId,
  isValidDate,
  apiError,
  withActivityTransaction,
  sendDatabaseError,
} = require('./helpers');
const { requireAdmin } = require('./auth');

const router = express.Router();
const meetingSelect = `SELECT m.meeting_id, m.meeting_title,
                              DATE_FORMAT(m.meeting_date, '%Y-%m-%d') AS meeting_date,
                              m.start_time,
                              m.project_id, p.project_name, m.organizer_id,
                              u.full_name AS organizer_name
                       FROM meetings m
                       LEFT JOIN projects p ON p.project_id = m.project_id
                       JOIN users u ON u.user_id = m.organizer_id`;

function validateMeeting(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Request body must be a JSON object' };
  }
  const organizerId = Number(body.organizer_id);
  const projectId = body.project_id === undefined || body.project_id === '' ||
    body.project_id === null ? null : Number(body.project_id);

  if (typeof body.meeting_title !== 'string' || !body.meeting_title.trim()) {
    return { error: 'meeting_title is required' };
  }
  if (!isValidDate(body.meeting_date)) {
    return { error: 'meeting_date must use YYYY-MM-DD format' };
  }
  if (
    typeof body.start_time !== 'string' ||
    !/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(body.start_time)
  ) {
    return { error: 'start_time must use HH:MM or HH:MM:SS format' };
  }
  if (!/^[1-9]\d*$/.test(String(body.organizer_id)) || !Number.isSafeInteger(organizerId)) {
    return { error: 'organizer_id must be a positive integer' };
  }
  if (
    projectId !== null &&
    (!/^[1-9]\d*$/.test(String(body.project_id)) || !Number.isSafeInteger(projectId))
  ) {
    return { error: 'project_id must be a positive integer or null' };
  }

  return {
    values: [
      body.meeting_title.trim(),
      body.meeting_date,
      body.start_time,
      projectId,
      organizerId,
    ],
  };
}

router.get('/', async (req, res) => {
  const memberOnly = req.authUser.role === 'member';
  const visibilityFilter = memberOnly
    ? `WHERE (
         EXISTS (
           SELECT 1 FROM project_members pm
           WHERE pm.project_id = m.project_id AND pm.user_id = ?
         )
         OR EXISTS (
           SELECT 1 FROM meeting_participants mp
           WHERE mp.meeting_id = m.meeting_id AND mp.user_id = ?
         )
       )`
    : '';
  try {
    const [meetings] = await pool.execute(
      `${meetingSelect} ${visibilityFilter} ORDER BY m.meeting_date, m.start_time`,
      memberOnly ? [req.authUser.user_id, req.authUser.user_id] : []
    );
    return res.status(200).json({ status: 'success', data: meetings });
  } catch (error) {
    return sendDatabaseError(res, error, 'meetings', 'fetch');
  }
});

router.get('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) {
    return res.status(400).json({ status: 'error', message: 'Invalid meeting ID' });
  }
  try {
    const memberOnly = req.authUser.role === 'member';
    const visibilityFilter = memberOnly
      ? ` AND (
            EXISTS (
              SELECT 1 FROM project_members pm
              WHERE pm.project_id = m.project_id AND pm.user_id = ?
            )
            OR EXISTS (
              SELECT 1 FROM meeting_participants mp
              WHERE mp.meeting_id = m.meeting_id AND mp.user_id = ?
            )
          )`
      : '';
    const [meetings] = await pool.execute(
      `${meetingSelect} WHERE m.meeting_id = ?${visibilityFilter}`,
      memberOnly ? [id, req.authUser.user_id, req.authUser.user_id] : [id]
    );
    if (meetings.length === 0) {
      return res.status(404).json({ status: 'error', message: 'Meeting not found' });
    }
    return res.status(200).json({ status: 'success', data: meetings[0] });
  } catch (error) {
    return sendDatabaseError(res, error, 'meeting', 'fetch');
  }
});

router.post('/', requireAdmin, async (req, res) => {
  const validation = validateMeeting(req.body);
  if (validation.error) {
    return res.status(400).json({ status: 'error', message: validation.error });
  }
  try {
    const meetingId = await withActivityTransaction(
      pool,
      req.authUser.user_id,
      'Created meeting',
      async (connection) => {
        const [result] = await connection.execute(
          `INSERT INTO meetings (meeting_title, meeting_date, start_time, project_id, organizer_id)
           VALUES (?, ?, ?, ?, ?)`,
          validation.values
        );
        return {
          value: result.insertId,
          actionText: `Created meeting #${result.insertId}`,
        };
      }
    );
    return res.status(201).json({
      status: 'success',
      message: 'Meeting created successfully',
      data: { meeting_id: meetingId },
    });
  } catch (error) {
    return sendDatabaseError(res, error, 'meeting', 'create');
  }
});

router.put('/:id', requireAdmin, async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) {
    return res.status(400).json({ status: 'error', message: 'Invalid meeting ID' });
  }
  const validation = validateMeeting(req.body);
  if (validation.error) {
    return res.status(400).json({ status: 'error', message: validation.error });
  }
  try {
    await withActivityTransaction(
      pool,
      req.authUser.user_id,
      `Updated meeting #${id}`,
      async (connection) => {
        const [meetings] = await connection.execute(
          'SELECT meeting_id FROM meetings WHERE meeting_id = ? FOR UPDATE',
          [id]
        );
        if (meetings.length === 0) {
          throw apiError(404, 'Meeting not found');
        }
        await connection.execute(
          `UPDATE meetings
           SET meeting_title = ?, meeting_date = ?, start_time = ?, project_id = ?, organizer_id = ?
           WHERE meeting_id = ?`,
          [...validation.values, id]
        );
        return { value: undefined };
      }
    );
    return res.status(200).json({ status: 'success', message: 'Meeting updated successfully' });
  } catch (error) {
    return sendDatabaseError(res, error, 'meeting', 'update');
  }
});

router.delete('/:id', requireAdmin, async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) {
    return res.status(400).json({ status: 'error', message: 'Invalid meeting ID' });
  }
  try {
    const participantCount = await withActivityTransaction(
      pool,
      req.authUser.user_id,
      `Deleted meeting #${id}`,
      async (connection) => {
        const [meetings] = await connection.execute(
          'SELECT meeting_id FROM meetings WHERE meeting_id = ? FOR UPDATE',
          [id]
        );
        if (meetings.length === 0) {
          throw apiError(404, 'Meeting not found');
        }
        const [[participants]] = await connection.execute(
          'SELECT COUNT(*) AS total FROM meeting_participants WHERE meeting_id = ?',
          [id]
        );
        await connection.execute(
          'DELETE FROM meeting_participants WHERE meeting_id = ?',
          [id]
        );
        await connection.execute('DELETE FROM meetings WHERE meeting_id = ?', [id]);
        return { value: participants.total };
      }
    );
    return res.status(200).json({
      status: 'success',
      message: `Meeting deleted successfully along with ${participantCount} participant(s).`,
    });
  } catch (error) {
    return sendDatabaseError(res, error, 'meeting', 'delete');
  }
});

module.exports = router;
