'use strict';

async function main() {
  let pool;

  try {
    const database = require('../config/db');
    pool = database.pool;
    const server = await database.testDatabaseConnection();
    console.log(`Connected successfully to ${server.databaseName}.`);
    console.log(`Server: MySQL ${server.serverVersion} (${server.versionComment}).`);
  } catch (error) {
    console.error(`Database connection test failed: ${error.message}`);
    process.exitCode = 1;
  } finally {
    if (pool) {
      await pool.end();
    }
  }
}

main().catch((error) => {
  console.error(`Database test could not finish: ${error.message}`);
  process.exitCode = 1;
});
