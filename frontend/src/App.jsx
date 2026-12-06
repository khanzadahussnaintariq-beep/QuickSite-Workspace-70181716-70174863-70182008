import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import brandLogo from './assets/quicksite-logo.svg';
import loginLogo from './assets/quick_site_logo_without_bg.png';

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:5000/api';

const pageConfig = {
  clients: {
    label: 'Clients',
    description: 'Build lasting partnerships and keep every client detail close at hand.',
    endpoint: '/clients',
    id: 'client_id',
    columns: [
      ['company_name', 'Company'],
      ['contact_person', 'Contact'],
      ['email', 'Email'],
      ['phone', 'Phone'],
      ['creator_name', 'Created by'],
    ],
    fields: [
      { name: 'company_name', label: 'Company name', required: true },
      { name: 'contact_person', label: 'Contact person', required: true },
      { name: 'email', label: 'Email', type: 'email', required: true },
      { name: 'phone', label: 'Phone' },
      { name: 'created_by', label: 'Created by', options: 'users', optionId: 'user_id', optionLabel: 'full_name', required: true },
    ],
  },
  projects: {
    label: 'Projects',
    description: 'Track delivery, ownership, budgets, and deadlines across your client work.',
    endpoint: '/projects',
    id: 'project_id',
    columns: [
      ['project_name', 'Project'],
      ['company_name', 'Client'],
      ['manager_name', 'Manager'],
      ['status', 'Status'],
      ['deadline', 'Deadline'],
      ['budget', 'Budget'],
    ],
    fields: [
      { name: 'project_name', label: 'Project name', required: true },
      { name: 'description', label: 'Description', type: 'textarea' },
      { name: 'client_id', label: 'Client', options: 'clients', optionId: 'client_id', optionLabel: 'company_name', required: true },
      { name: 'manager_id', label: 'Manager', options: 'users', optionId: 'user_id', optionLabel: 'full_name', required: true },
      { name: 'member_id', label: 'Assign member', options: 'users', optionId: 'user_id', optionLabel: 'full_name', memberOnly: true, optional: true },
      { name: 'status', label: 'Status', type: 'select', choices: ['planning', 'in_progress', 'on_hold', 'completed'], required: true },
      { name: 'start_date', label: 'Start date', type: 'date' },
      { name: 'deadline', label: 'Deadline', type: 'date' },
      { name: 'budget', label: 'Budget', type: 'number', min: 0 },
    ],
  },
  tickets: {
    label: 'Tickets',
    description: 'Keep requests visible, prioritized, and moving toward resolution.',
    endpoint: '/tickets',
    id: 'ticket_id',
    columns: [
      ['title', 'Ticket'],
      ['project_name', 'Project'],
      ['priority', 'Priority'],
      ['status', 'Status'],
      ['assignee_name', 'Assigned to'],
      ['due_date', 'Due date'],
    ],
    fields: [
      { name: 'title', label: 'Title', required: true },
      { name: 'project_id', label: 'Project', options: 'projects', optionId: 'project_id', optionLabel: 'project_name', required: true },
      { name: 'description', label: 'Description', type: 'textarea' },
      { name: 'priority', label: 'Priority', type: 'select', choices: ['low', 'medium', 'high'], required: true },
      { name: 'status', label: 'Status', type: 'select', choices: ['open', 'in_progress', 'resolved', 'closed'], required: true },
      { name: 'assigned_to', label: 'Assignee', options: 'users', optionId: 'user_id', optionLabel: 'full_name', optional: true },
      { name: 'due_date', label: 'Due date', type: 'date' },
    ],
  },
  meetings: {
    label: 'Meetings',
    description: 'Coordinate conversations and keep project touchpoints organized.',
    endpoint: '/meetings',
    id: 'meeting_id',
    columns: [
      ['meeting_title', 'Meeting'],
      ['meeting_date', 'Date'],
      ['start_time', 'Start time'],
      ['project_name', 'Project'],
      ['organizer_name', 'Organizer'],
    ],
    fields: [
      { name: 'meeting_title', label: 'Meeting title', required: true },
      { name: 'meeting_date', label: 'Date', type: 'date', required: true },
      { name: 'start_time', label: 'Start time', type: 'time', required: true },
      { name: 'project_id', label: 'Project', options: 'projects', optionId: 'project_id', optionLabel: 'project_name', optional: true },
      { name: 'organizer_id', label: 'Organizer', options: 'users', optionId: 'user_id', optionLabel: 'full_name', required: true },
    ],
  },
  users: {
    label: 'Users',
    description: 'Manage the people and roles that make up your QuickSite team.',
    endpoint: '/users',
    id: 'user_id',
    columns: [
      ['full_name', 'Name'],
      ['email', 'Email'],
      ['role', 'Role'],
      ['created_at', 'Created'],
    ],
    fields: [
      { name: 'full_name', label: 'Full name', required: true },
      { name: 'email', label: 'Email', type: 'email', required: true },
      { name: 'role', label: 'Role', type: 'select', choices: ['member', 'admin'], required: true },
      { name: 'password', label: 'Password', type: 'password', requiredOnCreate: true, optionalOnEdit: true },
    ],
  },
};

