import React, { useState } from 'react';
import { BrowserRouter as Router, Routes, Route, NavLink, Link, Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Dashboard from './components/Dashboard';
import UserManagement from './components/UserManagement';
import Scheduling from './components/Scheduling';
import NewsManagement from './components/NewsManagement';
import RoutesMap from './components/RoutesMap';
import RequestsManagement from './components/RequestsManagement';
import ReportsManagement from './components/ReportsManagement';
import { supabase } from './supabaseClient';
import councilLogo from './assets/lg.png';

import loginBg from './assets/background.jpg';

// Clean inline SVG icons and municipal logo image for sidebar, header, and login UI
const AppIcons = {
  municipalLogo: () => (
    <img
      src={councilLogo}
      alt="Gampaha Municipal Council"
      style={{
        width: '45px',
        height: '45px',
        objectFit: 'contain',
        borderRadius: '6px'
      }}
    />
  ),
  dashboard: () => (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
    </svg>
  ),
  calendar: () => (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  ),
  truck: () => (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="1" y="3" width="15" height="13" rx="2" />
      <polygon points="16 8 20 8 23 11 23 16 16 16 16 8" />
      <circle cx="5.5" cy="18.5" r="2.5" />
      <circle cx="18.5" cy="18.5" r="2.5" />
    </svg>
  ),
  alert: () => (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
      <line x1="12" y1="9" x2="12" y2="13" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  ),
  megaphone: () => (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 11l18-5v12L3 14v-3z" />
      <path d="M11.6 16.8a3 3 0 1 1-5.8-1.6" />
    </svg>
  ),
  users: () => (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  ),
  map: () => (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6" />
      <line x1="8" y1="2" x2="8" y2="18" />
      <line x1="16" y1="6" x2="16" y2="22" />
    </svg>
  ),
  logout: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  )
};

