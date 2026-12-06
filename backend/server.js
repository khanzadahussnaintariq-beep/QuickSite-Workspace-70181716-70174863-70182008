
'use strict';

const express = require('express');
const cors = require('cors');
const { pool, testDatabaseConnection } = require('./config/db');
const { router: authRouter, requireAuth, requireAdmin } = require('./routes/auth');
const clientsRouter = require('./routes/clients');
const projectsRouter = require('./routes/projects');
const usersRouter = require('./routes/users');
const ticketsRouter = require('./routes/tickets');
const meetingsRouter = require('./routes/meetings');
const projectMembersRouter = require('./routes/projectMembers');
const meetingParticipantsRouter = require('./routes/meetingParticipants');
const activityLogsRouter = require('./routes/activityLogs');

const app = express();
const PORT = process.env.API_PORT || 5000;
const allowedOrigins = new Set([
  process.env.FRONTEND_ORIGIN,
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
].filter(Boolean));

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.has(origin)) {
      return callback(null, true);
    }
    return callback(null, false);
  },
  credentials: true,
}));
app.use(express.json());
app.use('/api/auth', authRouter);
app.use('/api', requireAuth);
app.use('/api/clients', clientsRouter);
app.use('/api/projects', projectsRouter);
app.use('/api/users', requireAdmin, usersRouter);
app.use('/api/tickets', ticketsRouter);
app.use('/api/meetings', meetingsRouter);
app.use('/api/projects', requireAdmin, projectMembersRouter);
app.use('/api/meetings', requireAdmin, meetingParticipantsRouter);
app.use('/api/activity-logs', requireAdmin, activityLogsRouter);

app.get('/', (req, res) => {
  res.json({
    message: 'QuickSite CRM API is running',
    status: 'success'
  });
});

app.get('/api/health', async (req, res) => {
  try {
    const database = await testDatabaseConnection();

    res.json({
      status: 'success',
      message: 'Backend and database connected successfully',
      database: database.databaseName,
      mysqlVersion: database.serverVersion
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'Database connection failed'
    });
  }
});

app.get('/api/dashboard/stats', async (req, res) => {
  try {
    let totals;
    if (req.authUser.role === 'admin') {
      const [[users]] = await pool.execute('SELECT COUNT(*) AS total FROM users');
      const [[clients]] = await pool.execute('SELECT COUNT(*) AS total FROM clients');
      const [[projects]] = await pool.execute('SELECT COUNT(*) AS total FROM projects');
      const [[tickets]] = await pool.execute('SELECT COUNT(*) AS total FROM tickets');
      const [[meetings]] = await pool.execute('SELECT COUNT(*) AS total FROM meetings');
      totals = {
        totalUsers: users.total,
        totalClients: clients.total,
        totalProjects: projects.total,
        totalTickets: tickets.total,
        totalMeetings: meetings.total,
      };
    } else {
      const userId = req.authUser.user_id;
      const [[clients]] = await pool.execute(
        `SELECT COUNT(DISTINCT p.client_id) AS total
         FROM project_members pm
         JOIN projects p ON p.project_id = pm.project_id
         WHERE pm.user_id = ?`,
        [userId]
      );
      const [[projects]] = await pool.execute(
        'SELECT COUNT(DISTINCT project_id) AS total FROM project_members WHERE user_id = ?',
        [userId]
      );
      const [[tickets]] = await pool.execute(
        `SELECT COUNT(*) AS total
         FROM tickets t
         WHERE EXISTS (
           SELECT 1 FROM project_members pm
           WHERE pm.project_id = t.project_id AND pm.user_id = ?
         )`,
        [userId]
      );
      const [[meetings]] = await pool.execute(
        `SELECT COUNT(*) AS total
         FROM meetings m
         WHERE EXISTS (
           SELECT 1 FROM project_members pm
           WHERE pm.project_id = m.project_id AND pm.user_id = ?
         ) OR EXISTS (
           SELECT 1 FROM meeting_participants mp
           WHERE mp.meeting_id = m.meeting_id AND mp.user_id = ?
         )`,
        [userId, userId]
      );
      totals = {
        totalClients: clients.total,
        totalProjects: projects.total,
        totalTickets: tickets.total,
        totalMeetings: meetings.total,
      };
    }

    res.json({
      status: 'success',
      data: totals,
    });
  } catch (error) {
    console.error('Dashboard error:', error.message);

    res.status(500).json({
      status: 'error',
      message: 'Unable to load dashboard statistics'
    });
  }
});

app.use((req, res) => {
  res.status(404).json({
    status: 'error',
    message: 'API route not found'
  });
});

async function startServer() {
  try {
    await testDatabaseConnection();

    app.listen(PORT, () => {
      console.log(`QuickSite CRM backend running on http://localhost:${PORT}`);
      console.log(`Health API: http://localhost:${PORT}/api/health`);
      console.log(`Dashboard API: http://localhost:${PORT}/api/dashboard/stats`);
    });
  } catch (error) {
    console.error('Server startup failed:', error.message);
    process.exit(1);
  }
}

process.on('SIGINT', async () => {
  await pool.end();
  process.exit(0);
});

startServer();
