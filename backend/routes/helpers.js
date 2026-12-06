'use strict';

function parseId(value) {
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) {
    return null;
  }

  const id = Number(value);
  return Number.isSafeInteger(id) ? id : null;
}

function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function validOptionalDate(value) {
  return value === undefined || value === null || value === '' || isValidDate(value);
}

function apiError(statusCode, message, details) {
  const error = new Error(message);
  error.statusCode = statusCode;
  if (details) error.details = details;
  return error;
}

async function withActivityTransaction(pool, userId, actionText, operation) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const outcome = await operation(connection);
    await connection.execute(
      'INSERT INTO activity_logs (user_id, action_text) VALUES (?, ?)',
      [userId, outcome.actionText || actionText]
    );
    await connection.commit();
    return outcome.value;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

function sendDatabaseError(res, error, resource, action) {
  console.error(`${action} ${resource} error:`, error.message);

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
      message: 'A referenced record does not exist',
    });
  }

  if (error.code === 'ER_ROW_IS_REFERENCED_2') {
    return res.status(409).json({
      status: 'error',
      message: `${resource} cannot be deleted because it is referenced by other records`,
    });
  }

  if (error.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({
      status: 'error',
      message: 'A record with the supplied unique value already exists',
    });
  }

  if (
    error.code === 'ER_BAD_NULL_ERROR' ||
    error.code === 'ER_DATA_TOO_LONG' ||
    error.code === 'ER_TRUNCATED_WRONG_VALUE' ||
    error.code === 'ER_WRONG_VALUE_FOR_TYPE'
  ) {
    return res.status(400).json({
      status: 'error',
      message: 'One or more supplied values are invalid',
    });
  }

  return res.status(500).json({
    status: 'error',
    message: `Unable to ${action} ${resource}`,
  });
}

module.exports = {
  parseId,
  isValidDate,
  validOptionalDate,
  apiError,
  withActivityTransaction,
  sendDatabaseError,
};