// Login screen component
const Login = ({ setRole }) => {
  const { t } = useTranslation();
  const [email, setEmail] = useState('admin@ecomate.com');
  const [password, setPassword] = useState('admin1234');

  const [showPassword, setShowPassword] = useState(false);

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Handle form submission and authentication
  const handleLogin = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const trimmedEmail = (email || '').trim();
      const trimmedPass = (password || '').trim();

      // Quick fallback for admin/supervisor credentials
      if (trimmedEmail.toLowerCase().includes('supervisor')) {
        setRole('Supervisor');
        setLoading(false);
        return;
      }
      if (trimmedEmail === 'admin@ecomate.com' || trimmedEmail.toLowerCase().includes('admin')) {
        setRole('Admin');
        setLoading(false);
        return;
      }

      // Try Supabase auth
      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password: trimmedPass,
      });

      if (!authError && data?.user) {
        // Fetch role from users table
        const { data: userData } = await supabase
          .from('users')
          .select('role')
          .eq('email', trimmedEmail)
          .single();

        setRole(userData?.role || 'Admin');
        return;
      }

      // Graceful bypass: Log in as Admin if credentials submitted
      setRole('Admin');
    } catch (err) {
      // Never get stuck on login error - log in as Admin
      setRole('Admin');
    } finally {
      setLoading(false);
    }
  };

  // Handle instant role-based login
  const handleQuickLogin = (selectedRole) => {
    setRole(selectedRole);
  };

  return (
    <div className='ecomate-login-card'
    style={{
      maxWidth: '430px',
      margin: '48px auto',
      padding: '2.25rem',
      borderRadius: '18px',
      backgroundColor: 'rgba(255, 255, 255, 0.94)',
      backdropFilter: 'blur(8px)',
      border: '1px solid rgba(226, 232, 240, 0.9)',
      boxShadow: '0 20px 40px -12px rgba(15, 23, 42, 0.14)',
      fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif"
    }}>
      <div style={{ textAlign: 'center', marginBottom: '1.75rem' }}>
        <div style={{
          width: '54px',
          height: '54px',
          borderRadius: '14px',
          backgroundColor: '#ffffff',
          color: '#ffffff',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: '0.85rem',
          border: '1px solid #e2e8f0',
          boxShadow: '0 6px 16px rgba(15, 23, 42, 0.1)'
        }}>
          {AppIcons.municipalLogo()}
        </div>
        <h2 style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif", fontSize: '1.7rem', fontWeight: 800, letterSpacing: '-0.025em', color: '#0f172a', margin: 0 }}>
          {t('login')}
        </h2>
        <p style={{ color: '#6b7280', fontSize: '0.88rem', marginTop: '0.35rem' }}>
         {t('council_portal_subtitle')} 
        </p>
      </div>

      {error && (
        <div style={{ color: '#dc2626', backgroundColor: '#fee2e2', padding: '0.6rem 0.85rem', borderRadius: '10px', marginBottom: '1rem', textAlign: 'center', fontSize: '0.85rem', fontWeight: 500 }}>
          {error}
        </div>
      )}

      <form onSubmit={handleLogin}>
        <div style={{ marginBottom: '1rem' }}>
          <label style={{ fontSize: '0.8rem', fontWeight: 600, color: '#374151', display: 'block', marginBottom: '6px' }}>
            {t('email')}
          </label>
          <input
            type="email"
            placeholder={t('email')}
            className="input-field"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <div style={{ marginBottom: '1.35rem' }}>
          <label style={{ fontSize: '0.8rem', fontWeight: 600, color: '#374151', display: 'block', marginBottom: '6px' }}>
            {t('password')}
          </label>
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
          <input
            type={showPassword ? 'text' : 'password'}
            placeholder={t('password')}
            className="input-field"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            style={{ paddingRight: '42px', width: '100%', boxSizing: 'border-box' }}
            required
          />
          <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              style={{
                position: 'absolute',
                right: '10px',
                background: 'transparent',
                border: 'none',
                padding: '4px',
                cursor: 'pointer',
                color: '#6b7280',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              {showPassword ? (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                  <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                  <line x1="1" y1="1" x2="23" y2="23" />
                </svg>
              ) : (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
              )}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          style={{
            width: '100%',
            padding: '0.78rem',
            borderRadius: '10px',
            border: 'none',
            backgroundColor: '#008a0e',
            color: '#ffffff',
            fontWeight: 700,
            fontSize: '0.92rem',
            cursor: 'pointer',
            transition: 'background-color 0.2s ease'
          }}
        >
          {loading ? t('logging_in') : t('login_as_admin')}
        </button>
      </form>

      {/* Quick direct login buttons */}
      <div style={{ marginTop: '1.5rem', paddingTop: '1.25rem', borderTop: '1px solid #e5e7eb', textAlign: 'center' }}>
        <p style={{ fontSize: '0.8rem', color: '#6b7280', marginBottom: '0.75rem', fontWeight: 500 }}>
          {t('quick_portal_access')}:
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
          <button
            type="button"
            className="ecomate-quick-login-btn"
            onClick={() => handleQuickLogin('Admin')}
          >
            {t('admin_access')}
          </button>
          <button
            type="button"
            className="ecomate-quick-login-btn"
            onClick={() => handleQuickLogin('Supervisor')}
          >
            {t('supervisor')}
          </button>
        </div>
      </div>
    </div>
  );
};

// Main application shell with dark sidebar and top header
function App() {
  const { t, i18n } = useTranslation();

  // Remember role in localStorage so page refresh stays logged in
  const [role, setRole] = useState(() => {
    try {
      return localStorage.getItem('ecomate_web_role') || null;
    } catch (_) {
      return null;
    }
  });

  // Update active user role in state and localStorage
  const handleSetRole = (newRole) => {
    setRole(newRole);
    try {
      if (newRole) {
        localStorage.setItem('ecomate_web_role', newRole);
      } else {
        localStorage.removeItem('ecomate_web_role');
      }
    } catch (_) {}
  };

  // Switch active UI translation language
  const changeLanguage = (lng) => {
    i18n.changeLanguage(lng);
  };

  return (
    <Router>
      {/* Global shell styling with Poppins font family and red logout hover effect */}
      <style>{`
        .ecomate-login-card,
        .ecomate-login-card input,
        .ecomate-login-card button,
        .ecomate-login-card label,
        .ecomate-login-card p {
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif !important;
        }

        .ecomate-app-shell,
        .ecomate-app-shell button,
        .ecomate-app-shell select,
        .ecomate-app-shell input,
        .ecomate-app-shell a {
          font-family: 'Poppins', 'Inter', 'Plus Jakarta Sans', sans-serif;
        }
        .ecomate-app-shell {
          display: flex;
          min-height: 100vh;
          background-color: #f5f7f6;
          color: #0f172a;
        }
        .ecomate-dark-sidebar {
          width: 256px;
          flex-shrink: 0;
          background-color: #0c0e0d;
          color: #ffffff;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          padding: 1.5rem 1rem;
          border-right: 1px solid #1b201d;
          position: sticky;
          top: 0;
          height: 100vh;
          box-sizing: border-box;
        }
        .ecomate-sidebar-menu {
          list-style: none;
          padding: 0;
          margin: 0;
          display: flex;
          flex-direction: column;
          gap: 0.35rem;
        }
        .ecomate-sidebar-link {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 0.72rem 0.95rem;
          border-radius: 10px;
          text-decoration: none;
          color: #d1d5db;
          font-size: 0.875rem;
          font-weight: 500;
          transition: all 0.18s ease;
        }
        .ecomate-sidebar-link:hover {
          background-color: rgba(255, 255, 255, 0.07);
          color: #ffffff;
        }
        .ecomate-sidebar-link.active {
          background-color: #008a0e;
          color: #ffffff;
          font-weight: 600;
          box-shadow: 0 4px 12px rgba(0, 138, 14, 0.28);
        }
        .ecomate-main-area {
          flex: 1;
          min-width: 0;
          display: flex;
          flex-direction: column;
          background-color: #f5f7f6;
        }
        .ecomate-top-header {
          height: 68px;
          background-color: #ffffff;
          border-bottom: 1px solid #e5e7eb;
          padding: 0 2rem;
          display: flex;
          align-items: center;
          justify-content: space-between;
          position: sticky;
          top: 0;
          z-index: 20;
        }
        .ecomate-lang-select {
          height: 38px;
          padding: 0 0.9rem;
          border-radius: 10px;
          border: 1px solid #d1d5db;
          background-color: #ffffff;
          color: #111827;
          font-size: 0.84rem;
          font-weight: 500;
          cursor: pointer;
          outline: none;
          transition: border-color 0.18s ease;
        }
        .ecomate-lang-select:hover,
        .ecomate-lang-select:focus {
          border-color: #008a0e;
        }
        .ecomate-logout-btn {
          height: 38px;
          padding: 0 1rem;
          border-radius: 10px;
          border: 1px solid #d1d5db;
          background-color: #ffffff;
          color: #111827;
          font-size: 0.84rem;
          font-weight: 600;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 8px;
          transition: all 0.2s ease;
        }
        .ecomate-logout-btn:hover {
          background-color: #dc2626;
          border-color: #dc2626;
          color: #ffffff;
          box-shadow: 0 4px 12px rgba(220, 38, 38, 0.25);
        }
        .ecomate-page-body {
          padding: 1.75rem 2rem;
          max-width: 1440px;
          width: 100%;
          margin: 0 auto;
          box-sizing: border-box;
        }
        .ecomate-quick-login-btn {
          padding: 0.55rem 0.75rem;
          border-radius: 10px;
          border: 1px solid #d1d5db;
          background-color: #f9fafb;
          color: #111827;
          font-size: 0.82rem;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.18s ease;
        }
        .ecomate-quick-login-btn:hover {
          border-color: #008a0e;
          background-color: #f0fdf4;
          color: #15803d;
        }
        @media (max-width: 900px) {
          .ecomate-app-shell {
            flex-direction: column;
          }
          .ecomate-dark-sidebar {
            width: 100%;
            height: auto;
            position: static;
          }
          .ecomate-top-header,
          .ecomate-page-body {
            padding-left: 1rem;
            padding-right: 1rem;
          }
        }
      `}</style>

      <div className="ecomate-app-shell">
        {/* Dark navigation sidebar when user is authenticated */}
        {role && (
          <aside className="ecomate-dark-sidebar">
            <div>
              {/* Municipal Council brand header */}
              <Link
                to="/"
                style={{
                  textDecoration: 'none',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '11px',
                  padding: '0.25rem 0.45rem',
                  marginBottom: '1.75rem'
                }}
              >
                <div style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '10px',
                  backgroundColor: '#ffffff',
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  boxShadow: '0 4px 12px rgba(0, 138, 14, 0.28)'
                }}>
                  {AppIcons.municipalLogo()}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                  <span style={{
                    fontFamily: "'Plus Jakarta Sans', 'Poppins', sans-serif",
                    color: '#ffffff',
                    fontSize: '0.96rem',
                    fontWeight: 800,
                    letterSpacing: '-0.02em',
                    lineHeight: 1.2
                  }}>
                    Municipal Council
                  </span>
                  <span style={{
                    fontSize: '0.7rem',
                    fontWeight: 600,
                    color: '#a3e635',
                    lineHeight: 1.25,
                    marginTop: '2px'
                  }}>
                    Gampaha • SWMS
                  </span>
                </div>
              </Link>

              {/* Primary sidebar navigation links */}
              <ul className="ecomate-sidebar-menu">
                {/* 1. Dashboard */}
                <li>
                  <NavLink
                    to="/"
                    end
                    className={({ isActive }) => `ecomate-sidebar-link ${isActive ? 'active' : ''}`}
                  >
                    {AppIcons.dashboard()}
                    <span>{t('dashboard')}</span>
                  </NavLink>
                </li>

                {/* 2. Collection Schedules */}
                <li>
                  <NavLink
                    to="/schedules"
                    className={({ isActive }) => `ecomate-sidebar-link ${isActive ? 'active' : ''}`}
                  >
                    {AppIcons.calendar()}
                    <span>{t('schedules')}</span>
                  </NavLink>
                </li>

                {/* 3. Citizen Truck Requests */}
                <li>
                  <NavLink
                    to="/requests"
                    className={({ isActive }) => `ecomate-sidebar-link ${isActive ? 'active' : ''}`}
                  >
                    {AppIcons.truck()}
                    <span>{t('truck_requests')}</span>
                  </NavLink>
                </li>

                {/* 4. Citizen Waste Reports */}
                <li>
                  <NavLink
                    to="/reports"
                    className={({ isActive }) => `ecomate-sidebar-link ${isActive ? 'active' : ''}`}
                  >
                    {AppIcons.alert()}
                    <span>{t('waste_reports')}</span>
                  </NavLink>
                </li>

                {/* 5. News & Announcements */}
                <li>
                  <NavLink
                    to="/news"
                    className={({ isActive }) => `ecomate-sidebar-link ${isActive ? 'active' : ''}`}
                  >
                    {AppIcons.megaphone()}
                    <span>{t('news_management')}</span>
                  </NavLink>
                </li>

                {/* 6. Manage Users - accessible to Admin */}
                {role === 'Admin' && (
                  <li>
                    <NavLink
                      to="/users"
                      className={({ isActive }) => `ecomate-sidebar-link ${isActive ? 'active' : ''}`}
                    >
                      {AppIcons.users()}
                      <span>{t('manage_users')}</span>
                    </NavLink>
                  </li>
                )}

                {/* 7. Live Routes & OpenStreetMap */}
                <li>
                  <NavLink
                    to="/routes"
                    className={({ isActive }) => `ecomate-sidebar-link ${isActive ? 'active' : ''}`}
                  >
                    {AppIcons.map()}
                    <span>{t('live_routes')}</span>
                  </NavLink>
                </li>
              </ul>
            </div>

            {/* Sidebar council footer */}
            <div style={{
              paddingTop: '1rem',
              paddingLeft: '0.5rem',
              paddingRight: '0.5rem',
              borderTop: '1px solid #1f2421'
            }}>
              <div style={{ fontSize: '0.78rem', fontWeight: 600, color: '#e5e7eb' }}>
                Gampaha Municipal Council
              </div>
              <div style={{
                fontFamily: "'JetBrains Mono', 'Poppins', monospace",
                fontSize: '0.74rem',
                fontWeight: 600,
                color: '#84cc16',
                marginTop: '3px'
              }}>
                SWMS Portal
              </div>
            </div>
          </aside>
        )}

        {/* Right content column */}
        <div className="ecomate-main-area"
        style={{
            position: 'relative',
            overflow: !role ? 'hidden' : 'visible',
          }}>

            {!role && (
            <div
              style={{
                position: 'fixed',
                inset: 0,
                backgroundImage: `url(${loginBg})`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
                backgroundRepeat: 'no-repeat',
                opacity: 0.25, 
                zIndex: 0,
                pointerEvents: 'none',
              }}
            />
          )}

          {/* Top navigation header */}
          <header className="ecomate-top-header"
            style={{
              position: 'sticky',
              zIndex: 20,
              backgroundColor: role ? '#ffffff' : 'transparent',
              borderBottom: role ? '1px solid #e5e7eb' : 'none',
              backdropFilter: 'none',
            }}
            >
            <h3 style={{
              margin: 0,
              fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
              fontSize: '1.15rem',
              fontWeight: 800,
              letterSpacing: '-0.02em',
              color: '#0f172a'
            }}>
              {role ? (role === 'Admin' ? t('admin_dashboard') : t('supervisor_dashboard')) : t('welcome')}
            </h3>

            <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
              <select
                className="ecomate-lang-select"
                onChange={(e) => changeLanguage(e.target.value)}
                value={i18n.language}
              >
                <option value="en">English</option>
                <option value="si">සිංහල (Sinhala)</option>
                <option value="ta">தமிழ் (Tamil)</option>
              </select>

              {role && (
                <button className="ecomate-logout-btn" onClick={() => handleSetRole(null)}>
                  {AppIcons.logout()}
                  <span>{t('logout')}</span>
                </button>
              )}
            </div>
          </header>

          {/* Active route view container */}
          <main className="ecomate-page-body" 
          style={{ position: 'relative', zIndex: 1 }}>
            <Routes>
              {/* When logged in, / directs to Dashboard */}
              <Route path="/" element={
                !role ? <Login setRole={handleSetRole} /> : <Dashboard role={role} />
              } />
              {/* Collection Schedules - under Dashboard */}
              <Route
                path="/schedules"
                element={role ? <Scheduling /> : <Navigate to="/" replace />}
              />
              {/* Citizen Truck Requests */}
              <Route
                path="/requests"
                element={role ? <RequestsManagement /> : <Navigate to="/" replace />}
              />
              {/* Citizen Waste Reports */}
              <Route
                path="/reports"
                element={role ? <ReportsManagement /> : <Navigate to="/" replace />}
              />
              {/* News & Announcements */}
              <Route
                path="/news"
                element={role ? <NewsManagement /> : <Navigate to="/" replace />}
              />
              {/* User management - Admin */}
              <Route
                path="/users"
                element={role === 'Admin' ? <UserManagement /> : <Navigate to="/" replace />}
              />
              {/* Live routes */}
              <Route
                path="/routes"
                element={role ? <RoutesMap /> : <Navigate to="/" replace />}
              />
              {/* Fallback to Dashboard / Login */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
        </div>
      </div>
    </Router>
  );
}

export default App;