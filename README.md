# QuickSite CRM

QuickSite CRM is a web application for managing clients, projects, tickets, meetings, team members, project files, and team messages. It uses a React frontend, an Express API, and MySQL for application data.

## Group members

- [Abdul Raheem Dhuddi - 70174863]
- [Khanzada Hussnain Tariq - 70181716]
- [Saqib Idrees - 70182008 ]

## Technologies

- React 18 and Vite
- Node.js and Express 5
- MySQL 8.0 with `mysql2`
- JavaScript, HTML, and CSS

The application uses MySQL. Supabase and PostgreSQL are not required to run the CRM.

## Main features

- Sign-in with role-based access
- Dashboard overview
- Client, project, team, ticket, and meeting management
- Project files and project-member management
- Project and direct messages with attachments
- Admin developer area for API keys and webhook deliveries

## Data structures used in the application

These are implementations or database features used by the CRM, not separate theoretical examples:

| Structure or algorithm | Where it is used |
| --- | --- |
| Arrays | Frontend lists and JavaScript API results hold collections of CRM records. |
| `Map` (hash map) | `frontend/src/lib/dataStructures.js` provides `createLookupMap`; Messages and Developer pages use keyed record lookups. |
| Stack | `EditorHistoryStack` in `frontend/src/lib/dataStructures.js` provides project-description undo and redo. |
| FIFO queue | `backend/services/webhookQueue.js` stores and processes webhook deliveries in MySQL. |
| SHA-256 | API keys are stored as hashes; uploaded project/message files also have SHA-256 checksums. Passwords use bcrypt, not SHA-256. |
| MySQL/InnoDB B-tree indexes | Primary, unique, and secondary indexes declared in the MySQL schema and migrations support indexed lookups and ordered queries. |

Linked lists, AVL trees, binary heaps, and graph traversal algorithms (BFS/DFS) are not implemented as CRM features.

For explanations and the existing tests, see [docs/DATA_STRUCTURES_EXPLANATION.md](docs/DATA_STRUCTURES_EXPLANATION.md) and [frontend/src/lib/dataStructures.test.js](frontend/src/lib/dataStructures.test.js).

## Project architecture

```text
frontend/                 React + Vite user interface
  src/                    Screens, components, styles, and DSA helpers
backend/                  Express server and MySQL-backed API
  config/                 MySQL connection pool
  routes/                 Authentication and CRM API routes
  services/               File, credential, and webhook services
database/                 MySQL schema, seed, and additive migrations
docs/                     Reviewed DSA and demonstration documents
```

The frontend sends requests to the Express API. The backend checks authentication and authorization, then reads or updates MySQL. The browser does not connect directly to MySQL.

## MySQL database setup

Use **MySQL Server 8.0** and the database name `quicksite_crm_db`. The backend checks both when connecting.

1. Create the database in MySQL Workbench or a MySQL client:

   ```sql
   CREATE DATABASE quicksite_crm_db;
   ```

2. Copy `.env.example` to `.env` in the repository root and set your local MySQL account values:

   ```powershell
   Copy-Item .env.example .env
   ```

   Keep `.env` private; it is ignored by Git. The backend reads its database settings from this root file. A frontend `.env` file is not needed for the default local API URL.

3. Before running the CRM, ensure the database has the tables and columns expected by the app.

   **Fresh-database setup is currently incomplete:** the existing `database/schema.sql`, `database/seed.sql`, and `database/seed_runner.js` do not form a verified, compatible first-time setup. The current setup notes document this mismatch. The additive MySQL migrations also expect an existing base schema. Do not run these SQL files blindly or assume a new empty database is ready for login. Use a known compatible development database until the base schema and seed process are reconciled.

The optional `CREDENTIALS_ENCRYPTION_KEY_V1` setting is needed only for encrypted project credentials and webhook secrets. Generate a private 32-byte key locally and do not share or commit it.

## Backend installation and run

Open PowerShell at the repository root:

```powershell
Set-Location backend
npm ci
npm start
```

The backend listens on `http://localhost:5000` by default. It requires the MySQL database connection at startup.

Useful backend checks (from the `backend` folder):

```powershell
npm run test:db
npm run test:workspace
npm run test:integrations
```

`test:db` connects to your configured database. The workspace and integration checks exercise local validation logic.

## Frontend installation and run

Open a second PowerShell terminal at the repository root:

```powershell
Set-Location frontend
npm ci
npm run dev
```

Open the local URL printed by Vite (normally `http://localhost:5173`). The frontend uses `http://localhost:5000/api` by default. To use another API URL, set `VITE_API_BASE` in a local `frontend/.env` file; do not add real credentials to it.

To create a production build:

```powershell
npm run build
```

## Data-structure demo and tests

Run the focused automated tests for the map and undo/redo stack from the `frontend` folder:

```powershell
node --test src/lib/dataStructures.test.js
```

For an interactive demonstration, sign in with an authorized Admin account and open the **Developer** section:

1. Use the project lookup to find a project by ID (the page uses a `Map`).
2. Enter a few edits in the stack demonstration, then select **Undo** and **Redo**.
3. If webhook endpoints are configured, show the queue status counts. Do not reveal API keys, webhook secrets, or private project credentials on screen.

The database queue and cryptographic hashes are also implemented in the backend; see the DSA explanation for their locations and limitations.

## Demo video

Recording guide: [docs/DEMO_VIDEO_SCRIPT.md](docs/DEMO_VIDEO_SCRIPT.md) (approximately 3 minutes).

**Demo video link:** [Add the recorded video link here]

## GitHub repository

Repository: [khanzadahussnaintariq-beep/QuickSite-Workspace](https://github.com/khanzadahussnaintariq-beep/QuickSite-Workspace)

Before publishing, review all local configuration, seeded demo data, and existing Git history. Do not upload `.env` files, `node_modules/`, `frontend/dist/`, or `backend/private-storage/`. Git history already contains seeded demo-account material; resolve the security review before publishing or reusing those credentials.
