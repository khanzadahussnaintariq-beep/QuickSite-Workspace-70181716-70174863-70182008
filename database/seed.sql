-- ============================================================
-- Quick Site Workspace — Canonical Seed Data
-- Target database : quicksite_crm_db
-- ============================================================
-- EXECUTION
--   Run this file ONLY via database/seed_runner.js.
--   Do NOT execute directly in MySQL Workbench or the mysql CLI.
--   seed_runner.js wraps execution in a real mysql2 transaction:
--     beginTransaction() → execute statements → commit() on success
--     rollback() on ANY error before COMMIT is reached.
--   This guarantees atomicity that plain-script execution cannot.
--
-- This file contains NO START TRANSACTION / COMMIT / ROLLBACK.
-- Transaction ownership belongs entirely to seed_runner.js.
--
-- RERUN BEHAVIOUR (all tables — idempotent)
--   Every INSERT uses WHERE NOT EXISTS on a stable natural key.
--   Existing records are NEVER overwritten.
--   Existing passwords are NEVER replaced.
--   A rerun skips any record whose stable key already exists and
--   inserts only genuinely missing records.
--
-- PASSWORD HASHES
--   Generated with bcryptjs.hashSync(password, 10).
--   Verified with bcryptjs.compareSync(password, hash) === true
--   before being committed to this file.
--   Admin@1234  → $2b$10$KlWsv191q7o2e9chisvaA.2vEcsC8dZd6IbcKMtNzC6uGQ1epCcqu
--   User@1234   → $2b$10$wA1J1WHY5be/fgQgWC/MkOlOzwXsgJnizWC/UQgKQLj57XDHW3c9O
--
-- STABLE KEY STRATEGY
--   users            : email          (UNIQUE constraint)
--   clients          : email          (UNIQUE constraint)
--   projects         : title + client email  (composite)
--   project_members  : project (title+client email) + user email
--   tickets          : title + project (title+client email)
--   meetings         : title + meeting_date
--   meeting_participants : meeting (title+date) + user email
--   activity_logs    : entity_type + action + user_id [+ entity_id]
-- ============================================================

USE quicksite_crm_db;

-- ============================================================
-- SECTION 1: USERS
-- Stable key: email (UNIQUE constraint on users.email)
-- Rerun: Skips any email that already exists.
--        Never overwrites password_hash of existing accounts.
-- ============================================================

INSERT INTO users (full_name, email, password_hash, role, designation, status)
SELECT
    'System Admin',
    'admin@quicksite.com',
    '$2b$10$KlWsv191q7o2e9chisvaA.2vEcsC8dZd6IbcKMtNzC6uGQ1epCcqu',
    'admin',
    'Operations Director',
    'active'
WHERE NOT EXISTS (
    SELECT 1 FROM users WHERE email = 'admin@quicksite.com'
);

INSERT INTO users (full_name, email, password_hash, role, designation, status)
SELECT
    'Hussain Tariq',
    'tariq@quicksite.com',
    '$2b$10$wA1J1WHY5be/fgQgWC/MkOlOzwXsgJnizWC/UQgKQLj57XDHW3c9O',
    'member',
    'Lead Full Stack Engineer',
    'active'
WHERE NOT EXISTS (
    SELECT 1 FROM users WHERE email = 'tariq@quicksite.com'
);

INSERT INTO users (full_name, email, password_hash, role, designation, status)
SELECT
    'Obaid Dar',
    'obaid@quicksite.com',
    '$2b$10$wA1J1WHY5be/fgQgWC/MkOlOzwXsgJnizWC/UQgKQLj57XDHW3c9O',
    'member',
    'Senior Database Engineer',
    'active'
WHERE NOT EXISTS (
    SELECT 1 FROM users WHERE email = 'obaid@quicksite.com'
);

INSERT INTO users (full_name, email, password_hash, role, designation, status)
SELECT
    'Sarah Khan',
    'sarah@quicksite.com',
    '$2b$10$wA1J1WHY5be/fgQgWC/MkOlOzwXsgJnizWC/UQgKQLj57XDHW3c9O',
    'member',
    'UI/UX Designer',
    'active'
