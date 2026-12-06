'use strict';

const crypto = require('crypto');
const express = require('express');
const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');

const router = express.Router();
const cookieName = 'quicksite_crm_session';
const sessionLifetime = 8 * 60 * 60 * 1000;
const sessions = new Map();
const loginAttempts = new Map();
const allowedRoles = new Set(['admin', 'member']);

function getSessionToken(req) {
  const cookies = (req.headers.cookie || '').split(';');
  const cookie = cookies.find((item) => item.trim().startsWith(`${cookieName}=`));
  return cookie ? cookie.trim().slice(cookieName.length + 1) : null;
}

function clearExpiredEntries(now) {
  for (const [token, session] of sessions) {
    if (session.expiresAt <= now) sessions.delete(token);
  }
  for (const [key, attempt] of loginAttempts) {
    if (attempt.resetAt <= now) loginAttempts.delete(key);
  }
}

function cookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api',
  };
}

async function refreshSessionUser(token, session, res) {
  const [users] = await pool.execute(
    'SELECT user_id, full_name, email, role FROM users WHERE user_id = ? LIMIT 1',
    [session.user.user_id]
  );
  const user = users[0];
  if (!user) {
    sessions.delete(token);
    res.clearCookie(cookieName, cookieOptions());
    return null;
  }

  const role = typeof user.role === 'string' ? user.role.toLowerCase() : '';
  if (!allowedRoles.has(role)) {
    sessions.delete(token);
    res.clearCookie(cookieName, cookieOptions());
    return null;
  }

  session.user = {
    user_id: user.user_id,
    full_name: user.full_name,
    email: user.email,
    role,
  };
  return session.user;
}

router.post('/login', async (req, res) => {
  const { email, password } = req.body || {};
  if (
    typeof email !== 'string' ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
    typeof password !== 'string' ||
    password.length === 0 ||
    password.length > 256
  ) {
    return res.status(400).json({ status: 'error', message: 'Enter a valid email and password.' });
  }

  const now = Date.now();
  clearExpiredEntries(now);
  const attemptKey = req.ip || req.socket.remoteAddress || 'unknown';
  const currentAttempt = loginAttempts.get(attemptKey);
  if (currentAttempt && currentAttempt.count >= 5) {
    return res.status(429).json({
      status: 'error',
      message: 'Too many sign-in attempts. Please wait 15 minutes and try again.',
    });
  }

  try {
    const [users] = await pool.execute(
      `SELECT user_id, full_name, email, role, password_hash
       FROM users WHERE email = ? LIMIT 1`,
      [email.trim()]
    );
    const user = users[0];
    const passwordMatches = user ? await bcrypt.compare(password, user.password_hash) : false;

    if (!passwordMatches) {
      const attempt = currentAttempt && currentAttempt.resetAt > now
        ? currentAttempt
        : { count: 0, resetAt: now + 15 * 60 * 1000 };
      attempt.count += 1;
      loginAttempts.set(attemptKey, attempt);
      return res.status(401).json({ status: 'error', message: 'Email or password is incorrect.' });
    }

    const role = typeof user.role === 'string' ? user.role.toLowerCase() : '';
    if (!allowedRoles.has(role)) {
      return res.status(403).json({ status: 'error', message: 'This account has no valid CRM role.' });
    }

    loginAttempts.delete(attemptKey);
    const token = crypto.randomBytes(32).toString('base64url');
    const sessionUser = {
      user_id: user.user_id,
      full_name: user.full_name,
      email: user.email,
      role,
    };
    sessions.set(token, { user: sessionUser, expiresAt: now + sessionLifetime });
    res.cookie(cookieName, token, {
      ...cookieOptions(),
      maxAge: sessionLifetime,
    });
    return res.status(200).json({
      status: 'success',
      data: { user: sessionUser },
    });
  } catch (error) {
    console.error('Login error:', error.message);
    return res.status(500).json({ status: 'error', message: 'Unable to sign in right now.' });
  }
});

router.get('/session', async (req, res) => {
  const now = Date.now();
  clearExpiredEntries(now);
  const token = getSessionToken(req);
  const session = token ? sessions.get(token) : null;
  if (!session) {
    if (token) res.clearCookie(cookieName, cookieOptions());
    return res.status(200).json({ status: 'success', data: { user: null } });
  }
  try {
    const user = await refreshSessionUser(token, session, res);
    return res.status(200).json({ status: 'success', data: { user } });
  } catch (error) {
    console.error('Session lookup error:', error.message);
    return res.status(500).json({ status: 'error', message: 'Unable to verify the current session.' });
  }
});

router.post('/logout', (req, res) => {
  const token = getSessionToken(req);
  if (token) sessions.delete(token);
  res.clearCookie(cookieName, cookieOptions());
  return res.status(200).json({ status: 'success', message: 'Signed out successfully.' });
});

async function requireAuth(req, res, next) {
  if (req.path === '/health') return next();

  const now = Date.now();
  clearExpiredEntries(now);
  const token = getSessionToken(req);
  const session = token ? sessions.get(token) : null;
  if (!session) {
    if (token) res.clearCookie(cookieName, cookieOptions());
    return res.status(401).json({ status: 'error', message: 'Please sign in to continue.' });
  }

  try {
    const user = await refreshSessionUser(token, session, res);
    if (!user) {
      return res.status(401).json({ status: 'error', message: 'Please sign in to continue.' });
    }
    req.authUser = user;
    return next();
  } catch (error) {
    console.error('Authentication verification error:', error.message);
    return res.status(500).json({ status: 'error', message: 'Unable to verify your sign-in.' });
  }
}

function requireRole(...roles) {
  const acceptedRoles = new Set(roles.map((role) => String(role).toLowerCase()));
  return (req, res, next) => {
    if (!req.authUser) {
      return res.status(401).json({ status: 'error', message: 'Please sign in to continue.' });
    }
    if (!acceptedRoles.has(req.authUser.role)) {
      return res.status(403).json({ status: 'error', message: 'You do not have permission to access this resource.' });
    }
    return next();
  };
}

const requireAdmin = requireRole('admin');

module.exports = { router, requireAuth, requireRole, requireAdmin };