const menu = [
  ['dashboard', 'Overview', 'overview'],
  ['clients', 'Clients', 'clients'],
  ['projects', 'Projects', 'projects'],
  ['tickets', 'Tickets', 'tickets'],
  ['meetings', 'Meetings', 'meetings'],
  ['users', 'Users', 'users'],
];

const iconContent = {
  overview: (
    <>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
    </>
  ),
  clients: (
    <>
      <path d="M16 20v-1.6a3.4 3.4 0 0 0-3.4-3.4H7.4A3.4 3.4 0 0 0 4 18.4V20" />
      <circle cx="10" cy="7.5" r="3.5" />
      <path d="M20 20v-1.6a3.4 3.4 0 0 0-2.6-3.3M16 4.2a3.5 3.5 0 0 1 0 6.7" />
    </>
  ),
  projects: (
    <>
      <path d="M3.5 7.5h7l2 2h8v9a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" />
      <path d="M3.5 7.5v-2a2 2 0 0 1 2-2h4l2 2h5" />
    </>
  ),
  tickets: (
    <>
      <path d="M4 5h16v4a2.5 2.5 0 0 0 0 5v4H4v-4a2.5 2.5 0 0 0 0-5z" />
      <path d="M10 8v1m0 3v1m0 3v.1" />
    </>
  ),
  meetings: (
    <>
      <rect x="3.5" y="5" width="17" height="16" rx="2" />
      <path d="M7.5 3v4M16.5 3v4M3.5 10h17M8 14h2m4 0h2m-8 3h2" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8" r="3.4" />
      <path d="M3.5 20v-1.4A4.6 4.6 0 0 1 8.1 14h1.8a4.6 4.6 0 0 1 4.6 4.6V20" />
      <path d="M16 5.2a3.4 3.4 0 0 1 0 6.6m1 2.4a4.6 4.6 0 0 1 3.5 4.4V20" />
    </>
  ),
  menu: <><path d="M4 6h16M4 12h16M4 18h16" /></>,
  close: <><path d="m6 6 12 12M18 6 6 18" /></>,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" /></>,
  moon: <><path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5 8.5 8.5 0 1 0 20.5 14.2z" /></>,
  login: <><path d="m14 7 5 5-5 5m5-5H3" /><path d="M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7" /></>,
  back: <><path d="M19 12H5m7 7-7-7 7-7" /></>,
  collapse: <><path d="m14.5 5-7 7 7 7" /></>,
  expand: <><path d="m9.5 5 7 7-7 7" /></>,
  pin: <><path d="m16 3 5 5-4 1-4 4-1 5-2-2-5 5 4-7-2-2 5-1 4-4z" /></>,
  refresh: <><path d="M20 7v5h-5M4 17v-5h5" /><path d="M5.5 9a7 7 0 0 1 12-2L20 12M4 12l2.5 5a7 7 0 0 0 12-2" /></>,
  plus: <><path d="M12 5v14M5 12h14" /></>,
  edit: <><path d="m14 5 5 5M4 20l4.3-.9L19 8.4 15.6 5 4.9 15.7 4 20z" /></>,
  trash: <><path d="M4 7h16M10 11v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3" /></>,
  logout: <><path d="M10 17l5-5-5-5m5 5H3" /><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" /></>,
  activity: <><path d="M3 12h4l3-8 4 16 3-8h4" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  eye: <><path d="M2.5 12s3.3-6 9.5-6 9.5 6 9.5 6-3.3 6-9.5 6-9.5-6-9.5-6z" /><circle cx="12" cy="12" r="2.5" /></>,
  eyeOff: <><path d="m3 3 18 18M10.6 10.6a2 2 0 0 0 2.8 2.8" /><path d="M9.9 5.2A10 10 0 0 1 12 5c6.2 0 9.5 7 9.5 7a15 15 0 0 1-3 3.7M6.2 6.2C3.7 8 2.5 12 2.5 12s3.3 7 9.5 7a9 9 0 0 0 3.5-.7" /></>,
  arrow: <><path d="M7 17 17 7M8 7h9v9" /></>,
};

function Icon({ name, size = 20, className = '' }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {iconContent[name] || iconContent.overview}
    </svg>
  );
}

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      credentials: 'include',
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...options.headers,
      },
    });
  } catch {
    throw new Error('Could not reach the backend. Check that it is running on port 5000.');
  }

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.message || `Request failed (${response.status})`);
    error.status = response.status;
    throw error;
  }
  return payload;
}