WHERE NOT EXISTS (
    SELECT 1 FROM users WHERE email = 'sarah@quicksite.com'
);


-- ============================================================
-- SECTION 2: CLIENTS
-- Stable key: email (UNIQUE constraint on clients.email)
-- Rerun: Skips any client email that already exists.
-- Parent: created_by resolved via users.email (UNIQUE).
-- ============================================================

INSERT INTO clients (company_name, contact_person, email, phone, notes, created_by)
SELECT
    'Apex Logistics',
    'Kamran Sheikh',
    'contact@apexlogistics.com',
    '+92-300-1112222',
    'Key enterprise client. High priority engagement.',
    (SELECT id FROM users WHERE email = 'admin@quicksite.com')
WHERE NOT EXISTS (
    SELECT 1 FROM clients WHERE email = 'contact@apexlogistics.com'
);

INSERT INTO clients (company_name, contact_person, email, phone, notes, created_by)
SELECT
    'Nova Retail',
    'Hina Qureshi',
    'info@novaretail.com',
    '+92-321-3334444',
    'E-commerce modernization project. Mid-priority.',
    (SELECT id FROM users WHERE email = 'admin@quicksite.com')
WHERE NOT EXISTS (
    SELECT 1 FROM clients WHERE email = 'info@novaretail.com'
);


-- ============================================================
-- SECTION 3: PROJECTS
-- Stable key: title + client_id  (title alone is not globally unique)
-- Rerun: Skips if a project with this title already exists for
--        this client.
-- Parent IDs resolved by: users.email and clients.email (both UNIQUE).
-- ============================================================

INSERT INTO projects
    (title, description, client_id, manager_id, created_by,
     status, priority, start_date, deadline, budget)
SELECT
    'Apex Logistics Portal',
    'Full-stack web portal for fleet and delivery management.',
    (SELECT id FROM clients WHERE email = 'contact@apexlogistics.com'),
    (SELECT id FROM users   WHERE email = 'tariq@quicksite.com'),
    (SELECT id FROM users   WHERE email = 'admin@quicksite.com'),
    'in_progress', 'high', '2026-11-01', '2027-01-31', 850000.00
WHERE NOT EXISTS (
    SELECT 1 FROM projects
    WHERE title     = 'Apex Logistics Portal'
      AND client_id = (SELECT id FROM clients WHERE email = 'contact@apexlogistics.com')
);

INSERT INTO projects
    (title, description, client_id, manager_id, created_by,
     status, priority, start_date, deadline, budget)
SELECT
    'Nova Retail E-Commerce',
    'Rebuilding the Nova Retail online storefront on a modern stack.',
    (SELECT id FROM clients WHERE email = 'info@novaretail.com'),
    (SELECT id FROM users   WHERE email = 'obaid@quicksite.com'),
    (SELECT id FROM users   WHERE email = 'admin@quicksite.com'),
    'planning', 'medium', '2026-12-01', '2027-03-31', 500000.00
WHERE NOT EXISTS (
    SELECT 1 FROM projects
    WHERE title     = 'Nova Retail E-Commerce'
      AND client_id = (SELECT id FROM clients WHERE email = 'info@novaretail.com')
);


-- ============================================================
-- SECTION 4: PROJECT_MEMBERS
-- Stable key: (project_id, user_id) composite PRIMARY KEY
-- Project resolved by: title + associated client email
--   (JOIN projects p INNER JOIN clients c ON p.client_id = c.id)
--   This guarantees the subquery returns at most one row under
--   the documented seed assumptions.
-- Application rule: manager is explicitly inserted as a member
--   with role_in_project = 'Project Manager'.
-- Rerun: WHERE NOT EXISTS on the full composite PK.
-- ============================================================

-- Apex Logistics Portal — Project Manager (Hussain Tariq)
INSERT INTO project_members (project_id, user_id, role_in_project)
SELECT
    (SELECT p.id FROM projects p
     INNER JOIN clients c ON p.client_id = c.id
     WHERE p.title = 'Apex Logistics Portal'
       AND c.email = 'contact@apexlogistics.com'),
    (SELECT id FROM users WHERE email = 'tariq@quicksite.com'),
    'Project Manager'
