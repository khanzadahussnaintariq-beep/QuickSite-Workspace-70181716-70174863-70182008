# QuickSite CRM Database and Backend Setup

## Database target

- Database name: `quicksite_crm_db`
- Server: MySQL Server 8.0 (not MariaDB)
- Backend connection: Node.js with `mysql2/promise` and `dotenv`

The backend reads credentials only from the workspace-root `.env` file and requires `DB_NAME=quicksite_crm_db`. The connection test verifies the selected database and rejects MariaDB or a server version other than MySQL 8.0.

## Configure the root `.env`

Open the VS Code terminal at the workspace root and run this in PowerShell:

```powershell
if (-not (Test-Path .env)) {
  Copy-Item .env.example .env
} else {
  Write-Output ".env already exists; it was not overwritten."
}
code .env
```

Fill in the local MySQL account values while keeping the variable names and database name:

```dotenv
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password_here
DB_NAME=quicksite_crm_db
```

The application requires all five variables to be present in root `.env`. `DB_HOST=127.0.0.1` assumes MySQL is running on this computer; use the actual MySQL server host for a shared/remote server. VS Code SQLTools connection settings do not configure this Node.js connection. An empty `DB_PASSWORD` is allowed if that is how the MySQL account is configured. Do not share or commit `.env`; `.gitignore` excludes it. Do not create a second credentials file under `backend/` or `database/`.

## Install backend dependencies

From the VS Code terminal, run:

```powershell
Set-Location backend
npm install mysql2 dotenv
```

This installs the two direct dependencies in `backend/package.json` and creates `backend/package-lock.json`. Do not install MariaDB drivers or additional database packages.

## Test the connection

Make sure MySQL Server 8.0 is running, and that `quicksite_crm_db` has already been created. From the `backend` directory, run:

```powershell
npm run test:db
```

Or, from the workspace root:

```powershell
node backend/scripts/test-db.js
```

On success, the test prints the connected database and MySQL server version. On failure it prints the connection/configuration error and exits with a non-zero status. It issues a read-only `SELECT` to verify the connection; it does not create, seed, or modify any database or table.

The backend connection pool can be imported from backend code:

```js
const { pool } = require('./config/db');

const [rows] = await pool.execute(
  'SELECT id, full_name, email FROM users WHERE status = ?',
  ['active']
);
```

Use the import path relative to the importing backend file. Close the pool when the backend shuts down.

## Schema and seed files

In MySQL Workbench, open `database/schema.sql` and execute it manually to create `quicksite_crm_db`. This setup does not run SQL scripts automatically. Do not use the project connection test to run DDL or seed data.

**Important: the current schema, seed, and runner are not compatible.** The current `schema.sql` uses legacy columns such as `users.user_id` and `projects.project_name`; `seed.sql` expects columns such as `users.id` and `projects.title`. In addition, the current `database/seed_runner.js` contains connection-pool code and does not execute `seed.sql`. Do not run `seed.sql` or treat `seed_runner.js` as a seed command until these files have been reconciled. The schema and seed were left unchanged for this backend configuration task.

The schema targets the required database name `quicksite_crm_db`. It is separate from the practice database `quicksite_crm`; do not change or use that database for this project.

## CRM sign-in

The CRM sign-in checks `users.email` and the bcrypt value in `users.password_hash`. It does not provide a default password or a demo login. A valid account must already have a bcrypt password hash before anyone can sign in; the seeded demo placeholder values are not passwords. Do not store a plain-text password in this column.

After sign-in, the backend issues an HTTP-only, same-site session cookie for up to eight hours. Sessions are held in backend memory, so restarting the backend signs everyone out. The dashboard and data APIs require this session; the health check remains available without signing in. The frontend is allowed to call the API from the local Vite and preview origins on `localhost` or `127.0.0.1`.
