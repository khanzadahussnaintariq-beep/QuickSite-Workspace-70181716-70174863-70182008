-- ===================================================
--                     QuickSite CRM: 
-- ===================================================
CREATE DATABASE IF NOT EXISTS quicksite_crm_db;
USE quicksite_crm_db;

-- 1. Users: internal team members
CREATE TABLE IF NOT EXISTS users (
    user_id INT PRIMARY KEY AUTO_INCREMENT,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(120) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'member',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 2. Clients: customers of QuickSite
CREATE TABLE IF NOT EXISTS clients (
    client_id INT PRIMARY KEY AUTO_INCREMENT,
    company_name VARCHAR(120) NOT NULL,
    contact_person VARCHAR(100) NOT NULL,
    email VARCHAR(120) NOT NULL,
    phone VARCHAR(25),
    created_by INT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users(user_id)
);

-- 3. Projects: each project belongs to one client
CREATE TABLE IF NOT EXISTS projects (
    project_id INT PRIMARY KEY AUTO_INCREMENT,
    project_name VARCHAR(150) NOT NULL,
    description TEXT,
    client_id INT NOT NULL,
    manager_id INT NOT NULL,
    status VARCHAR(25) DEFAULT 'planning',
    start_date DATE,
    deadline DATE,
    budget DECIMAL(10,2),
    FOREIGN KEY (client_id) REFERENCES clients(client_id),
    FOREIGN KEY (manager_id) REFERENCES users(user_id)
);

-- 4. Project_Members: resolves M:N between Users and Projects
CREATE TABLE IF NOT EXISTS project_members (
    project_id INT NOT NULL,
    user_id INT NOT NULL,
    member_role VARCHAR(40) DEFAULT 'Developer',
    assigned_date DATE,
    PRIMARY KEY (project_id, user_id),
    FOREIGN KEY (project_id) REFERENCES projects(project_id),
    FOREIGN KEY (user_id) REFERENCES users(user_id)
);

-- 5. Tickets: each ticket belongs to one project
CREATE TABLE IF NOT EXISTS tickets (
    ticket_id INT PRIMARY KEY AUTO_INCREMENT,
    project_id INT NOT NULL,
    title VARCHAR(150) NOT NULL,
    description TEXT,
    priority VARCHAR(15) DEFAULT 'medium',
    status VARCHAR(20) DEFAULT 'open',
    assigned_to INT,
    due_date DATE,
    FOREIGN KEY (project_id) REFERENCES projects(project_id),
    FOREIGN KEY (assigned_to) REFERENCES users(user_id)
);

-- 6. Meetings: a meeting may be linked to a project
CREATE TABLE IF NOT EXISTS meetings (
    meeting_id INT PRIMARY KEY AUTO_INCREMENT,
    meeting_title VARCHAR(150) NOT NULL,
    meeting_date DATE NOT NULL,
    start_time TIME NOT NULL,
    project_id INT,
    organizer_id INT NOT NULL,
    FOREIGN KEY (project_id) REFERENCES projects(project_id),
    FOREIGN KEY (organizer_id) REFERENCES users(user_id)
);

-- 7. Meeting_Participants: resolves M:N between Users and Meetings
CREATE TABLE IF NOT EXISTS meeting_participants (
    meeting_id INT NOT NULL,
    user_id INT NOT NULL,
    attendance_status VARCHAR(20) DEFAULT 'invited',
    PRIMARY KEY (meeting_id, user_id),
    FOREIGN KEY (meeting_id) REFERENCES meetings(meeting_id),
    FOREIGN KEY (user_id) REFERENCES users(user_id)
);

-- 8. Activity_Logs: simple user action history (no complex polymorphic FK)
CREATE TABLE IF NOT EXISTS activity_logs (
    log_id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    action_text VARCHAR(200) NOT NULL,
    log_time DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id)
);

-- Basic index example from the syllabus (Indexing)
-- status is frequently used to filter projects; FK indexes are created as needed by MySQL.
CREATE INDEX idx_project_status ON projects(status);

-- Small demonstration data (safe to run once; avoid duplicate emails)
INSERT IGNORE INTO users (user_id, full_name, email, password_hash, role) VALUES
(1, 'Obaid Dar', 'obaiddar@quicksite.com', 'demo-only-not-a-real-password-hash', 'admin'),
(2, 'Khanzada Hussnain Tariq', 'khanzadahussnaintariq@quicksite.com', 'demo-only-not-a-real-password-hash', 'member');

INSERT IGNORE INTO clients (client_id, company_name, contact_person, email, phone, created_by) VALUES
(1, 'Demo Client Company', 'Ali Demo', 'client.demo@quicksite.local', '03000000000', 1);

INSERT IGNORE INTO projects (project_id, project_name, description, client_id, manager_id, status, start_date, deadline, budget) VALUES
(1, 'Demo Website Project', 'Sample project record for database testing', 1, 1, 'in_progress', '2026-12-01', '2026-12-20', 50000.00);

INSERT IGNORE INTO project_members (project_id, user_id, member_role, assigned_date) VALUES
(1, 1, 'Project Manager', '2026-12-01'),
(1, 2, 'Developer', '2026-12-01');

INSERT IGNORE INTO tickets (ticket_id, project_id, title, description, priority, status, assigned_to, due_date) VALUES
(1, 1, 'Create homepage', 'Build the project homepage', 'medium', 'open', 2, '2026-12-10');

INSERT IGNORE INTO meetings (meeting_id, meeting_title, meeting_date, start_time, project_id, organizer_id) VALUES
(1, 'Project Kickoff', '2026-12-05', '15:00:00', 1, 1);

INSERT IGNORE INTO meeting_participants (meeting_id, user_id, attendance_status) VALUES
(1, 1, 'accepted'),
(1, 2, 'invited');

INSERT IGNORE INTO activity_logs (log_id, user_id, action_text) VALUES
(1, 1, 'Created demo project');

-- End. Verify with: SHOW TABLES; and SELECT * FROM users;