WHERE NOT EXISTS (
    SELECT 1 FROM project_members
    WHERE project_id = (
        SELECT p.id FROM projects p
        INNER JOIN clients c ON p.client_id = c.id
        WHERE p.title = 'Apex Logistics Portal'
          AND c.email = 'contact@apexlogistics.com'
    )
      AND user_id = (SELECT id FROM users WHERE email = 'tariq@quicksite.com')
);

-- Apex Logistics Portal — UI Designer (Sarah Khan)
INSERT INTO project_members (project_id, user_id, role_in_project)
SELECT
    (SELECT p.id FROM projects p
     INNER JOIN clients c ON p.client_id = c.id
     WHERE p.title = 'Apex Logistics Portal'
       AND c.email = 'contact@apexlogistics.com'),
    (SELECT id FROM users WHERE email = 'sarah@quicksite.com'),
    'UI Designer'
WHERE NOT EXISTS (
    SELECT 1 FROM project_members
    WHERE project_id = (
        SELECT p.id FROM projects p
        INNER JOIN clients c ON p.client_id = c.id
        WHERE p.title = 'Apex Logistics Portal'
          AND c.email = 'contact@apexlogistics.com'
    )
      AND user_id = (SELECT id FROM users WHERE email = 'sarah@quicksite.com')
);

-- Nova Retail E-Commerce — Project Manager (Obaid Dar)
INSERT INTO project_members (project_id, user_id, role_in_project)
SELECT
    (SELECT p.id FROM projects p
     INNER JOIN clients c ON p.client_id = c.id
     WHERE p.title = 'Nova Retail E-Commerce'
       AND c.email = 'info@novaretail.com'),
    (SELECT id FROM users WHERE email = 'obaid@quicksite.com'),
    'Project Manager'
WHERE NOT EXISTS (
    SELECT 1 FROM project_members
    WHERE project_id = (
        SELECT p.id FROM projects p
        INNER JOIN clients c ON p.client_id = c.id
        WHERE p.title = 'Nova Retail E-Commerce'
          AND c.email = 'info@novaretail.com'
    )
      AND user_id = (SELECT id FROM users WHERE email = 'obaid@quicksite.com')
);


-- ============================================================
-- SECTION 5: TICKETS
-- Stable key: title + project_id
-- Project resolved by: title + associated client email (JOIN)
-- Rerun: WHERE NOT EXISTS on (title, project_id).
-- Ticket 3 is intentionally unassigned (assigned_to = NULL)
--   to demonstrate the nullable assigned_to column.
-- ============================================================

-- Ticket 1: assigned to Sarah Khan (Apex Logistics Portal)
INSERT INTO tickets
    (project_id, title, description, priority, status,
     due_date, created_by, assigned_to)
SELECT
    (SELECT p.id FROM projects p
     INNER JOIN clients c ON p.client_id = c.id
     WHERE p.title = 'Apex Logistics Portal'
       AND c.email = 'contact@apexlogistics.com'),
    'Design fleet dashboard wireframes',
    'Create wireframes for the main fleet tracking dashboard.',
    'high', 'in_progress', '2026-12-15',
    (SELECT id FROM users WHERE email = 'admin@quicksite.com'),
    (SELECT id FROM users WHERE email = 'sarah@quicksite.com')
WHERE NOT EXISTS (
    SELECT 1 FROM tickets
    WHERE title      = 'Design fleet dashboard wireframes'
      AND project_id = (
          SELECT p.id FROM projects p
          INNER JOIN clients c ON p.client_id = c.id
          WHERE p.title = 'Apex Logistics Portal'
            AND c.email = 'contact@apexlogistics.com'
      )
);

-- Ticket 2: assigned to Hussain Tariq (Apex Logistics Portal)
INSERT INTO tickets
    (project_id, title, description, priority, status,
     due_date, created_by, assigned_to)
