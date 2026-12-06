'use strict';

const express = require('express');
const { pool } = require('../config/db');
const {
  parseId,
  apiError,
  withActivityTransaction,
  sendDatabaseError,
} = require('./helpers');

const router = express.Router();
const statuses = ['invited', 'accepted', 'declined'];

router.get('/:meetingId/participants', async (req, res) => {
  const meetingId = parseId(req.params.meetingId);
  if (meetingId === null) {
    return res.status(400).json({ status: 'error', message: 'Invalid meeting ID' });
  }
  try {
    const [participants] = await pool.execute(
      `SELECT mp.meeting_id, mp.user_id, u.full_name, u.email, mp.attendance_status
       FROM meeting_participants mp
       JOIN users u ON u.user_id = mp.user_id
       WHERE mp.meeting_id = ?
       ORDER BY u.full_name`,
      [meetingId]
    );
    return res.status(200).json({ status: 'success', data: participants });
  } catch (error) {
    return sendDatabaseError(res, error, 'meeting participants', 'fetch');
  }
});

router.post('/:meetingId/participants', async (req, res) => {
  const meetingId = parseId(req.params.meetingId);
  const userId = req.body && parseId(String(req.body.user_id));
  const status = req.body && req.body.attendance_status === undefined
    ? 'invited'
    : req.body && req.body.attendance_status;
  if (meetingId === null || userId === null) {
    return res.status(400).json({ status: 'error', message: 'Valid meeting_id and user_id are required' });
  }
  if (!statuses.includes(status)) {
    return res.status(400).json({ status: 'error', message: 'attendance_status is invalid' });
  }
  try {
    await withActivityTransaction(
      pool,
      req.authUser.user_id,
      `Added participant #${userId} to meeting #${meetingId}`,
      async (connection) => {
        await connection.execute(
          `INSERT INTO meeting_participants (meeting_id, user_id, attendance_status)
           VALUES (?, ?, ?)`,
          [meetingId, userId, status]
        );
        return { value: undefined };
      }
    );
    return res.status(201).json({ status: 'success', message: 'Meeting participant added' });
  } catch (error) {
    return sendDatabaseError(res, error, 'meeting participant', 'create');
  }
});

router.put('/:meetingId/participants/:userId', async (req, res) => {
  const meetingId = parseId(req.params.meetingId);
  const userId = parseId(req.params.userId);
  const status = req.body && req.body.attendance_status;
  if (meetingId === null || userId === null) {
    return res.status(400).json({ status: 'error', message: 'Invalid meeting or user ID' });
  }
  if (!statuses.includes(status)) {
    return res.status(400).json({ status: 'error', message: 'attendance_status is invalid' });
  }
  try {
    await withActivityTransaction(
      pool,
      req.authUser.user_id,
      `Updated participant #${userId} on meeting #${meetingId}`,
      async (connection) => {
        const [existing] = await connection.execute(
          'SELECT meeting_id FROM meeting_participants WHERE meeting_id = ? AND user_id = ? FOR UPDATE',
          [meetingId, userId]
        );
        if (existing.length === 0) {
          throw apiError(404, 'Meeting participant not found');
        }
        await connection.execute(
          `UPDATE meeting_participants SET attendance_status = ?
           WHERE meeting_id = ? AND user_id = ?`,
          [status, meetingId, userId]
        );
        return { value: undefined };
      }
    );
    return res.status(200).json({ status: 'success', message: 'Meeting participant updated' });
  } catch (error) {
    return sendDatabaseError(res, error, 'meeting participant', 'update');
  }
});

router.delete('/:meetingId/participants/:userId', async (req, res) => {
  const meetingId = parseId(req.params.meetingId);
  const userId = parseId(req.params.userId);
  if (meetingId === null || userId === null) {
    return res.status(400).json({ status: 'error', message: 'Invalid meeting or user ID' });
  }
  try {
    await withActivityTransaction(
      pool,
      req.authUser.user_id,
      `Removed participant #${userId} from meeting #${meetingId}`,
      async (connection) => {
        const [existing] = await connection.execute(
          'SELECT meeting_id FROM meeting_participants WHERE meeting_id = ? AND user_id = ? FOR UPDATE',
          [meetingId, userId]
        );
        if (existing.length === 0) {
          throw apiError(404, 'Meeting participant not found');
        }
        await connection.execute(
          'DELETE FROM meeting_participants WHERE meeting_id = ? AND user_id = ?',
          [meetingId, userId]
        );
        return { value: undefined };
      }
    );
    return res.status(200).json({ status: 'success', message: 'Meeting participant removed' });
  } catch (error) {
    return sendDatabaseError(res, error, 'meeting participant', 'delete');
  }
});

module.exports = router;