function readPreference(key, fallback) {
  try {
    const value = window.localStorage.getItem(key);
    return value === null ? fallback : value === 'true';
  } catch {
    return fallback;
  }
}

function savePreference(key, value) {
  try {
    window.localStorage.setItem(key, String(value));
  } catch {
    // Keep the current preference for this session when storage is unavailable.
  }
}

function readThemePreference() {
  try {
    return window.localStorage.getItem('quicksite-theme-preference') === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function display(value) {
  if (value === null || value === undefined || value === '') return '—';
  if (value instanceof Date) {
    return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(value);
  }
  return String(value);
}

function dateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function LoginNetwork({ theme }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return undefined;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const palette = theme === 'dark'
      ? { violet: '140,44,240', blue: '44,90,246', dot: '225,212,255' }
      : { violet: '106,53,178', blue: '44,90,190', dot: '112,70,169' };
    let width = 0;
    let height = 0;
    let frame = null;
    let particles = [];

    function paint() {
      context.clearRect(0, 0, width, height);
      const maxDistance = Math.min(190, Math.max(120, width * 0.15));

      particles.forEach((particle) => {
        particle.x += particle.vx;
        particle.y += particle.vy;
        if (particle.x < 0 || particle.x > width) particle.vx *= -1;
        if (particle.y < 0 || particle.y > height) particle.vy *= -1;
        particle.x = Math.max(0, Math.min(width, particle.x));
        particle.y = Math.max(0, Math.min(height, particle.y));
      });

      particles.forEach((particle, index) => {
        for (let otherIndex = index + 1; otherIndex < particles.length; otherIndex += 1) {
          const other = particles[otherIndex];
          const distance = Math.hypot(particle.x - other.x, particle.y - other.y);
          if (distance >= maxDistance) continue;

          const opacity = (1 - distance / maxDistance) * (theme === 'dark' ? 0.42 : 0.32);
          const lineColor = (index + otherIndex) % 4 === 0 ? palette.blue : palette.violet;
          context.beginPath();
          context.moveTo(particle.x, particle.y);
          context.lineTo(other.x, other.y);
          context.strokeStyle = `rgba(${lineColor},${opacity})`;
          context.lineWidth = 0.8;
          context.stroke();
        }

        context.beginPath();
        context.arc(particle.x, particle.y, 1.55, 0, Math.PI * 2);
        context.fillStyle = `rgba(${palette.dot},${theme === 'dark' ? 0.76 : 0.62})`;
        context.fill();
      });
    }

    function animate() {
      frame = null;
      paint();
      if (!prefersReducedMotion && !document.hidden) {
        frame = window.requestAnimationFrame(animate);
      }
    }

    function resize() {
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * pixelRatio);
      canvas.height = Math.round(height * pixelRatio);
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

      const count = Math.min(145, Math.max(40, Math.round((width * height) / 8500)));
      particles = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.34,
        vy: (Math.random() - 0.5) * 0.34,
      }));

      if (frame !== null) window.cancelAnimationFrame(frame);
      animate();
    }

    function handleVisibilityChange() {
      if (frame !== null) window.cancelAnimationFrame(frame);
      frame = null;
      if (!document.hidden) animate();
    }

    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    resize();

    return () => {
      if (frame !== null) window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [theme]);

  return <canvas ref={canvasRef} className="login-network" aria-hidden="true" />;
}

function LoginScreen({ onLogin, initialError, theme, onToggleTheme }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(initialError || '');
  const [passwordHelp, setPasswordHelp] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    setPasswordHelp(false);
    try {
      await onLogin(email, password);
    } catch (loginError) {
      setError(loginError.message);
      setPasswordHelp(loginError.status === 401);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="login-shell">
      <LoginNetwork theme={theme} />
      <button
        type="button"
        className="icon-button login-theme-toggle"
        aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
        title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
        onClick={onToggleTheme}
      >
        <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={19} />
      </button>
      <div className="login-ambient login-ambient-one" />
      <div className="login-ambient login-ambient-two" />
      <div className="login-layout">
        <section className="login-form-panel">
          <div className="login-card">
            <div className="login-heading">
              <h1><Icon name="login" size={20} />Login</h1>
              <p>Sign in to pick up where your team left off.</p>
            </div>
            {error && (
              <div className="message error login-error" role="alert">
                <span>{error}</span>
                {passwordHelp && <small>If you forgot your password, please contact your admin.</small>}
              </div>
            )}
            <form className="login-form" onSubmit={submit}>
              <label>
                <span>Email address</span>
                <input
                  type="email"
                  name="email"
                  autoComplete="username"
                  placeholder="you@company.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                  autoFocus
                />
              </label>
              <label>
                <span>Password</span>
                <span className="password-input">
                  <input
                    type={passwordVisible ? 'text' : 'password'}
                    name="password"
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    aria-label={passwordVisible ? 'Hide password' : 'Show password'}
                    onClick={() => setPasswordVisible(!passwordVisible)}
                  >
                    <Icon name={passwordVisible ? 'eyeOff' : 'eye'} size={18} />
                  </button>
                </span>
              </label>
              <button className="button primary login-submit" disabled={submitting}>
                {submitting ? <><span className="spinner" /> Signing in…</> : <>Sign in <Icon name="arrow" size={17} /></>}
              </button>
            </form>
          </div>
          <p className="login-legal">© QuickSite Technologies</p>
        </section>
        <aside className="login-brand-panel">
          <div className="login-brand-art">
            <img src={loginLogo} alt="QuickSite Technologies logo" />
          </div>
          <div className="login-brand-copy">
            <span className="login-brand-kicker">QUICKSITE TECHNOLOGIES</span>
            <h2>QuickSite <span>CRM</span></h2>
            <p>Your clients, projects, and team—together in one workspace.</p>
          </div>
        </aside>
      </div>
    </main>
  );
}