SELECT
    (SELECT p.id FROM projects p
     INNER JOIN clients c ON p.client_id = c.id
     WHERE p.title = 'Apex Logistics Portal'
       AND c.email = 'contact@apexlogistics.com'),
    'Set up Express API skeleton',
    'Initialize Node.js Express project with routing structure.',
    'high', 'open', '2026-12-10',
    (SELECT id FROM users WHERE email = 'admin@quicksite.com'),
    (SELECT id FROM users WHERE email = 'tariq@quicksite.com')
WHERE NOT EXISTS (
    SELECT 1 FROM tickets
    WHERE title      = 'Set up Express API skeleton'
      AND project_id = (
          SELECT p.id FROM projects p
          INNER JOIN clients c ON p.client_id = c.id
          WHERE p.title = 'Apex Logistics Portal'
            AND c.email = 'contact@apexlogistics.com'
      )
);

-- Ticket 3: intentionally unassigned (assigned_to = NULL)
INSERT INTO tickets
    (project_id, title, description, priority, status,
     due_date, created_by, assigned_to)
SELECT
    (SELECT p.id FROM projects p
     INNER JOIN clients c ON p.client_id = c.id
     WHERE p.title = 'Apex Logistics Portal'
       AND c.email = 'contact@apexlogistics.com'),
    'Unassigned: Configure CI/CD pipeline',
    'Research and configure deployment pipeline. Assignee TBD.',
    'medium', 'open', '2026-12-20',
    (SELECT id FROM users WHERE email = 'admin@quicksite.com'),
    NULL
WHERE NOT EXISTS (
    SELECT 1 FROM tickets
    WHERE title      = 'Unassigned: Configure CI/CD pipeline'
      AND project_id = (
          SELECT p.id FROM projects p
          INNER JOIN clients c ON p.client_id = c.id
          WHERE p.title = 'Apex Logistics Portal'
            AND c.email = 'contact@apexlogistics.com'
      )
);


-- ============================================================
-- SECTION 6: MEETINGS
-- Stable key: title + meeting_date
--   Both seeded meetings have distinct title+date combinations.
-- Project-linked meeting: project resolved via title + client email.
-- Internal meeting:       project_id = NULL.
-- Rerun: WHERE NOT EXISTS on (title, meeting_date).
-- ============================================================

-- Meeting 1: linked to Apex Logistics Portal (client meeting)
INSERT INTO meetings
    (title, agenda, meeting_type, meeting_date, start_time, end_time,
     project_id, organizer_id, meeting_link, status)
SELECT
    'Apex Logistics Kickoff',
    'Review project scope, timeline, and team assignments.',
    'client', '2026-12-05', '10:00:00', '11:00:00',
    (SELECT p.id FROM projects p
     INNER JOIN clients c ON p.client_id = c.id
     WHERE p.title = 'Apex Logistics Portal'
       AND c.email = 'contact@apexlogistics.com'),
    (SELECT id FROM users WHERE email = 'tariq@quicksite.com'),
    'https://meet.google.com/placeholder-apex',
    'scheduled'
WHERE NOT EXISTS (
    SELECT 1 FROM meetings
    WHERE title        = 'Apex Logistics Kickoff'
      AND meeting_date = '2026-12-05'
);

-- Meeting 2: internal team sync (project_id = NULL)
INSERT INTO meetings
    (title, agenda, meeting_type, meeting_date, start_time, end_time,
     project_id, organizer_id, meeting_link, status)
SELECT
    'Weekly Team Sync',
    'General team progress update. Not linked to a specific project.',
    'internal', '2026-12-08', '09:00:00', '09:30:00',
    NULL,
    (SELECT id FROM users WHERE email = 'admin@quicksite.com'),
    NULL,
    'scheduled'
WHERE NOT EXISTS (
    SELECT 1 FROM meetings
    WHERE title        = 'Weekly Team Sync'
      AND meeting_date = '2026-12-08'
);


-- ============================================================
-- SECTION 7: MEETING_PARTICIPANTS
-- Stable key: (meeting_id, user_id) composite PRIMARY KEY
-- Meeting resolved by: title + meeting_date (unique in seed data).
-- Rerun: WHERE NOT EXISTS on the composite PK.
-- ============================================================

