'use strict';

const path = require('path');
const dotenv = require('dotenv');
const mysql = require('mysql2/promise');

const envPath = path.resolve(__dirname, '..', '..', '.env');
const envResult = dotenv.config({ path: envPath, override: true });

if (envResult.error) {
  throw new Error(`Unable to load root environment file at ${envPath}: ${envResult.error.message}`);
}

const requiredVariables = ['DB_HOST', 'DB_PORT', 'DB_USER', 'DB_PASSWORD', 'DB_NAME'];
const missingVariables = requiredVariables.filter(
  (name) => !Object.prototype.hasOwnProperty.call(envResult.parsed, name)
);

if (missingVariables.length > 0) {
  throw new Error(`Missing required variables in root .env: ${missingVariables.join(', ')}`);
}

if (process.env.DB_NAME !== 'quicksite_crm_db') {
  throw new Error('DB_NAME in root .env must be quicksite_crm_db.');
}

const port = Number(process.env.DB_PORT);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('DB_PORT in root .env must be an integer from 1 to 65535.');
}

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

async function testDatabaseConnection() {
  const [rows] = await pool.query(
    'SELECT DATABASE() AS databaseName, VERSION() AS serverVersion, @@version_comment AS versionComment'
  );
  const server = rows[0];
  const serverDetails = `${server.serverVersion} ${server.versionComment}`;

  if (server.databaseName !== 'quicksite_crm_db') {
    throw new Error(`Connected to unexpected database: ${server.databaseName}`);
  }

  if (/mariadb/i.test(serverDetails) || !/^8\.0\./.test(server.serverVersion)) {
    throw new Error(`Expected MySQL Server 8.0; connected server reports ${serverDetails}.`);
  }

  return server;
}

module.exports = { pool, testDatabaseConnection };
