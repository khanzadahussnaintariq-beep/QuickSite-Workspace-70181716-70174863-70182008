'use strict';

const express = require('express');
const { pool } = require('../config/db');
const { sendDatabaseError } = require('./helpers');

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const [logs] = await pool.execute(
      `SELECT a.log_id, a.user_id, u.full_name, a.action_text, a.log_time
       FROM activity_logs a
       JOIN users u ON u.user_id = a.user_id
       ORDER BY a.log_time DESC, a.log_id DESC`
    );
    return res.status(200).json({ status: 'success', data: logs });
  } catch (error) {
    return sendDatabaseError(res, error, 'activity logs', 'fetch');
  }
});

module.exports = router;