-- Kickoff: Hussain Tariq (organizer, also a participant — accepted)
INSERT INTO meeting_participants (meeting_id, user_id, status)
SELECT
    (SELECT id FROM meetings
     WHERE title = 'Apex Logistics Kickoff' AND meeting_date = '2026-12-05'),
    (SELECT id FROM users WHERE email = 'tariq@quicksite.com'),
    'accepted'
WHERE NOT EXISTS (
    SELECT 1 FROM meeting_participants
    WHERE meeting_id = (
        SELECT id FROM meetings
        WHERE title = 'Apex Logistics Kickoff' AND meeting_date = '2026-12-05'
    )
      AND user_id = (SELECT id FROM users WHERE email = 'tariq@quicksite.com')
);

-- Kickoff: Sarah Khan (invited)
INSERT INTO meeting_participants (meeting_id, user_id, status)
SELECT
    (SELECT id FROM meetings
     WHERE title = 'Apex Logistics Kickoff' AND meeting_date = '2026-12-05'),
    (SELECT id FROM users WHERE email = 'sarah@quicksite.com'),
    'invited'
WHERE NOT EXISTS (
    SELECT 1 FROM meeting_participants
    WHERE meeting_id = (
        SELECT id FROM meetings
        WHERE title = 'Apex Logistics Kickoff' AND meeting_date = '2026-12-05'
    )
      AND user_id = (SELECT id FROM users WHERE email = 'sarah@quicksite.com')
);


-- ============================================================
-- SECTION 8: ACTIVITY_LOGS
-- entity events: entity_id MUST be non-null (enforced by CHECK)
-- auth events  : entity_id MUST be NULL   (enforced by CHECK)
-- Project resolved by: title + client email (JOIN) — unambiguous.
-- Stable key (entity events): entity_type + entity_id + action + user_id
-- Stable key (auth events)  : entity_type + action + user_id + entity_id IS NULL
-- ============================================================

-- Log 1: project CREATED event (entity_id = projects.id — non-null)
INSERT INTO activity_logs (user_id, entity_type, entity_id, action, details)
SELECT
    (SELECT id FROM users WHERE email = 'admin@quicksite.com'),
    'project',
    (SELECT p.id FROM projects p
     INNER JOIN clients c ON p.client_id = c.id
     WHERE p.title = 'Apex Logistics Portal'
       AND c.email = 'contact@apexlogistics.com'),
    'CREATED',
    'Project "Apex Logistics Portal" created and team assigned.'
WHERE NOT EXISTS (
    SELECT 1 FROM activity_logs
    WHERE entity_type = 'project'
      AND entity_id   = (
          SELECT p.id FROM projects p
          INNER JOIN clients c ON p.client_id = c.id
          WHERE p.title = 'Apex Logistics Portal'
            AND c.email = 'contact@apexlogistics.com'
      )
      AND action      = 'CREATED'
      AND user_id     = (SELECT id FROM users WHERE email = 'admin@quicksite.com')
);

-- Log 2: auth LOGIN event (entity_id = NULL — enforced by CHECK constraint)
INSERT INTO activity_logs (user_id, entity_type, entity_id, action, details)
SELECT
    (SELECT id FROM users WHERE email = 'admin@quicksite.com'),
    'auth',
    NULL,
    'LOGIN',
    'Admin account seed login record.'
WHERE NOT EXISTS (
    SELECT 1 FROM activity_logs
    WHERE entity_type = 'auth'
      AND action      = 'LOGIN'
      AND user_id     = (SELECT id FROM users WHERE email = 'admin@quicksite.com')
      AND entity_id   IS NULL
);

-- ============================================================
-- END OF SEED DATA
-- Expected row counts after a clean first-time run:
--   users                :  4
--   clients              :  2
--   projects             :  2
--   project_members      :  3
--   tickets              :  3  (1 unassigned)
--   meetings             :  2  (1 project-linked, 1 internal/NULL)
--   meeting_participants :  2
--   activity_logs        :  2  (1 entity, 1 auth/NULL)
-- ============================================================