function App() {
  const [page, setPage] = useState('dashboard');
  const [rows, setRows] = useState([]);
  const [stats, setStats] = useState(null);
  const [activity, setActivity] = useState([]);
  const [lookups, setLookups] = useState({ clients: [], projects: [], users: [] });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [apiStatus, setApiStatus] = useState('checking');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({});
  const [formOpen, setFormOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState('');
  const [user, setUser] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(() => readPreference('quicksite-sidebar-open', false));
  const [theme, setTheme] = useState(readThemePreference);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const profileMenuRef = useRef(null);
  const themePreferenceInitialized = useRef(false);
  const config = pageConfig[page];
  const isAdmin = user?.role === 'admin';
  const canEditPage = isAdmin || (user?.role === 'member' && page === 'tickets');

  const loadLookups = useCallback(async () => {
    if (user?.role !== 'admin') {
      setLookups({ clients: [], projects: [], users: [] });
      return;
    }
    const [clients, projects, users] = await Promise.all([
      request('/clients'),
      request('/projects'),
      request('/users'),
    ]);
    setLookups({
      clients: clients.data,
      projects: projects.data,
      users: users.data,
    });
  }, [user?.role]);

  const loadPage = useCallback(async (selectedPage) => {
    if (selectedPage === 'users' && user?.role !== 'admin') {
      setRows([]);
      setError('');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      if (selectedPage === 'dashboard') {
        const statsResult = await request('/dashboard/stats');
        setStats(statsResult.data);
        if (user?.role === 'admin') {
          const activityResult = await request('/activity-logs');
          setActivity(activityResult.data.slice(0, 5));
        } else {
          setActivity([]);
        }
      } else {
        const result = await request(pageConfig[selectedPage].endpoint);
        setRows(result.data);
        if (
          user?.role === 'admin' &&
          ['clients', 'projects', 'tickets', 'meetings'].includes(selectedPage)
        ) {
          await loadLookups();
        }
      }
    } catch (loadError) {
      if (loadError.status === 401) {
        setUser(null);
      } else {
        setError(loadError.message);
      }
    } finally {
      setLoading(false);
    }
  }, [loadLookups, user?.role]);

  useEffect(() => {
    let active = true;
    request('/auth/session')
      .then((result) => {
        if (active) setUser(result.data.user);
      })
      .catch((sessionError) => {
        if (active) setAuthError(sessionError.message);
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    request('/health')
      .then(() => {
        if (active) setApiStatus('connected');
      })
      .catch(() => {
        if (active) setApiStatus('disconnected');
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (user) loadPage(page);
  }, [page, user, loadPage]);

  useEffect(() => {
    savePreference('quicksite-sidebar-open', sidebarOpen);
  }, [sidebarOpen]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    if (themePreferenceInitialized.current) {
      savePreference('quicksite-theme-preference', theme);
    } else {
      themePreferenceInitialized.current = true;
    }
  }, [theme]);

  useEffect(() => {
    function closeProfileMenu(event) {
      const menuElement = profileMenuRef.current;
      if (menuElement?.open && !menuElement.contains(event.target)) {
        menuElement.open = false;
      }
    }

    function closeProfileMenuOnEscape(event) {
      const menuElement = profileMenuRef.current;
      if (event.key === 'Escape' && menuElement?.open) {
        menuElement.open = false;
        menuElement.querySelector('summary')?.focus();
      }
    }

    document.addEventListener('pointerdown', closeProfileMenu);
    document.addEventListener('keydown', closeProfileMenuOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeProfileMenu);
      document.removeEventListener('keydown', closeProfileMenuOnEscape);
    };
  }, []);

  function toggleTheme() {
    setTheme((currentTheme) => currentTheme === 'dark' ? 'light' : 'dark');
  }

  const fields = useMemo(() => {
    const configuredFields = config?.fields || [];
    if (user?.role === 'member' && page === 'tickets') {
      const memberTicketFields = new Set(['title', 'description', 'priority', 'status', 'due_date']);
      return configuredFields.filter((field) => memberTicketFields.has(field.name));
    }
    return configuredFields;
  }, [config, page, user?.role]);

  async function handleLogin(email, password) {
    setAuthError('');
    const result = await request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setUser(result.data.user);
    setPage('dashboard');
    setError('');
    setNotice('');
  }

  async function handleLogout() {
    setError('');
    try {
      await request('/auth/logout', { method: 'POST' });
      setUser(null);
      setPage('dashboard');
      setRows([]);
      setStats(null);
      setActivity([]);
      setNotice('');
      setFormOpen(false);
      setDeleteTarget(null);
      setMobileNavOpen(false);
    } catch (logoutError) {
      setError(logoutError.message);
    }
  }

  function navigate(selectedPage) {
    setPage(selectedPage);
    setFormOpen(false);
    setDeleteTarget(null);
    setMobileNavOpen(false);
    setNotice('');
    setError('');
  }

  function toggleSidebar() {
    setSidebarOpen((isOpen) => !isOpen);
  }

  function startCreate() {
    if (!isAdmin) return;
    setEditing(null);
    setForm({});
    setFormOpen(true);
    setError('');
    setNotice('');
  }

  function startEdit(row) {
    if (!canEditPage) return;
    const values = {};
    for (const field of fields) {
      values[field.name] = row[field.name] ?? '';
    }
    setEditing(row[config.id]);
    setForm(values);
    setFormOpen(true);
    setError('');
    setNotice('');
  }

  function closeForm() {
    setEditing(null);
    setForm({});
    setFormOpen(false);
  }

  async function submitForm(event) {
    event.preventDefault();
    if (!isAdmin && !(user?.role === 'member' && page === 'tickets' && editing)) {
      setError('You do not have permission to change this record.');
      return;
    }
    setSaving(true);
    setError('');
    setNotice('');
    const payload = { ...form };
    for (const field of fields) {
      if (field.optional && (payload[field.name] === '' || payload[field.name] === undefined)) {
        payload[field.name] = null;
      }
      if (payload[field.name] === '' && !field.required && !field.requiredOnCreate) {
        payload[field.name] = null;
      }
    }
    if (page === 'users' && editing && !payload.password) delete payload.password;

    try {
      await request(
        `${config.endpoint}${editing ? `/${editing}` : ''}`,
        { method: editing ? 'PUT' : 'POST', body: JSON.stringify(payload) }
      );
      setNotice(`${config.label.slice(0, -1)} ${editing ? 'updated' : 'created'} successfully.`);
      setEditing(null);
      setForm({});
      setFormOpen(false);
      await loadPage(page);
    } catch (saveError) {
      if (saveError.status === 401) setUser(null);
      else setError(saveError.message);
    } finally {
      setSaving(false);
    }
  }

  async function deleteRow() {
    if (!isAdmin) {
      setError('Only administrators can delete records.');
      return;
    }
    if (!deleteTarget) return;
    setError('');
    setNotice('');
    try {
      await request(`${config.endpoint}/${deleteTarget[config.id]}`, { method: 'DELETE' });
      setNotice(`${config.label.slice(0, -1)} deleted successfully.`);
      if (editing === deleteTarget[config.id]) closeForm();
      setDeleteTarget(null);
      await loadPage(page);
    } catch (deleteError) {
      if (deleteError.status === 401) setUser(null);
      else setError(deleteError.message);
      setDeleteTarget(null);
    }
  }

  function renderField(field) {
    const value = form[field.name] ?? '';
    const required = field.required || (field.requiredOnCreate && !editing);
    if (field.options) {
      const options = (lookups[field.options] || []).filter(
        (option) => !field.memberOnly || String(option.role).toLowerCase() === 'member'
      );
      return (
        <select
          required={required && !field.optional}
          value={value}
          onChange={(event) => setForm({ ...form, [field.name]: event.target.value })}
        >
          <option value="">{field.optional ? 'No selection' : 'Select an option'}</option>
          {options.map((option) => (
            <option key={option[field.optionId]} value={option[field.optionId]}>
              {option[field.optionLabel]}
            </option>
          ))}
        </select>
      );
    }
    if (field.type === 'select') {
      return (
        <select
          required={field.required}
          value={value}
          onChange={(event) => setForm({ ...form, [field.name]: event.target.value })}
        >
          <option value="">Select an option</option>
          {field.choices.map((choice) => (
            <option key={choice} value={choice}>{choice.replace('_', ' ')}</option>
          ))}
        </select>
      );
    }
    const inputProps = {
      type: field.type || 'text',
      required,
      value,
      min: field.min,
      autoComplete: field.name === 'password' ? 'new-password' : undefined,
      placeholder: field.optionalOnEdit && editing ? 'Leave blank to keep current password' : undefined,
      onChange: (event) => setForm({ ...form, [field.name]: event.target.value }),
    };
    return field.type === 'textarea'
      ? <textarea {...inputProps} rows="3" />
      : <input {...inputProps} />;
  }

  if (authLoading) {
    return <main className="auth-loading"><span className="spinner" />Checking your session…</main>;
  }
  if (!user) {
    return <LoginScreen key={authError} onLogin={handleLogin} initialError={authError} theme={theme} onToggleTheme={toggleTheme} />;
  }

  return (
    <div className={`app-shell ${sidebarOpen ? 'sidebar-expanded' : 'sidebar-collapsed'} ${mobileNavOpen ? 'mobile-nav-open' : ''}`}>
      {mobileNavOpen && <button className="nav-overlay" aria-label="Close navigation" onClick={() => setMobileNavOpen(false)} />}
      <aside className="sidebar" aria-label="Sidebar navigation">
        <div className="sidebar-brand-row">
          <a
            className="brand"
            href="#"
            onClick={(event) => { event.preventDefault(); navigate('dashboard'); }}
            aria-label="QuickSite CRM overview"
          >
            <img className="brand-logo" src={brandLogo} alt="" />
            <span className="brand-copy"><strong>QuickSite</strong><small>CRM</small></span>
          </a>
          <button className="icon-button mobile-close" aria-label="Close navigation" onClick={() => setMobileNavOpen(false)}>
            <Icon name="close" size={19} />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Main navigation">
          {menu.filter(([key]) => isAdmin || key !== 'users').map(([key, label, icon]) => (
            <button
              key={key}
              className={`nav-item ${page === key ? 'active' : ''}`}
              onClick={() => navigate(key)}
              aria-current={page === key ? 'page' : undefined}
              data-tooltip={label}
            >
              <Icon name={icon} />
              <span className="nav-label">{label}</span>
              {page === key && <span className="active-indicator" />}
            </button>
          ))}
        </nav>

        <div className="sidebar-spacer" />
        <div className="sidebar-footer">
          <button
            className="sidebar-footer-action sidebar-lock-control"
            onClick={toggleSidebar}
            aria-label={sidebarOpen ? 'Unlock sidebar' : 'Lock sidebar open'}
            aria-pressed={sidebarOpen}
            title={sidebarOpen ? 'Unlock sidebar' : 'Lock sidebar open'}
            data-tooltip={sidebarOpen ? 'Unlock sidebar' : 'Lock sidebar open'}
          >
            <Icon name={sidebarOpen ? 'collapse' : 'expand'} size={18} />
            <span className="nav-label">{sidebarOpen ? 'Unlock sidebar' : 'Lock sidebar'}</span>
          </button>
          <button
            className="sidebar-footer-action"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            data-tooltip={theme === 'dark' ? 'Light mode' : 'Dark mode'}
          >
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={18} />
            <span className="nav-label">{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
          </button>
          <button
            className="sidebar-footer-action"
            onClick={handleLogout}
            aria-label="Sign out"
            data-tooltip="Sign out"
          >
            <Icon name="logout" size={18} />
            <span className="nav-label">Sign out</span>
          </button>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="topbar-title">
            <button className="mobile-menu icon-button" aria-label="Open navigation" onClick={() => setMobileNavOpen(true)}>
              <Icon name="menu" size={21} />
            </button>
            <div>
              <p className="eyebrow">QUICKSITE TECHNOLOGIES</p>
              <h1>{page === 'dashboard' ? 'Overview' : pageConfig[page].label}</h1>
            </div>
          </div>
          <div className="topbar-actions">
            <div className={`connection ${apiStatus}`} title={`Backend API ${apiStatus}`}>
              <span />
              <span className="connection-label">{apiStatus === 'connected' ? 'Online' : apiStatus === 'disconnected' ? 'Offline' : 'Checking'}</span>
            </div>
            <details className="profile-menu" ref={profileMenuRef}>
              <summary aria-label="Open account menu">
                <span className="avatar">{(user.full_name || 'Q').trim().slice(0, 1).toUpperCase()}</span>
                <span className="profile-copy"><strong>{user.full_name}</strong><small>{user.role}</small></span>
                <span className="profile-chevron">⌄</span>
              </summary>
              <div className="profile-popover">
                <div className="profile-popover-user"><strong>{user.full_name}</strong><span>{user.email}</span></div>
                <button onClick={handleLogout}><Icon name="logout" size={17} />Sign out</button>
              </div>
            </details>
          </div>
        </header>

        <section className="content">
          {error && <div className="message error" role="alert">{error}</div>}
          {notice && <div className="message success" role="status">{notice}</div>}

          {page === 'users' && !isAdmin ? (
            <div className="empty-panel" role="alert">
              <strong>Access denied</strong>
              <p>User management is available to administrators only.</p>
              <button className="button secondary" onClick={() => navigate('dashboard')}>Return to overview</button>
            </div>
          ) : page === 'dashboard' ? (
            <>
              <div className="dashboard-intro">
                <div>
                  <span className="section-kicker">YOUR WORKSPACE</span>
                  <h2>Good to have you back, <span>{user.full_name.split(' ')[0]}</span></h2>
                  <p>A clear view of your team's work, all in one place.</p>
                </div>
                <button className="button secondary refresh-button" onClick={() => loadPage(page)} disabled={loading}>
                  <Icon name="refresh" size={17} /> Refresh
                </button>
              </div>

              {loading && !stats ? (
                <div className="loading-panel"><span className="spinner" />Loading your workspace…</div>
              ) : stats ? (
                <>
                  <div className="stats-grid">
                    {[
                      ['Clients', stats.totalClients, 'clients'],
                      ['Projects', stats.totalProjects, 'projects'],
                      ['Tickets', stats.totalTickets, 'tickets'],
                      ['Meetings', stats.totalMeetings, 'meetings'],
                      ['Team members', stats.totalUsers, 'users'],
                    ].filter(([, , icon]) => isAdmin || icon !== 'users').map(([label, total, icon], index) => (
                      <button
                        type="button"
                        className={`stat-card stat-card-${index}`}
                        key={label}
                        onClick={() => navigate(icon)}
                        aria-label={`View ${label.toLowerCase()}`}
                      >
                        <div className="stat-heading"><span className="stat-icon"><Icon name={icon} size={19} /></span><span className="stat-accent" /></div>
                        <p>{label}</p>
                        <strong>{total}</strong>
                      </button>
                    ))}
                  </div>

                  <div className="dashboard-grid">
                    <section className="panel activity-panel">
                      <div className="panel-heading">
                        <div><span className="section-kicker">LATEST UPDATES</span><h3>Recent activity</h3></div>
                        <span className="panel-icon"><Icon name="activity" size={18} /></span>
                      </div>
                      {!isAdmin ? (
                        <div className="activity-empty"><span className="empty-icon"><Icon name="activity" size={20} /></span><strong>Activity log is restricted</strong><p>Workspace activity is available to administrators.</p></div>
                      ) : loading ? <div className="panel-loading">Refreshing activity…</div> : activity.length === 0 ? (
                        <div className="activity-empty"><span className="empty-icon"><Icon name="activity" size={20} /></span><strong>No activity yet</strong><p>Updates from your workspace will appear here.</p></div>
                      ) : (
                        <ul className="activity-list">
                          {activity.map((item) => (
                            <li key={item.log_id}>
                              <span className="activity-avatar">{(item.full_name || 'Q').slice(0, 1).toUpperCase()}</span>
                              <div className="activity-copy"><p><strong>{item.full_name}</strong> {item.action_text}</p><time><Icon name="clock" size={13} />{dateTime(item.log_time)}</time></div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </section>
                    <aside className="panel workspace-panel">
                      <div className="workspace-glow" />
                      <span className="workspace-kicker">QUICKSITE CRM</span>
                      <h3>Make good work<br />move forward.</h3>
                      <p>Keep client relationships, team delivery, and daily details connected.</p>
                      <div className="workspace-links">
                        <button onClick={() => navigate('projects')}>View projects <Icon name="arrow" size={16} /></button>
                        <button onClick={() => navigate('clients')}>Browse clients <Icon name="arrow" size={16} /></button>
                      </div>
                    </aside>
                  </div>
                </>
              ) : (
                <div className="empty-panel"><strong>Workspace summary unavailable</strong><p>Check the error above and refresh when the API is available.</p></div>
              )}
            </>
          ) : (
            <>
              <div className="page-intro">
                <div className="page-intro-copy">
                  <button className="back-button" aria-label="Back to overview" title="Back to overview" onClick={() => navigate('dashboard')}>
                    <Icon name="back" size={17} />
                  </button>
                  <div><span className="section-kicker">WORKSPACE DIRECTORY</span><h2>{config.label}</h2><p>{config.description}</p></div>
                </div>
                {isAdmin && <button className="button primary" onClick={startCreate}><Icon name="plus" size={18} /> Add {config.label.slice(0, -1)}</button>}
              </div>

              <div className="table-card">
                <div className="table-toolbar">
                  <div><strong>{config.label} records</strong><span>{loading ? 'Updating…' : `${rows.length} ${rows.length === 1 ? 'record' : 'records'}`}</span></div>
                  <button className="icon-button table-refresh" aria-label={`Refresh ${config.label}`} title="Refresh" onClick={() => loadPage(page)} disabled={loading}>
                    <Icon name="refresh" size={18} />
                  </button>
                </div>
                {loading ? <div className="loading-panel"><span className="spinner" />Loading {config.label.toLowerCase()}…</div> : rows.length === 0 ? (
                  <div className="empty-state">
                    <span className="empty-icon"><Icon name={menu.find(([key]) => key === page)?.[2] || 'overview'} size={22} /></span>
                    <strong>{isAdmin ? `No ${config.label.toLowerCase()} yet` : `No assigned ${config.label.toLowerCase()}`}</strong>
                    <span>{isAdmin ? 'Create the first record to get this part of your workspace moving.' : 'Records appear here when you have an eligible project or meeting assignment.'}</span>
                    {isAdmin && <button className="button secondary" onClick={startCreate}><Icon name="plus" size={16} /> Add {config.label.slice(0, -1)}</button>}
                  </div>
                ) : (
                  <div className="table-wrap">
                    <table aria-label={`${config.label} records`}>
                      <thead><tr>{config.columns.map(([, label]) => <th key={label}>{label}</th>)}{canEditPage && <th className="actions-heading">Actions</th>}</tr></thead>
                      <tbody>
                        {rows.map((row) => (
                          <tr key={row[config.id]}>
                            {config.columns.map(([key]) => (
                              <td key={key}>
                                {key === 'status' || key === 'priority' || key === 'role'
                                  ? <span className={`status-badge badge-${String(row[key] || '').toLowerCase().replace(/_/g, '-')}`}>{display(row[key]).replace(/_/g, ' ')}</span>
                                  : display(row[key])}
                              </td>
                            ))}
                            {canEditPage && (
                              <td className="actions-cell">
                                <button className="row-action" aria-label={`Edit ${config.label.slice(0, -1)}`} title="Edit" onClick={() => startEdit(row)}><Icon name="edit" size={16} /></button>
                                {isAdmin && <button className="row-action row-action-delete" aria-label={`Delete ${config.label.slice(0, -1)}`} title="Delete" onClick={() => setDeleteTarget(row)}><Icon name="trash" size={16} /></button>}
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </section>
      </main>

      {formOpen && config && (
        <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closeForm(); }}>
          <form className="editor-modal" onSubmit={submitForm} role="dialog" aria-modal="true" aria-labelledby="editor-title">
            <div className="editor-heading">
              <div><span className="section-kicker">{editing ? 'UPDATE RECORD' : 'NEW RECORD'}</span><h3 id="editor-title">{editing ? `Edit ${config.label.slice(0, -1)}` : `Add ${config.label.slice(0, -1)}`}</h3><p>Enter the details below to {editing ? 'update this record' : 'add it to your workspace'}.</p></div>
              <button type="button" className="icon-button modal-close" aria-label="Close form" onClick={closeForm}><Icon name="close" size={19} /></button>
            </div>
            <div className="form-grid">
              {fields.map((field) => (
                <label key={field.name} className={field.type === 'textarea' ? 'wide' : ''}>
                  <span>{field.label}{field.required || (field.requiredOnCreate && !editing) ? <i> *</i> : ''}{field.optionalOnEdit && editing ? <small>Optional</small> : null}</span>
                  {renderField(field)}
                </label>
              ))}
            </div>
            <div className="form-actions"><button type="button" className="button secondary" onClick={closeForm}>Cancel</button><button className="button primary" disabled={saving}>{saving ? <><span className="spinner" /> Saving…</> : editing ? 'Save changes' : 'Create record'}</button></div>
          </form>
        </div>
      )}

      {deleteTarget && config && (
        <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setDeleteTarget(null); }}>
          <section className="confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="delete-title" aria-describedby="delete-description">
            <span className="confirm-icon"><Icon name="trash" size={22} /></span>
            <h3 id="delete-title">Delete this {config.label.slice(0, -1).toLowerCase()}?</h3>
            <p id="delete-description">
              {page === 'projects'
                ? 'This permanently deletes the project, its tickets, linked meetings, member assignments, and meeting participants.'
                : page === 'clients'
                  ? 'This permanently deletes the client. A client with linked projects cannot be deleted.'
                  : 'This action cannot be undone.'}
            </p>
            <div className="form-actions"><button className="button secondary" onClick={() => setDeleteTarget(null)}>Cancel</button><button className="button danger-button" onClick={deleteRow}>Delete record</button></div>
          </section>
        </div>
      )}
    </div>
  );
}

export default App;
