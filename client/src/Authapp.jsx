// client/src/AuthApp.jsx
// Urban Eye auth + role-based UI for react-router-dom. Everything is in this one file:
// AuthProvider, useAuth, ProtectedRoute, LoginPage, RegisterPage, and the three dashboards
// (CitizenDashboard, OfficerDashboard, AdminDashboard), with their own styles. Needs React 18+.
//
// NOTE: the role checks here only hide pages. The server enforces the real rules (requireRole).


import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom';
import ReCAPTCHA from 'react-google-recaptcha';
import WardSelect from './components/WardSelect';
import ReportIssue from './pages/ReportIssue';
import IssueList from './pages/IssueList';
import WardAnnouncements from './components/announcements/WardAnnouncements';
import AdminAnalyticsDashboard from './components/admin/AdminAnalyticsDashboard';
import AdminDashboardView from './components/admin/AdminDashboard';
import VerificationQueue from './components/admin/VerificationQueue';
import OfficerManagement from './components/admin/OfficerManagement';
import CouncilWardManagement from './components/admin/CouncilWardManagement';
import AssignedWardQueue from './components/officer/AssignedWardQueue';
import OfficerFieldDashboard from './components/officer/OfficerFieldDashboard';
import NotificationTemplates from './components/officer/NotificationTemplates';
import CitizenDashboardView from './components/citizen/CitizenDashboard';
import MyReports from './components/citizen/MyReports';
import axiosInstance from './services/axiosInstance';

// ---------------------------------------------------------------- config
const API = 'http://localhost:5000/api/auth'; // change for deployment
const STORE_KEY = 'urban_eye_session';
const EXPIRED_MSG = 'Your session has expired. Please log in again.';

const ROLE_LABEL = {
  citizen: 'Citizen',
  field_officer: 'Officer',
  supervisor: 'Supervisor',
  admin: 'Admin',
};
const OFFICER_ROLES = ['Field Officer', 'Supervisor', 'Admin']; // matches OFFICER.ROLE enum

// Where each role lands after login (matches the routes in App.jsx)
const ROLE_HOME = { citizen: '/dashboard', field_officer: '/officer', supervisor: '/officer', admin: '/admin' };

// Which roles may open which page. The sidebar is built from this.
const PAGES = {
  home: { label: 'Dashboard', roles: ['citizen', 'field_officer', 'supervisor', 'admin'] },
  announcements: { label: 'Ward Announcements', roles: ['citizen', 'field_officer', 'supervisor', 'admin'] },
  analytics: { label: 'Analytics & Reports', roles: ['supervisor', 'admin'] },
  report: { label: 'Report an Issue', roles: ['citizen'] },
  mine: { label: 'My Reports', roles: ['citizen'] },
  allIssues: { label: 'All Ward Issues', roles: ['citizen'] },
  assigned: { label: 'My Assigned Issues', roles: ['field_officer'] },
  issues: { label: 'Ward Issues', roles: ['supervisor', 'admin'] },
  verify: { label: 'Verification Queue', roles: ['supervisor', 'admin'] },
  officers: { label: 'Officer Management', roles: ['admin'] },
  addOfficer: { label: 'Add Officer', roles: ['admin'] },
  councils: { label: 'Council & Wards', roles: ['admin'] },
    notifications: { label: 'Notification Templates', roles: ['field_officer', 'supervisor'] },
  profile: { label: 'My Profile', roles: ['citizen', 'field_officer', 'supervisor', 'admin'] },
};
  

