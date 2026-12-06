'use strict';

const express = require('express');
const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');
const { parseId, sendDatabaseError } = require('./helpers');

const router = express.Router();
const userRoles = ['admin', 'member'];

function validateUser(body, creating = false) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Request body must be a JSON object' };
  }
  if (typeof body.full_name !== 'string' || !body.full_name.trim()) {
    return { error: 'full_name is required' };
  }
  if (
    typeof body.email !== 'string' ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim())
  ) {
    return { error: 'A valid email is required' };
  }

  const role = body.role === undefined ? 'member' : body.role;
  if (!userRoles.includes(role)) {
    return { error: 'role must be admin or member' };
  }

  if (creating && (typeof body.password !== 'string' || body.password.length < 8)) {
    return { error: 'password is required and must be at least 8 characters' };
  }
  if (
    !creating &&
    body.password !== undefined &&
    (typeof body.password !== 'string' || body.password.length < 8)
  ) {
    return { error: 'password must be at least 8 characters' };
  }

  return {
    values: {
      full_name: body.full_name.trim(),
      email: body.email.trim(),
      role,
      ...(body.password !== undefined ? { password: body.password } : {}),
    },
  };
}

const publicUserColumns = 'user_id, full_name, email, role, created_at';

router.get('/', async (req, res) => {
  try {
    const [users] = await pool.execute(
      `SELECT ${publicUserColumns} FROM users ORDER BY user_id`
    );
    return res.status(200).json({ status: 'success', data: users });
  } catch (error) {
    return sendDatabaseError(res, error, 'users', 'fetch');
  }
});

router.get('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) {
    return res.status(400).json({ status: 'error', message: 'Invalid user ID' });
  }
  try {
    const [users] = await pool.execute(
      `SELECT ${publicUserColumns} FROM users WHERE user_id = ?`,
      [id]
    );
    if (users.length === 0) {
      return res.status(404).json({ status: 'error', message: 'User not found' });
    }
    return res.status(200).json({ status: 'success', data: users[0] });
  } catch (error) {
    return sendDatabaseError(res, error, 'user', 'fetch');
  }
});

router.post('/', async (req, res) => {
  const validation = validateUser(req.body, true);
  if (validation.error) {
    return res.status(400).json({ status: 'error', message: validation.error });
  }
  const { values } = validation;
  try {
    const passwordHash = await bcrypt.hash(values.password, 10);
    const [result] = await pool.execute(
      'INSERT INTO users (full_name, email, password_hash, role) VALUES (?, ?, ?, ?)',
      [values.full_name, values.email, passwordHash, values.role]
    );
    return res.status(201).json({
      status: 'success',
      message: 'User created successfully',
      data: { user_id: result.insertId },
    });
  } catch (error) {
    return sendDatabaseError(res, error, 'user', 'create');
  }
});

router.put('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) {
    return res.status(400).json({ status: 'error', message: 'Invalid user ID' });
  }
  const validation = validateUser(req.body);
  if (validation.error) {
    return res.status(400).json({ status: 'error', message: validation.error });
  }
  const { values } = validation;
  try {
    const sql = values.password
      ? 'UPDATE users SET full_name = ?, email = ?, role = ?, password_hash = ? WHERE user_id = ?'
      : 'UPDATE users SET full_name = ?, email = ?, role = ? WHERE user_id = ?';
    const parameters = values.password
      ? [
          values.full_name,
          values.email,
          values.role,
          await bcrypt.hash(values.password, 10),
          id,
        ]
      : [values.full_name, values.email, values.role, id];
    const [result] = await pool.execute(sql, parameters);
    if (result.affectedRows === 0) {
      const [existing] = await pool.execute(
        'SELECT user_id FROM users WHERE user_id = ?',
        [id]
      );
      if (existing.length === 0) {
        return res.status(404).json({ status: 'error', message: 'User not found' });
      }
    }
    return res.status(200).json({ status: 'success', message: 'User updated successfully' });
  } catch (error) {
    return sendDatabaseError(res, error, 'user', 'update');
  }
});

router.delete('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) {
    return res.status(400).json({ status: 'error', message: 'Invalid user ID' });
  }
  try {
    const [result] = await pool.execute('DELETE FROM users WHERE user_id = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ status: 'error', message: 'User not found' });
    }
    return res.status(200).json({ status: 'success', message: 'User deleted successfully' });
  } catch (error) {
    return sendDatabaseError(res, error, 'user', 'delete');
  }
});

module.exports = router;
