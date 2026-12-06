// Minimal Node.js backend-to-MySQL connection (database link only)
// Install: npm install mysql2 dotenv
// Put credentials in .env; never commit .env to GitHub.

require('dotenv').config();
const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || 'quicksite_crm_db',
  waitForConnections: true,
  connectionLimit: 5
});

async function testDatabaseConnection() {
  const [rows] = await pool.query('SELECT DATABASE() AS connected_database');
  return rows[0].connected_database;
}

module.exports = { pool, testDatabaseConnection };