// ---------------------------------------------------------------- api + session helpers
async function request(path, { method = 'GET', body, token } = {}) {
  let res;
  try {
    res = await fetch(`${API}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw Object.assign(new Error('Cannot reach the server. Check that it is running.'), { status: 0 });
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.message || 'Something went wrong'), { status: res.status });
  return data;
}

const loadSession = () => {
  try {
    const s = JSON.parse(localStorage.getItem(STORE_KEY));
    return s && s.token && s.user && s.user.role ? s : null;
  } catch {
    return null;
  }
};
const saveSession = (s) => {
  try {
    if (s) localStorage.setItem(STORE_KEY, JSON.stringify(s));
    else localStorage.removeItem(STORE_KEY);
  } catch {
    /* storage unavailable: session lasts until reload */
  }
};

// ---------------------------------------------------------------- auth context
const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(loadSession); // { token, user }
  const [notice, setNotice] = useState('');
  const [checking, setChecking] = useState(() => !!loadSession());

  const clear = useCallback((message = '') => {
    saveSession(null);
    setSession(null);
    setNotice(message);
  }, []);

  const signIn = useCallback((s) => {
    saveSession(s);
    setSession(s);
    setNotice('');
  }, []);
  // Update the stored user (and token, if the server sent a new one) after a profile change
  const updateUser = useCallback((patch, token) => {
    setSession((prev) => {
      const s = { token: token || prev.token, user: { ...prev.user, ...patch } };
      saveSession(s);
      return s;
    });
  }, []);

  const signOut = useCallback(async () => {
    try {
      await request('/logout', { method: 'POST', token: session?.token });
    } catch {
      /* logout is stateless: always clear locally */
    }
    clear();
  }, [session, clear]);

  // Calls that need the token. A 401 means it expired, so go back to login.
  const authed = useCallback(
    async (path, opts = {}) => {
      try {
        return await request(path, { ...opts, token: session?.token });
      } catch (e) {
        if (e.status === 401) clear(EXPIRED_MSG);
        throw e;
      }
    },
    [session, clear]
  );

  // On first load, check that a stored token is still valid
  useEffect(() => {
    if (!session) {
      setChecking(false);
      return;
    }
    request('/me', { token: session.token })
      .then(({ user }) => {
        const s = { token: session.token, user };
        saveSession(s);
        setSession(s);
      })
      .catch(() => clear(EXPIRED_MSG))
      .finally(() => setChecking(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const value = useMemo(
    () => ({ session, user: session?.user, notice, checking, signIn, signOut, authed, updateUser }),
    [session, notice, checking, signIn, signOut, authed, updateUser]
  );
  return (
    <AuthContext.Provider value={value}>
      <style>{CSS}</style>
      {children}
    </AuthContext.Provider>
  );
}

// ---------------------------------------------------------------- small UI pieces
function LogoMark({ size = 36 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="Urban Eye logo">
      <path
        d="M4 32C12 16 22 10 32 10C42 10 52 16 60 32C52 48 42 54 32 54C22 54 12 48 4 32Z"
        fill="#fff" stroke="#17324D" strokeWidth="4" strokeLinejoin="round"
      />
      <circle cx="32" cy="32" r="14" fill="#23845B" />
      <path d="M32 23.5c-4.4 0-7.5 3.2-7.5 7.3 0 5.2 7.5 12.2 7.5 12.2s7.5-7 7.5-12.2c0-4.1-3.1-7.3-7.5-7.3z" fill="#fff" />
      <circle cx="32" cy="30.8" r="2.8" fill="#23845B" />
      <circle cx="55" cy="10" r="5.5" fill="#D92D20" stroke="#F5F7FA" strokeWidth="2" />
    </svg>
  );
}

function Field({ label, error, hint, ...props }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} aria-invalid={!!error} {...props} />
      {error ? <span className="err">{error}</span> : hint ? <span className="hint">{hint}</span> : null}
    </div>
  );
}

function PasswordField({ label, error, hint, ...props }) {
  const id = useId();
  const [show, setShow] = useState(false);
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="pw">
        <input id={id} type={show ? 'text' : 'password'} aria-invalid={!!error} {...props} />
        <button type="button" className="link-btn" onClick={() => setShow((v) => !v)}>
          {show ? 'Hide' : 'Show'}
        </button>
      </div>
      {error ? <span className="err">{error}</span> : hint ? <span className="hint">{hint}</span> : null}
    </div>
  );
}

function Select({ label, error, children, ...props }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} aria-invalid={!!error} {...props}>
        {children}
      </select>
      {error && <span className="err">{error}</span>}
    </div>
  );
}

const Alert = ({ kind = 'error', children }) =>
  children ? (
    <div className={`alert ${kind}`} role={kind === 'error' ? 'alert' : 'status'}>
      {children}
    </div>
  ) : null;

const RoleBadge = ({ role }) => <span className={`badge ${role}`}>{ROLE_LABEL[role] || role}</span>;

// ---------------------------------------------------------------- signed-out screens
function SplitLayout({ children }) {
  return (
    <div className="split">
      <aside className="panel">
        <div className="brand">
          <LogoMark />
          <span>Urban Eye</span>
        </div>
        <div>
          <h2>Report. Verify. Resolve.</h2>
          <p>A civic issue triage and verification system for your Municipal Council.</p>
          <ul>
            <li><i style={{ background: '#D92D20' }} />Emergency alerts and community voting, in two tracks</li>
            <li><i style={{ background: '#23845B' }} />Fixes confirmed with officer photo proof</li>
            <li><i style={{ background: '#B3C3D6' }} />Announcements for your ward</li>
          </ul>
        </div>
        <small>Municipal Council service portal</small>
      </aside>
      <main className="stage">{children}</main>
    </div>
  );
}

export function LoginPage() {
  const { session } = useAuth();
  if (session) return <Navigate to={ROLE_HOME[session.user.role] || '/'} replace />;
  return (
    <SplitLayout>
      <LoginCard />
    </SplitLayout>
  );
}

export function RegisterPage() {
  const { session } = useAuth();
  if (session) return <Navigate to={ROLE_HOME[session.user.role] || '/'} replace />;
  return (
    <SplitLayout>
      <RegisterCard />
    </SplitLayout>
  );
}

function LoginCard() {
  const { signIn, notice } = useAuth();
  const [kind, setKind] = useState('citizen'); // citizen | officer
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [captchaToken, setCaptchaToken] = useState(null);
const captchaRef = useRef(null);
const captchaEnabled = import.meta.env.VITE_RECAPTCHA_ENABLED === 'true';

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!identifier.trim() || !password) {
      setError(kind === 'citizen' ? 'Enter your email or NIC number and your password.' : 'Enter your email or employee ID and your password.');
      return;
    }
    if (captchaEnabled && !captchaToken) {
  setError('Please complete the CAPTCHA verification.');
  return;
}
    setBusy(true);
    try {
      const data = await request(kind === 'citizen' ? '/login' : '/officer/login', {
        method: 'POST',
        body: {
  identifier: identifier.trim(),
  password,
  captchaToken,
},
      }); 
      if (!data.user) throw new Error('Unexpected response from the server');
      signIn({ token: data.token, user: data.user });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const switchKind = (k) => {
    setKind(k);
    setIdentifier('');
    setError('');
  };

  return (
    <form className="card narrow" onSubmit={submit} noValidate>
      <div>
        <h1>{kind === 'citizen' ? 'Welcome back' : 'Officer sign in'}</h1>
        <p className="sub">
          {kind === 'citizen' ? 'Log in to report and track issues in your ward.' : 'Use your council email or employee ID.'}
        </p>
      </div>
      <div className="seg" role="group" aria-label="Account type">
        <button type="button" aria-pressed={kind === 'citizen'} onClick={() => switchKind('citizen')}>Citizen</button>
        <button type="button" aria-pressed={kind === 'officer'} onClick={() => switchKind('officer')}>Officer</button>
      </div>
      <Alert kind="warn">{notice}</Alert>
      <Alert>{error}</Alert>
      <Field
        label={kind === 'citizen' ? 'Email or NIC number' : 'Email or Employee ID'}
        value={identifier}
        onChange={(e) => setIdentifier(e.target.value)}
        placeholder={kind === 'citizen' ? 'you@example.com or NIC' : 'e.g. ADMIN001'}
        autoComplete="username"
      />
      <PasswordField label="Password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
      {captchaEnabled && (
  <ReCAPTCHA
    ref={captchaRef}
    sitekey={import.meta.env.VITE_RECAPTCHA_SITE_KEY}
    onChange={(token) => setCaptchaToken(token)}
    onExpired={() => setCaptchaToken(null)}
  />
)}
      <div style={{ textAlign: 'right', marginTop: -8 }}>
        <Link className="link-btn" to="/forgot-password">Forgot password?</Link>
      </div>
      <button className="btn" type="submit" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
      {kind === 'citizen' ? (
        <p className="foot">
          New here? <Link className="link-btn" to="/register">Create an account</Link>
        </p>
      ) : (
        <p className="foot">Officer accounts are created by an administrator.</p>
      )}
    </form>
  );
}

function RegisterCard() {
  const [f, setF] = useState({ full_name: '', nic: '', mobile_number: '', email: '', ward_id: '', password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [captchaToken, setCaptchaToken] = useState(null);
  const captchaRef = useRef(null);
  const captchaEnabled = import.meta.env.VITE_RECAPTCHA_ENABLED === 'true';

  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));

  const validate = () => {
    const e = {};
    if (!f.full_name.trim()) e.full_name = 'Enter your full name';
    if (!f.nic.trim()) e.nic = 'Enter your NIC number';
    if (!/^(?:\+94|0)7\d{8}$/.test(f.mobile_number.trim())) e.mobile_number = 'Enter a valid mobile number, e.g. 0771234567';
    if (f.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) e.email = 'Enter a valid email address';
    if (!f.ward_id) e.ward_id = 'Select your ward';
    if (f.password.length < 8 || new TextEncoder().encode(f.password).length > 72) e.password = 'Password must be 8 to 72 characters';
    if (f.confirm !== f.password) e.confirm = 'Passwords do not match';
    return e;
  };

  const submit = async (ev) => {
    ev.preventDefault();
    setError('');
    const e = validate();
    if (captchaEnabled && !captchaToken) {
  setError('Please complete the CAPTCHA verification.');
  return;
}
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      await request('/register', {
        method: 'POST',
        body: {
          full_name: f.full_name.trim(),
          nic: f.nic.trim(),
          mobile_number: f.mobile_number.trim(),
          email: f.email.trim() || undefined,
          ward_id: Number(f.ward_id),
          password: f.password,
          captchaToken,
        },
      });
      setDone(f.email.trim() ? 'email' : 'plain');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <div className="card narrow">
        <h1>Account created</h1>
        <p className="sub">
          {done === 'email'
            ? 'We sent a verification link to your email. Verify it to report issues. You can already log in and vote.'
            : 'You can now log in. Add an email in your profile when you want to report issues.'}
        </p>
        <Link className="btn" to="/login">Go to login</Link>
      </div>
    );
  }

  return (
    <form className="card wide" onSubmit={submit} noValidate>
      <div>
        <h1>Create your account</h1>
        <p className="sub">Your NIC is verified and stored only as a secure hash.</p>
      </div>
      <Alert>{error}</Alert>
      <div className="grid2">
        <Field label="Full name" value={f.full_name} onChange={set('full_name')} error={errors.full_name} placeholder="As on your NIC" autoComplete="name" />
        <Field label="NIC number" value={f.nic} onChange={set('nic')} error={errors.nic} placeholder="Old or new format" />
        <Field label="Mobile number" value={f.mobile_number} onChange={set('mobile_number')} error={errors.mobile_number} placeholder="07X XXX XXXX" autoComplete="tel" />
        <Field label="Email" value={f.email} onChange={set('email')} error={errors.email} placeholder="you@example.com" autoComplete="email" />
      </div>
      <WardSelect
        value={f.ward_id}
        onChange={(id) => setF((p) => ({ ...p, ward_id: id }))}
        error={errors.ward_id}
      />
      <div className="grid2">
        <PasswordField label="Password" value={f.password} onChange={set('password')} error={errors.password} placeholder="8 to 72 characters" autoComplete="new-password" />
        <PasswordField label="Confirm password" value={f.confirm} onChange={set('confirm')} error={errors.confirm} placeholder="Repeat password" autoComplete="new-password" />
      </div>
            {captchaEnabled && (
        <ReCAPTCHA
          ref={captchaRef}
          sitekey={import.meta.env.VITE_RECAPTCHA_SITE_KEY}
          onChange={(token) => setCaptchaToken(token)}
          onExpired={() => setCaptchaToken(null)}
        />
      )}
      <button className="btn" type="submit" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
      <p className="foot">
        Already registered? <Link className="link-btn" to="/login">Log in</Link>
      </p>
    </form>
  );
}

// ---------------------------------------------------------------- signed-in shell (role-based)
function Dashboard({ keys }) {
  const { user, signOut } = useAuth();
  const [searchParams] = useSearchParams();
  const nav = useMemo(() => (keys && keys.length > 0 ? keys : ['home', 'profile']), [keys]);
  const [page, setPage] = useState(() => {
    const requested = searchParams.get('tab');
    return requested && nav.includes(requested) ? requested : 'home';
  });
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [sidebarCounts, setSidebarCounts] = useState({
    issues: 0,
    announcements: 0,
    myReports: 0,
    wardIssues: 0,
  });
  const role = user.role;
  const isOfficer = role === 'field_officer' || role === 'supervisor';
  const isCitizen = role === 'citizen';

  const updateCounts = useCallback(({ issuesCount, announcementsCount, myReportsCount, wardIssuesCount }) => {
    setSidebarCounts((prev) => ({
      issues: issuesCount !== undefined ? issuesCount : prev.issues,
      announcements: announcementsCount !== undefined ? announcementsCount : prev.announcements,
      myReports: myReportsCount !== undefined ? myReportsCount : prev.myReports,
      wardIssues: wardIssuesCount !== undefined ? wardIssuesCount : prev.wardIssues,
    }));
  }, []);

  useEffect(() => {
    if (!isOfficer) return;
    axiosInstance
      .get('/issues?limit=100')
      .then((res) => {
        const list = res.data?.data || res.data?.issues || res.data || [];
        if (Array.isArray(list)) {
          setSidebarCounts((prev) => ({ ...prev, issues: list.length }));
        }
      })
      .catch(() => {});

    axiosInstance
      .get('/announcements')
      .then((res) => {
        const list = res.data?.data || res.data?.announcements || res.data || [];
        if (Array.isArray(list)) {
          setSidebarCounts((prev) => ({ ...prev, announcements: list.length }));
        }
      })
      .catch(() => {});
  }, [isOfficer]);

  useEffect(() => {
    if (!isCitizen) return;
    const wardQuery = user?.ward_id ? `?ward_id=${user.ward_id}&limit=100` : '?limit=100';
    axiosInstance
      .get(`/issues${wardQuery}`)
      .then((res) => {
        const total = res.data?.pagination?.total;
        const list = res.data?.data || [];
        setSidebarCounts((prev) => ({
          ...prev,
          wardIssues: total !== undefined ? total : (Array.isArray(list) ? list.length : 0),
        }));
      })
      .catch(() => {});

    axiosInstance
      .get('/issues/my-reports')
      .then((res) => {
        const total = res.data?.pagination?.total;
        const list = res.data?.data || [];
        setSidebarCounts((prev) => ({
          ...prev,
          myReports: total !== undefined ? total : (Array.isArray(list) ? list.length : 0),
        }));
      })
      .catch(() => {});

    const annEndpoint = user?.ward_id
      ? `/announcements/ward/${user.ward_id}?active_only=1`
      : '/announcements?active_only=1';
    axiosInstance
      .get(annEndpoint)
      .then((res) => {
        const list = res.data?.data || res.data?.announcements || [];
        if (Array.isArray(list)) {
          setSidebarCounts((prev) => ({ ...prev, announcements: list.length }));
        }
      })
      .catch(() => {});
  }, [isCitizen, user?.ward_id]);

  return (
    <div className="shell">
      <header className="topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <button
            type="button"
            className="mobile-nav-toggle"
            onClick={() => setMobileNavOpen((prev) => !prev)}
            aria-label={mobileNavOpen ? 'Close menu' : 'Open menu'}
          >
            {mobileNavOpen ? (
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            ) : (
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="3" y1="6" x2="21" y2="6"></line>
                <line x1="3" y1="12" x2="21" y2="12"></line>
                <line x1="3" y1="18" x2="21" y2="18"></line>
              </svg>
            )}
          </button>
          <div
            className="brand dark"
            onClick={() => setPage('home')}
            style={{ cursor: 'pointer', userSelect: 'none' }}
          >
            <LogoMark />
            <span>Urban Eye</span>
          </div>
        </div>
        <div className="who">
          <RoleBadge role={role} />
          <span className="user-name">{user.full_name}</span>
          <button className="link-btn" onClick={signOut}>Log out</button>
        </div>
      </header>

      {/* Mobile Drawer Backdrop */}
      {mobileNavOpen && (
        <div
          className="mobile-nav-backdrop"
          onClick={() => setMobileNavOpen(false)}
          aria-hidden="true"
        />
      )}

      <div className="body">
        {isOfficer ? (
          <nav className={`side officer-side ${mobileNavOpen ? 'open' : ''}`} aria-label="Field Operations">
            <div style={{
              fontSize: '11px',
              fontWeight: 700,
              color: '#94A3B8',
              letterSpacing: '0.05em',
              textTransform: 'uppercase',
              padding: '4px 12px 10px 12px',
            }}>
              FIELD OPERATIONS
            </div>

            {/* 1. Dashboard */}
            <button
              className={`officer-side-btn ${page === 'home' ? 'on' : ''}`}
              onClick={() => { setPage('home'); setMobileNavOpen(false); }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>
                  <polyline points="9 22 9 12 15 12 15 22"></polyline>
                </svg>
                <span>Dashboard</span>
              </div>
              {page === 'home' && (
                <span style={{ width: '6px', height: '6px', background: '#34D399', borderRadius: '50%' }} />
              )}
            </button>

            {/* 2. Ward Announcements */}
            <button
              className={`officer-side-btn ${page === 'announcements' ? 'on' : ''}`}
              onClick={() => { setPage('announcements'); setMobileNavOpen(false); }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M11 5 6 9H2v6h4l5 4V5z"></path>
                  <path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path>
                  <path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path>
                </svg>
                <span>Ward Announcements</span>
              </div>
              <span style={{
                background: '#FEF3C7',
                color: '#D97706',
                fontSize: '11px',
                fontWeight: 700,
                padding: '1px 7px',
                borderRadius: '9999px',
              }}>
                {sidebarCounts.announcements}
              </span>
            </button>

            {/* 3. My Assigned Issues */}
            <button
              className={`officer-side-btn ${['assigned', 'issues'].includes(page) ? 'on' : ''}`}
              onClick={() => { setPage(role === 'supervisor' ? 'issues' : 'assigned'); setMobileNavOpen(false); }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 11l3 3L22 4"></path>
                  <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path>
                </svg>
                <span>{role === 'supervisor' ? 'Ward Issues' : 'My Assigned Issues'}</span>
              </div>
              <span style={{
                background: '#F1F5F9',
                color: '#64748B',
                fontSize: '11px',
                fontWeight: 700,
                padding: '1px 7px',
                borderRadius: '9999px',
              }}>
                {sidebarCounts.issues}
              </span>
            </button>

            {/* Additional Supervisor options */}
            {/* 4. Notification Templates */}
<button
  className={`officer-side-btn ${page === 'notifications' ? 'on' : ''}`}
  onClick={() => {
    setPage('notifications');
    setMobileNavOpen(false);
  }}
>
  <span>Notification Templates</span>
</button>
            {role === 'supervisor' && (
              <>
                <button
                  className={`officer-side-btn ${page === 'analytics' ? 'on' : ''}`}
                  onClick={() => { setPage('analytics'); setMobileNavOpen(false); }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="18" y1="20" x2="18" y2="10"></line>
                      <line x1="12" y1="20" x2="12" y2="4"></line>
                      <line x1="6" y1="20" x2="6" y2="14"></line>
                    </svg>
                    <span>Analytics & Reports</span>
                  </div>
                </button>
                <button
                  className={`officer-side-btn ${page === 'verify' ? 'on' : ''}`}
                  onClick={() => { setPage('verify'); setMobileNavOpen(false); }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
                    </svg>
                    <span>Verification Queue</span>
                  </div>
                </button>
              </>
            )}

            {/* 4. My Profile */}
            <button
              className={`officer-side-btn ${page === 'profile' ? 'on' : ''}`}
              onClick={() => { setPage('profile'); setMobileNavOpen(false); }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                  <circle cx="12" cy="7" r="4"></circle>
                </svg>
                <span>My Profile</span>
              </div>
            </button>
          </nav>
        ) : isCitizen ? (
          <nav className={`side officer-side ${mobileNavOpen ? 'open' : ''}`} aria-label="Citizen Portal">
            <div style={{
              fontSize: '11px',
              fontWeight: 700,
              color: '#94A3B8',
              letterSpacing: '0.05em',
              textTransform: 'uppercase',
              padding: '4px 12px 10px 12px',
            }}>
              CITIZEN PORTAL
            </div>

            {/* 1. Dashboard */}
            <button
              className={`officer-side-btn ${page === 'home' ? 'on' : ''}`}
              aria-current={page === 'home' ? 'page' : undefined}
              onClick={() => { setPage('home'); setMobileNavOpen(false); }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>
                  <polyline points="9 22 9 12 15 12 15 22"></polyline>
                </svg>
                <span>Dashboard</span>
              </div>
              {page === 'home' && (
                <span style={{ width: '6px', height: '6px', background: '#34D399', borderRadius: '50%' }} />
              )}
            </button>

            {/* 2. Ward Announcements */}
            <button
              className={`officer-side-btn ${page === 'announcements' ? 'on' : ''}`}
              aria-current={page === 'announcements' ? 'page' : undefined}
              onClick={() => { setPage('announcements'); setMobileNavOpen(false); }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M11 5 6 9H2v6h4l5 4V5z"></path>
                  <path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path>
                  <path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path>
                </svg>
                <span>Ward Announcements</span>
              </div>
              <span style={{
                background: page === 'announcements' ? 'rgba(255,255,255,0.2)' : '#FEF3C7',
                color: page === 'announcements' ? '#FFFFFF' : '#D97706',
                fontSize: '11px',
                fontWeight: 700,
                padding: '1px 7px',
                borderRadius: '9999px',
              }}>
                {sidebarCounts.announcements}
              </span>
            </button>

            {/* 3. Report an Issue */}
            <button
              className={`officer-side-btn ${page === 'report' ? 'on' : ''}`}
              aria-current={page === 'report' ? 'page' : undefined}
              onClick={() => { setPage('report'); setMobileNavOpen(false); }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10"></circle>
                  <line x1="12" y1="8" x2="12" y2="16"></line>
                  <line x1="8" y1="12" x2="16" y2="12"></line>
                </svg>
                <span>Report an Issue</span>
              </div>
              {page === 'report' && (
                <span style={{ width: '6px', height: '6px', background: '#34D399', borderRadius: '50%' }} />
              )}
            </button>

            {/* 4. My Reports */}
            <button
              className={`officer-side-btn ${page === 'mine' ? 'on' : ''}`}
              aria-current={page === 'mine' ? 'page' : undefined}
              onClick={() => { setPage('mine'); setMobileNavOpen(false); }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                  <polyline points="14 2 14 8 20 8"></polyline>
                  <line x1="16" y1="13" x2="8" y2="13"></line>
                  <line x1="16" y1="17" x2="8" y2="17"></line>
                </svg>
                <span>My Reports</span>
              </div>
              <span style={{
                background: page === 'mine' ? 'rgba(255,255,255,0.2)' : '#F1F5F9',
                color: page === 'mine' ? '#FFFFFF' : '#64748B',
                fontSize: '11px',
                fontWeight: 700,
                padding: '1px 7px',
                borderRadius: '9999px',
              }}>
                {sidebarCounts.myReports}
              </span>
            </button>

            {/* 5. All Ward Issues */}
            <button
              className={`officer-side-btn ${page === 'allIssues' ? 'on' : ''}`}
              aria-current={page === 'allIssues' ? 'page' : undefined}
              onClick={() => { setPage('allIssues'); setMobileNavOpen(false); }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polygon points="12 2 2 7 12 12 22 7 12 2"></polygon>
                  <polyline points="2 17 12 22 22 17"></polyline>
                  <polyline points="2 12 12 17 22 12"></polyline>
                </svg>
                <span>All Ward Issues</span>
              </div>
              <span style={{
                background: page === 'allIssues' ? 'rgba(255,255,255,0.2)' : '#F1F5F9',
                color: page === 'allIssues' ? '#FFFFFF' : '#64748B',
                fontSize: '11px',
                fontWeight: 700,
                padding: '1px 7px',
                borderRadius: '9999px',
              }}>
                {sidebarCounts.wardIssues}
              </span>
            </button>

            {/* 6. My Profile */}
            <button
              className={`officer-side-btn ${page === 'profile' ? 'on' : ''}`}
              aria-current={page === 'profile' ? 'page' : undefined}
              onClick={() => { setPage('profile'); setMobileNavOpen(false); }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                  <circle cx="12" cy="7" r="4"></circle>
                </svg>
                <span>My Profile</span>
              </div>
              {page === 'profile' && (
                <span style={{ width: '6px', height: '6px', background: '#34D399', borderRadius: '50%' }} />
              )}
            </button>
          </nav>
        ) : (
          <nav className={`side ${mobileNavOpen ? 'open' : ''}`} aria-label="Main">
            {nav.map((p) => (
              <button
                key={p}
                className={page === p ? 'on' : ''}
                aria-current={page === p ? 'page' : undefined}
                onClick={() => {
                  setPage(p);
                  setMobileNavOpen(false);
                }}
              >
                {PAGES[p]?.label || p}
              </button>
            ))}
          </nav>
        )}

        <main
          className="content"
          style={{
            position: 'relative',
            overflow: 'hidden',
            maxWidth: '100%',
            width: '100%',
            padding: 0,
          }}
        >
          
          {/* Background image layer*/}
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 0,
              backgroundImage: "url('/report-bg.jpeg')",
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              backgroundRepeat: 'no-repeat',
              opacity: 0.35,
              pointerEvents: 'none',
              zIndex: 0,
            }}
          />
          <div
            style={{
              position: 'relative',
              zIndex: 1,
              padding: isOfficer || isCitizen ? '28px 32px' : (role === 'admin' && page === 'home') ? '32px' : '28px 32px',
              minHeight: '100%',
            }}
          >
            {isCitizen && <VerifyBanner />}
            {page === 'allIssues' ? (
              <IssueList onReport={() => setPage('report')} />
            ) : page === 'mine' ? (
              <MyReports onNavigate={setPage} onCountsChange={updateCounts} />
            ) : page === 'home' ? (
              isOfficer ? (
                <OfficerFieldDashboard user={user} onNavigate={setPage} onCountsChange={updateCounts} />
              ) : role === 'admin' ? (
                <AdminDashboardView user={user} onNavigate={setPage} />
              ) : isCitizen ? (
                <CitizenDashboardView user={user} onNavigate={setPage} onCountsChange={updateCounts} />
              ) : (
                <Placeholder title="Dashboard" />
              )
            ) : page === 'announcements' ? (
              <WardAnnouncements user={user} canManage={['admin', 'supervisor', 'field_officer'].includes(role)} />
            ) : page === 'analytics' ? (
              <AdminAnalyticsDashboard />
            ) : page === 'report' ? (
              <ReportGate go={setPage} defaultWardId={user.ward_id || ''} />
            ) : page === 'profile' ? (
              <Profile />
            ) : page === 'officers' ? (
              <OfficerManagement user={user} onNavigate={setPage} />
            ) : page === 'addOfficer' ? (
              <AddOfficer onNavigate={setPage} />
            ) : page === 'councils' ? (
              <CouncilWardManagement user={user} onNavigate={setPage} />
            ) : page === 'assigned' || page === 'issues' ? (
              <AssignedWardQueue user={user} onNavigate={setPage} />
            ) : page === 'verify' ? (
              <VerificationQueue user={user} onNavigate={setPage} />
            ) : page === 'notifications' ? (
              <NotificationTemplates />  
            ) : (
              <Placeholder title={PAGES[page]?.label || 'Page'} />
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

const Placeholder = ({ title }) => {
  if (title === 'My assigned issues' || title === 'Ward issues') {
    return <AssignedWardQueue />;
  }
  return (
    <div>
      <h1>{title}</h1>
      <p className="sub">This page will be built in a later sprint.</p>
    </div>
  );
};

// Admin only: POST /officers
function AddOfficer({ onNavigate }) {
  const { authed } = useAuth();
  const empty = { employee_id: '', full_name: '', email: '', password: '', role: 'Field Officer', council_id: '', ward_id: '', department: '' };
  const [f, setF] = useState(empty);
  const [wards, setWards] = useState([]);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    request('/wards').then((d) => setWards(d.wards)).catch(() => { });
  }, []);

  const councils = [...new Set(wards.map((w) => w.council_id))];
  const wardsInCouncil = wards.filter((w) => String(w.council_id) === String(f.council_id));
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value, ...(k === 'council_id' ? { ward_id: '' } : {}) }));

  const submit = async (ev) => {
    ev.preventDefault();
    setError('');
    setOk('');
    const e = {};
    if (!f.employee_id.trim()) e.employee_id = 'Enter the employee ID';
    if (!f.full_name.trim()) e.full_name = 'Enter the full name';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) e.email = 'Enter a valid email address';
    if (f.password.length < 8 || new TextEncoder().encode(f.password).length > 72) e.password = 'Password must be 8 to 72 characters';
    if (!f.council_id) e.council_id = 'Select a council';
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      const d = await authed('/officers', {
        method: 'POST',
        body: {
          employee_id: f.employee_id.trim(),
          full_name: f.full_name.trim(),
          email: f.email.trim(),
          password: f.password,
      
          role: f.role,
          council_id: Number(f.council_id),
          ward_id: f.ward_id ? Number(f.ward_id) : undefined,
          department: f.department.trim() || undefined,
        },
      });
      setOk(`Officer created: ${d.officer.full_name} (${ROLE_LABEL[d.officer.role]}).`);
      setF(empty);
    } catch (err) {
      if (err.status !== 401) setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="form-page" onSubmit={submit} noValidate>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1>Add officer</h1>
          <p className="sub">Only administrators can create officer accounts.</p>
        </div>
        {onNavigate && (
          <button
            type="button"
            className="btn ghost fit"
            onClick={() => onNavigate('officers')}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
          >
            ← Back to Officer Directory
          </button>
        )}
      </div>
      {ok && (
        <Alert kind="success">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <span>{ok}</span>
            {onNavigate && (
              <button
                type="button"
                className="btn fit small"
                style={{ padding: '4px 10px', fontSize: '12px' }}
                onClick={() => onNavigate('officers')}
              >
                View in Directory →
              </button>
            )}
          </div>
        </Alert>
      )}
      <Alert>{error}</Alert>
      <div className="grid2">
        <Field label="Employee ID" value={f.employee_id} onChange={set('employee_id')} error={errors.employee_id} placeholder="e.g. OFF014" />
        <Field label="Full name" value={f.full_name} onChange={set('full_name')} error={errors.full_name} placeholder="Officer name" />
        <Field label="Email" value={f.email} onChange={set('email')} error={errors.email} placeholder="name@council.lk" />
        <PasswordField label="Temporary password" value={f.password} onChange={set('password')} error={errors.password} placeholder="8 to 72 characters" autoComplete="new-password" />
        <Select label="Role" value={f.role} onChange={set('role')}>
          {OFFICER_ROLES.map((r) => <option key={r}>{r}</option>)}
        </Select>
        <Select label="Council" value={f.council_id} onChange={set('council_id')} error={errors.council_id}>
          <option value="">Select council</option>
          {councils.map((c) => <option key={c} value={c}>Council {c}</option>)}
        </Select>
        <Select label="Ward (optional)" value={f.ward_id} onChange={set('ward_id')} disabled={!f.council_id}>
          <option value="">All wards</option>
          {wardsInCouncil.map((w) => <option key={w.ward_id} value={w.ward_id}>{w.ward_name}</option>)}
        </Select>
        <Field label="Department (optional)" value={f.department} onChange={set('department')} placeholder="e.g. Sanitation" />
      </div>
      <button className="btn fit" type="submit" disabled={busy}>{busy ? 'Creating…' : 'Create officer'}</button>
    </form>
  );
}

// ---------------------------------------------------------------- email verification
function ResendVerification() {
  const { authed } = useAuth();
  const [state, setState] = useState('idle'); // idle | busy | sent
  const [msg, setMsg] = useState('');

  const send = async () => {
    setState('busy');
    setMsg('');
    try {
      await authed('/resend-verification', { method: 'POST' });
      setState('sent');
    } catch (e) {
      if (e.status !== 401) setMsg(e.message);
      setState('idle');
    }
  };

  if (state === 'sent') return <strong> Link sent. Check your email.</strong>;
  return (
    <>
      {' '}
      <button type="button" className="link-btn" onClick={send} disabled={state === 'busy'}>
        {state === 'busy' ? 'Sending…' : 'Resend link'}
      </button>
      {msg && <span className="err"> {msg}</span>}
    </>
  );
}

// Shown at the top of the citizen dashboard while the email is not verified
function VerifyBanner() {
  const { authed } = useAuth();
  const [info, setInfo] = useState(null);

  useEffect(() => {
    authed('/me').then((d) => setInfo(d.user)).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!info || info.email_verified) return null;
  return (
    <div style={{ marginBottom: '20px' }}>
      <Alert kind="warn">
        {info.email ? (
          <>
            Please verify your email address ({info.email}). You can vote now, but you need a verified email to report issues.
            <ResendVerification />
          </>
        ) : (
          <>Add an email address in My profile. You need a verified email to report issues.</>
        )}
      </Alert>
    </div>
  );
}

// Replaces the report page for citizens who have not verified their email
function ReportGate({ go, defaultWardId }) {
  const { authed } = useAuth();
  const [info, setInfo] = useState(null);

  useEffect(() => {
    authed('/me').then((d) => setInfo(d.user)).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!info) return <div className="skeleton" aria-busy="true" aria-label="Loading" />;
  if (info.email_verified) return <ReportIssue defaultWardId={defaultWardId} />;

  return (
    <div className="pcard form-card">
      <h1>Verify your email to report an issue</h1>
      {info.email ? (
        <p className="sub">
          We sent a verification link to <strong>{info.email}</strong>. Open it, then come back here.
          You can still vote on issues while you wait.
          <ResendVerification />
        </p>
      ) : (
        <>
          <p className="sub">Reporting an issue needs a verified email address. You can still vote on issues without one.</p>
          <div className="pactions-left">
            <button className="btn" type="button" onClick={() => go('profile')}>Add my email</button>
          </div>
        </>
      )}
    </div>
  );
}

export function VerifyEmailPage() {
  const [params] = useSearchParams();
  return (
    <SplitLayout>
      <VerifyCard token={params.get('token') || ''} />
    </SplitLayout>
  );
}

function VerifyCard({ token }) {
  const [state, setState] = useState('checking'); // checking | ok | invalid
  const ran = useRef(false); // in dev mode React runs effects twice, and a link can only be used once

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    request('/verify-email', { method: 'POST', body: { token } })
      .then(() => setState('ok'))
      .catch(() => setState('invalid'));
  }, [token]);

  if (state === 'checking') return <div className="card narrow"><p className="sub">Verifying your email…</p></div>;

  if (state === 'ok') {
    return (
      <div className="card narrow">
        <h1>Email verified</h1>
        <p className="sub">Thank you. You can now report issues.</p>
        <Link className="btn" to="/login">Continue</Link>
      </div>
    );
  }

  return (
    <div className="card narrow">
      <h1>This link has expired</h1>
      <p className="sub">The verification link is invalid, already used, or older than 24 hours. Log in and choose "Resend link" from your dashboard.</p>
      <Link className="btn" to="/login">Go to login</Link>
    </div>
  );
}

// ---------------------------------------------------------------- password reset
export function ForgotPasswordPage() {
  return (
    <SplitLayout>
      <ForgotCard />
    </SplitLayout>
  );
}

function ForgotCard() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait <= 0) return undefined;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const submit = async (e) => {
    if (e) e.preventDefault();
    setError('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter a valid email address');
      return;
    }
    setBusy(true);
    try {
      await request('/forgot-password', { method: 'POST', body: { email: email.trim() } });
      setSent(true);
      setWait(60);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <div className="card narrow">
        <h1>Check your email</h1>
        <p className="sub">
          If an account exists for <strong>{email.trim()}</strong>, we have sent a link to reset your password.
          It expires in 30 minutes.
        </p>
        <button className="btn-outline" type="button" disabled={wait > 0 || busy} onClick={submit}>
          {wait > 0 ? `Resend in ${wait}s` : 'Resend link'}
        </button>
        <p className="foot"><Link className="link-btn" to="/login">Back to login</Link></p>
      </div>
    );
  }

  return (
    <form className="card narrow" onSubmit={submit} noValidate>
      <div>
        <h1>Forgot your password?</h1>
        <p className="sub">Enter your account email and we will send you a link to reset it.</p>
      </div>
      <Alert>{error}</Alert>
      <Field label="Email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" />
      <button className="btn" type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send reset link'}</button>
      <p className="foot"><Link className="link-btn" to="/login">Back to login</Link></p>
    </form>
  );
}

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  return (
    <SplitLayout>
      <ResetCard token={params.get('token') || ''} />
    </SplitLayout>
  );
}

function ResetCard({ token }) {
  const [state, setState] = useState('checking'); // checking | ready | invalid | done
  const [pw, setPw] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const n = pw ? strength(pw) : 0;

  useEffect(() => {
    request(`/reset-password/check?token=${encodeURIComponent(token)}`)
      .then(() => setState('ready'))
      .catch(() => setState('invalid'));
  }, [token]);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    const er = {};
    if (pw.length < 8 || new TextEncoder().encode(pw).length > 72) er.pw = 'Password must be 8 to 72 characters';
    if (confirm !== pw) er.confirm = 'Passwords do not match';
    setErrors(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    try {
      await request('/reset-password', { method: 'POST', body: { token, new_password: pw } });
      setState('done');
    } catch (err) {
      if (err.message.includes('invalid or has expired')) setState('invalid');
      else setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (state === 'checking') return <div className="card narrow"><p className="sub">Checking your link…</p></div>;

  if (state === 'invalid') {
    return (
      <div className="card narrow">
        <h1>This link has expired</h1>
        <p className="sub">The reset link is invalid, already used, or older than 30 minutes.</p>
        <Link className="btn" to="/forgot-password">Request a new link</Link>
        <p className="foot"><Link className="link-btn" to="/login">Back to login</Link></p>
      </div>
    );
  }

  if (state === 'done') {
    return (
      <div className="card narrow">
        <h1>Password updated</h1>
        <p className="sub">You can now log in with your new password.</p>
        <Link className="btn" to="/login">Go to login</Link>
      </div>
    );
  }

  return (
    <form className="card narrow" onSubmit={submit} noValidate>
      <div>
        <h1>Set a new password</h1>
        <p className="sub">Use at least 8 characters. Longer passwords are safer.</p>
      </div>
      <Alert>{error}</Alert>
      <PasswordField label="New password" value={pw} onChange={(e) => setPw(e.target.value)} error={errors.pw} autoComplete="new-password" />
      <div className="meter" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => <i key={i} className={i < n ? 'on' : ''} />)}
      </div>
      <div className="hint">Strength: {STRENGTH_LABEL[n]}. 8 to 72 characters.</div>
      <PasswordField label="Confirm new password" value={confirm} onChange={(e) => setConfirm(e.target.value)} error={errors.confirm} autoComplete="new-password" />
      <button className="btn" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Update password'}</button>
    </form>
  );
}
// ---------------------------------------------------------------- profile management
const fmtMonth = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) : '');
const initials = (n = '') => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');

const LockIcon = () => (
  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#4B5B70" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="5" y="11" width="14" height="9" rx="2" />
    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </svg>
);

const RoField = ({ label, value }) => (
  <div className="field">
    <label>{label}</label>
    <div className="ro"><span>{value || '-'}</span><LockIcon /></div>
  </div>
);

const InfoRow = ({ label, children }) => (
  <div className="irow"><span>{label}</span><span>{children || '-'}</span></div>
);

function Profile() {
  const { authed, updateUser } = useAuth();
  const [me, setMe] = useState(null);
  const [view, setView] = useState('view'); // view | edit | password
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const d = await authed('/me');
      setMe(d.user);
      setError('');
    } catch (e) {
      if (e.status !== 401) setError(e.message);
    }
  }, [authed]);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(''), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const done = (msg) => {
    setToast(msg);
    setView('view');
    load();
  };

  if (error) return <Alert>{error}</Alert>;
  if (!me) return <div className="skeleton" aria-busy="true" aria-label="Loading profile" />;

  return (
    <div className="profile">
      {toast && <div className="toast" role="status">{toast}</div>}
      {view === 'view' && <ProfileView me={me} onEdit={() => setView('edit')} onPassword={() => setView('password')} />}
      {view === 'edit' && (
        <EditProfile
          me={me}
          onCancel={() => setView('view')}
          onSaved={(patch, token) => {
            updateUser(patch, token);
            done('Profile updated');
          }}
        />
      )}
      {view === 'password' && (
        <ChangePassword
          onCancel={() => setView('view')}
          onSaved={() => {
            updateUser({ force_change_password: false });
            done('Password updated');
          }}
        />
      )}
    </div>
  );
}

function ProfileView({ me, onEdit, onPassword }) {
  const isCitizen = me.kind === 'citizen';
  const score = Math.min(100, Math.max(0, Number(me.credibility_score) || 0));
  return (
    <>
      <div className="pcard phead">
        <div className="avatar" aria-hidden="true">{initials(me.full_name)}</div>
        <div>
          <div className="pname">{me.full_name}</div>
          <RoleBadge role={me.role} />
        </div>
        <div className="pactions">
          <button className="btn-outline" onClick={onPassword}>Change password</button>
          {isCitizen && <button className="btn" onClick={onEdit}>Edit profile</button>}
        </div>
      </div>

      {isCitizen ? (
        <>
          <div className="pgrid">
            <div className="pcard">
              <h3>Personal information</h3>
              <InfoRow label="Full name">{me.full_name}</InfoRow>
              <InfoRow label="Mobile number">{me.mobile_number}</InfoRow>
              <InfoRow label="Email">
                {me.email}{' '}
                {me.email && <span className={`badge ${me.email_verified ? 'ok' : 'warn'}`}>{me.email_verified ? 'Verified' : 'Unverified'}</span>}
              </InfoRow>
              <InfoRow label="Address">{me.address || 'Not provided'}</InfoRow>
            </div>
            <div className="pcard">
              <h3>Account</h3>
              <InfoRow label="NIC"><span className="badge ok">Verified</span></InfoRow>
              <InfoRow label="Member since">{fmtMonth(me.created_at)}</InfoRow>
              <InfoRow label="Ward">{me.ward_name}</InfoRow>
            </div>
            <div className="pcard">
              <h3>Credibility score</h3>
              <div className="score">{score}</div>
              <div className="bar"><i style={{ width: `${score}%` }} /></div>
              <div className="hint">Reflects how reliable your reports have been.</div>
            </div>
            <div className="pcard">
              <h3>Ward</h3>
              <InfoRow label="Ward">{me.ward_name}</InfoRow>
              <InfoRow label="Council">{me.council_name}</InfoRow>
            </div>
          </div>
          <DeactivateCard />
        </>
      ) : (
        <>
          <Alert kind="warn">These details are managed by an administrator. Contact them to request a change.</Alert>
          <div className="pcard form-card">
            <div className="grid2">
              <RoField label="Employee ID" value={me.employee_id} />
              <RoField label="Full name" value={me.full_name} />
              <RoField label="Email" value={me.email} />
              <RoField label="Department" value={me.department} />
              <RoField label="Council" value={me.council_name} />
              <RoField label="Ward" value={me.ward_name || 'All wards'} />
            </div>
          </div>
        </>
      )}
    </>
  );
}

function EditProfile({ me, onCancel, onSaved }) {
  const { authed } = useAuth();
  const start = {
    full_name: me.full_name || '',
    mobile_number: me.mobile_number || '',
    email: me.email || '',
    address: me.address || '',
    ward_id: me.ward_id,
  };
  const [f, setF] = useState(start);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const dirty = JSON.stringify(f) !== JSON.stringify(start);
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));
  const cancel = () => {
    if (!dirty || window.confirm('Discard your changes?')) onCancel();
  };

  const submit = async (ev) => {
    ev.preventDefault();
    setError('');
    const e = {};
    if (!f.full_name.trim()) e.full_name = 'Enter your full name';
    if (!/^(?:\+94|0)7\d{8}$/.test(f.mobile_number.trim())) e.mobile_number = 'Enter a valid mobile number, e.g. 0771234567';
    if (f.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) e.email = 'Enter a valid email address';
    if (!f.ward_id) e.ward_id = 'Select your ward';
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      const d = await authed('/me', {
        method: 'PATCH',
        body: {
          full_name: f.full_name.trim(),
          mobile_number: f.mobile_number.trim(),
          email: f.email.trim(),
          address: f.address.trim(),
          ward_id: Number(f.ward_id),
        },
      });
      onSaved({ full_name: d.user.full_name, ward_id: d.user.ward_id }, d.token);
    } catch (err) {
      if (err.status !== 401) setError(err.message);
      setBusy(false);
    }
  };

  return (
    <form className="pcard form-card" onSubmit={submit} noValidate>
      <div>
        <h1>Edit profile</h1>
        <p className="sub">Update your contact details and ward.</p>
      </div>
      <Alert>{error}</Alert>
      <div className="grid2">
        <Field label="Full name" value={f.full_name} onChange={set('full_name')} error={errors.full_name} autoComplete="name" />
        <Field label="Mobile number" value={f.mobile_number} onChange={set('mobile_number')} error={errors.mobile_number} autoComplete="tel" />
        <Field label="Email" value={f.email} onChange={set('email')} error={errors.email} autoComplete="email" />
        <Field label="Address (optional)" value={f.address} onChange={set('address')} autoComplete="street-address" />
      </div>
      <RoField label="NIC number" value="Verified, not shown" />
      <WardSelect value={f.ward_id} onChange={(id) => setF((p) => ({ ...p, ward_id: id }))} error={errors.ward_id} />
      {String(f.ward_id) !== String(me.ward_id) && (
        <Alert kind="warn">Changing your ward moves future reports to the new ward. Reports you already made stay in your old ward.</Alert>
      )}
      <div className="pactions-left">
        <button className="btn" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
        <button className="btn-outline" type="button" onClick={cancel}>Cancel</button>
      </div>
    </form>
  );
}

const STRENGTH_LABEL = ['Too short', 'Weak', 'Fair', 'Good', 'Strong'];
const strength = (p) =>
  (p.length >= 8) + (p.length >= 12) + (/[a-z]/.test(p) && /[A-Z]/.test(p) && /\d/.test(p)) + /[^A-Za-z0-9]/.test(p);

function ChangePassword({ onCancel, onSaved }) {
  const { authed } = useAuth();
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const n = next ? strength(next) : 0;

  const submit = async (ev) => {
    ev.preventDefault();
    setError('');
    const e = {};
    if (!cur) e.cur = 'Enter your current password';
    if (next.length < 8 || new TextEncoder().encode(next).length > 72) e.next = 'Password must be 8 to 72 characters';
    else if (next === cur) e.next = 'New password must be different from the current one';
    if (confirm !== next) e.confirm = 'Passwords do not match';
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      await authed('/me/password', { method: 'POST', body: { current_password: cur, new_password: next } });
      onSaved();
    } catch (err) {
      if (err.status === 401) return;
      if (err.message.startsWith('Current password')) setErrors({ cur: err.message });
      else setError(err.message);
      setBusy(false);
    }
  };

  return (
    <form className="pcard form-card narrow-form" onSubmit={submit} noValidate>
      <div>
        <h1>Change password</h1>
        <p className="sub">Use at least 8 characters. Longer passwords are safer.</p>
      </div>
      <Alert>{error}</Alert>
      <PasswordField label="Current password" value={cur} onChange={(e) => setCur(e.target.value)} error={errors.cur} autoComplete="current-password" />
      <PasswordField label="New password" value={next} onChange={(e) => setNext(e.target.value)} error={errors.next} autoComplete="new-password" />
      <div className="meter" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => <i key={i} className={i < n ? 'on' : ''} />)}
      </div>
      <div className="hint">Strength: {STRENGTH_LABEL[n]}. 8 to 72 characters.</div>
      <PasswordField label="Confirm new password" value={confirm} onChange={(e) => setConfirm(e.target.value)} error={errors.confirm} autoComplete="new-password" />
      <div className="pactions-left">
        <button className="btn" type="submit" disabled={busy}>{busy ? 'Updating…' : 'Update password'}</button>
        <button className="btn-outline" type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

function DeactivateCard() {
  const { authed, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!password) {
      setError('Enter your password to confirm');
      return;
    }
    setBusy(true);
    try {
      await authed('/me/deactivate', { method: 'POST', body: { password } });
      await signOut();
    } catch (err) {
      if (err.status !== 401) setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className="pcard danger-card">
      <div className="drow">
        <div>
          <div className="dtitle">Deactivate account</div>
          <div className="hint">You will no longer be able to log in with this account.</div>
        </div>
        {!open && <button className="btn-outline danger" onClick={() => setOpen(true)}>Deactivate account</button>}
      </div>
      {open && (
        <form onSubmit={submit} noValidate className="dform">
          <PasswordField label="Enter your password to confirm" value={password} onChange={(e) => setPassword(e.target.value)} error={error} autoComplete="current-password" />
          <div className="pactions-left">
            <button className="btn danger-btn" type="submit" disabled={busy}>{busy ? 'Deactivating…' : 'Yes, deactivate'}</button>
            <button className="btn-outline" type="button" onClick={() => { setOpen(false); setPassword(''); setError(''); }}>Cancel</button>
          </div>
        </form>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- route guard + dashboards
// <ProtectedRoute>                    any logged-in user
// <ProtectedRoute roles={['admin']}>  only these roles (others go to their own home)
export function ProtectedRoute({ roles, children }) {
  const { session, checking } = useAuth();
  const location = useLocation();
  if (checking) return <div className="boot">Loading…</div>;
  if (!session) return <Navigate to="/login" replace state={{ from: location }} />;
  if (roles && !roles.includes(session.user.role)) {
    return <Navigate to={ROLE_HOME[session.user.role] || '/'} replace />;
  }
  return children;
}

export const CitizenDashboard = () => <Dashboard keys={['home', 'announcements', 'report', 'mine', 'allIssues', 'profile']} />;

export function OfficerDashboard() {
  const { user } = useAuth();
  const keys = user.role === 'supervisor'
    ? ['home', 'analytics', 'announcements', 'issues', 'verify', 'profile']
    : ['home', 'announcements', 'assigned', 'profile'];
  return <Dashboard keys={keys} />;
}

export const AdminDashboard = () => <Dashboard keys={['home', 'analytics', 'announcements', 'issues', 'verify', 'officers', 'addOfficer', 'councils', 'profile']} />;

// ---------------------------------------------------------------- styles
const CSS = `
:root{--primary:#17324D;--secondary:#23845B;--bg:#F5F7FA;--emergency:#D92D20;--text:#0F1F2E;--muted:#4B5B70;
--tint:#E4E9F0;--nav-tint:#E7EDF3;--panel-text:#D6E0EC;--panel-muted:#B3C3D6;--border-input:#8393A7;--border:#D8DFE8}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--text);font-family:Inter,system-ui,-apple-system,"Segoe UI",sans-serif}
h1{margin:0 0 6px;font-size:28px}
button{font-family:inherit}
.boot{display:grid;place-items:center;min-height:100vh;color:var(--muted)}
.sub{margin:0;font-size:15px;line-height:1.45;color:var(--muted)}
.foot{margin:0;text-align:center;font-size:15px;color:var(--muted)}

.split{display:flex;min-height:100vh}
.panel{flex:0 0 44%;padding:64px;background:var(--primary);color:#fff;display:flex;flex-direction:column;justify-content:space-between;gap:32px}
.panel h2{margin:0 0 16px;font-size:44px;line-height:1.1}
.panel p{margin:0 0 32px;font-size:18px;line-height:1.5;color:var(--panel-text);max-width:460px}
.panel ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:12px}
.panel li{display:flex;align-items:center}
.panel li i{width:10px;height:10px;border-radius:50%;margin-right:12px;flex:none}
.panel small{font-size:14px;color:var(--panel-muted)}
.brand{display:flex;align-items:center;gap:10px;font-weight:700;font-size:20px}
.brand.dark{color:var(--text);font-size:18px}
.stage{flex:1;display:flex;align-items:center;justify-content:center;padding:48px}
.card{width:100%;padding:40px;background:#fff;border:1px solid var(--border);border-radius:16px;display:flex;flex-direction:column;gap:18px}
.card.narrow{max-width:440px}
.card.wide{max-width:600px}

.field{display:flex;flex-direction:column;gap:6px;font-size:14px;font-weight:500}
.field input,.field select{height:48px;padding:0 14px;border:1px solid var(--border-input);border-radius:8px;font:400 16px inherit;font-family:inherit;background:#fff;color:var(--text);width:100%}
.field [aria-invalid="true"]{border-color:var(--emergency)}
.field .err{color:#B42318;font-weight:400}
.field .hint{color:var(--muted);font-weight:400}
.pw{position:relative}
.pw input{padding-right:64px}
.pw .link-btn{position:absolute;right:12px;top:50%;transform:translateY(-50%)}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:16px}

.btn{height:48px;border:0;border-radius:8px;background:var(--primary);color:#fff;font:600 16px inherit;font-family:inherit;cursor:pointer;padding:0 24px}
.btn{display:inline-flex;align-items:center;justify-content:center;text-decoration:none}
.btn.fit{align-self:flex-start;min-width:200px}
.btn:disabled{opacity:.6;cursor:default}
.link-btn{background:none;border:0;padding:0;color:var(--secondary);font-weight:600;font-size:15px;cursor:pointer}
.link-btn{text-decoration:none}
.link-btn:hover{text-decoration:underline}
:where(button,input,select):focus-visible{outline:3px solid #7FA6D1;outline-offset:2px}

.seg{display:flex;padding:4px;background:var(--tint);border-radius:10px;gap:4px}
.seg button{flex:1;height:40px;border:0;border-radius:8px;background:transparent;color:var(--text);font:600 15px inherit;font-family:inherit;cursor:pointer}
.seg button[aria-pressed="true"]{background:var(--primary);color:#fff}

.alert{padding:12px 14px;border-radius:8px;font-size:14px;line-height:1.4;border:1px solid}
.alert.error{background:#FEF3F2;border-color:#F4B8B2;color:#B42318}
.alert.success{background:#E8F5EE;border-color:#A8D5BC;color:#1B6B49}
.alert.warn{background:#FFFAEB;border-color:#F0D49A;color:#B54708}

.badge{display:inline-block;padding:4px 12px;border-radius:999px;font-size:13px;font-weight:600;background:var(--nav-tint);color:var(--primary)}
.badge.field_officer{background:var(--primary);color:#fff}
.badge.supervisor{background:var(--primary);color:#fff}
.badge.admin{background:var(--primary);color:#fff}

.shell{min-height:100vh;display:flex;flex-direction:column}
.topbar{height:64px;padding:0 32px;display:flex;align-items:center;justify-content:space-between;background:#fff;border-bottom:1px solid var(--border)}
.who{display:flex;align-items:center;gap:16px;font-size:15px}
.body{flex:1;display:flex}
.side{width:240px;padding:24px 16px;background:#fff;border-right:1px solid var(--border);display:flex;flex-direction:column;gap:6px}
.side button{text-align:left;padding:11px 16px;border:0;border-radius:8px;background:transparent;color:#616060;font-size:15px;cursor:pointer;font-family:inherit;transition:all .15s}
.side button:hover{background:var(--nav-tint);color:#17324D}
.side button.on{background:#17324D;color:#FFFFFF;font-weight:700;box-shadow:0px 1px 2px rgba(0,0,0,0.05)}
.officer-side-btn{display:flex;align-items:center;justify-content:space-between;width:100%;padding:10px 14px;border:0;border-radius:8px;background:transparent;color:#475569;font-size:14px;font-weight:500;cursor:pointer;font-family:inherit;transition:all .15s}
.officer-side-btn:hover{background:#F1F5F9;color:#17324D}
.officer-side-btn.on{background:#17324D;color:#FFFFFF;font-weight:600;box-shadow:0px 1px 2px rgba(0,0,0,0.05)}
.officer-side-btn.on svg{stroke:#FFFFFF}
.content{flex:1;padding:40px 48px;max-width:960px}
.form-page{display:flex;flex-direction:column;gap:24px;max-width:760px}
.tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:16px;margin-top:24px}
.tile{display:flex;flex-direction:column;gap:6px;text-align:left;padding:20px;background:#fff;border:1px solid var(--border);border-radius:12px;cursor:pointer;color:var(--text);font-size:15px}
.tile span{color:var(--muted)}
.tile:hover{border-color:var(--secondary)}

.profile{display:flex;flex-direction:column;gap:20px;max-width:900px}
.pcard{background:#fff;border:1px solid var(--border);border-radius:12px;padding:24px;display:flex;flex-direction:column;gap:6px}
.pcard h3{margin:0 0 6px;font-size:16px}
.form-card{gap:18px;max-width:720px}
.narrow-form{max-width:520px}
.phead{flex-direction:row;align-items:center;gap:20px}
.avatar{width:72px;height:72px;border-radius:50%;background:var(--primary);color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:26px;flex:none}
.pname{font-size:24px;font-weight:700;margin-bottom:6px}
.pactions{margin-left:auto;display:flex;gap:12px}
.pactions .btn,.pactions-left .btn{height:44px}
.pactions-left{display:flex;gap:12px;margin-top:6px}
.pgrid{display:grid;grid-template-columns:1fr 1fr;gap:20px;align-items:start}
.irow{display:flex;justify-content:space-between;gap:16px;padding:10px 0;border-bottom:1px solid var(--tint);font-size:15px}
.irow span:first-child{color:var(--muted)}
.irow span:last-child{font-weight:500;text-align:right}
.badge.ok{background:#E8F5EE;color:#1B6B49}
.badge.warn{background:#FFF1D6;color:#B54708}
.score{font-size:40px;font-weight:700;color:var(--secondary)}
.bar{height:8px;border-radius:4px;background:var(--tint)}
.bar i{display:block;height:8px;border-radius:4px;background:var(--secondary)}
.ro{height:48px;padding:0 14px;border-radius:8px;background:var(--tint);color:var(--muted);font-size:16px;font-weight:400;display:flex;align-items:center;justify-content:space-between}
.btn-outline{height:44px;padding:0 20px;border:1px solid var(--primary);border-radius:8px;background:#fff;color:var(--primary);font:600 15px inherit;font-family:inherit;cursor:pointer}
.btn-outline.danger{border-color:var(--emergency);color:#B42318}
.danger-btn{background:#B42318}
.danger-card{border-color:#F4B8B2}
.drow{display:flex;align-items:center;justify-content:space-between;gap:16px}
.dtitle{font-size:16px;font-weight:700;color:#B42318}
.dform{display:flex;flex-direction:column;gap:12px;margin-top:12px;max-width:420px}
.meter{display:flex;gap:6px}
.meter i{flex:1;height:6px;border-radius:3px;background:var(--tint)}
.meter i.on{background:var(--secondary)}
.toast{padding:12px 16px;border-radius:8px;background:#E8F5EE;border:1px solid #A8D5BC;color:#1B6B49;font-size:14px}
.skeleton{height:320px;border-radius:12px;background:linear-gradient(90deg,var(--tint),#fff,var(--tint));background-size:200% 100%;animation:sk 1.2s infinite}
@keyframes sk{to{background-position:-200% 0}}

.mobile-nav-toggle{display:none;background:none;border:none;padding:6px;cursor:pointer;color:#17324D;border-radius:6px;line-height:1}
.mobile-nav-toggle:hover{background:var(--nav-tint)}
.mobile-nav-backdrop{display:none}

@media (max-width:900px){
  .panel{display:none}
  .stage{padding:24px 16px}
  .card{padding:28px 20px}
  .grid2{grid-template-columns:1fr}
  .mobile-nav-toggle{display:inline-flex;align-items:center;justify-content:center}
  .mobile-nav-backdrop{display:block;position:fixed;top:64px;left:0;right:0;bottom:0;background:rgba(15,31,46,0.45);z-index:998;backdrop-filter:blur(2px)}
  .side{display:none;position:fixed;top:64px;left:0;bottom:0;width:260px;z-index:999;box-shadow:4px 0 20px rgba(0,0,0,0.15);background:#fff;overflow-y:auto}
  .side.open{display:flex}
  .content{padding:24px 16px;width:100%;box-sizing:border-box}
  .topbar{padding:0 16px}
  .pgrid{grid-template-columns:1fr}
  .phead{flex-wrap:wrap}
}

@media (max-width:540px){
  .topbar{padding:0 12px}
  .who{gap:8px;font-size:13px}
  .user-name{display:none}
}
`;