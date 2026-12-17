import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { supabase } from '../supabaseClient';
import cleanupIllustration from '../assets/Dimage.png';

// Community cleanup illustration imported from src/assets
const CLEANUP_ILLUSTRATION_SRC = cleanupIllustration;

// Main dashboard component for Admin and Supervisor views
const Dashboard = ({ role }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [scheduleCount, setScheduleCount] = useState(0);
  const [upcomingSchedules, setUpcomingSchedules] = useState([]);
  const [truckCount, setTruckCount] = useState(2);
  const [userCount, setUserCount] = useState(3);
  const [newsCount, setNewsCount] = useState(0);
  const [requestCount, setRequestCount] = useState(0);
  const [pendingRequestCount, setPendingRequestCount] = useState(0);
  const [reportCount, setReportCount] = useState(0);
  const [pendingReportCount, setPendingReportCount] = useState(0);
  const [loading, setLoading] = useState(true);

  // Load dashboard metrics and lists from Supabase with localStorage fallback
  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        // Fetch real schedules from Supabase
        const { data: schedData } = await supabase
          .from('schedules')
          .select('*');

        if (schedData && schedData.length > 0) {
          // Filter out any leftover mock schedules
          const realSchedules = schedData.filter(s => !s.id?.startsWith('sch-10'));
          setScheduleCount(realSchedules.length);
          setUpcomingSchedules(realSchedules.slice(0, 4));
        } else {
          // Check localStorage as fallback
          try {
            const saved = localStorage.getItem('ecomate_schedules');
            if (saved) {
              const parsed = JSON.parse(saved).filter(s => !s.id?.startsWith('sch-10'));
              setScheduleCount(parsed.length);
              setUpcomingSchedules(parsed.slice(0, 4));
            }
          } catch (_) {}
        }

        // Fetch citizen truck requests
        const { data: reqData } = await supabase.from('requests').select('*');
        if (reqData) {
          setRequestCount(reqData.length);
          setPendingRequestCount(reqData.filter(r => (r.status || 'Pending').toLowerCase() === 'pending').length);
        } else {
          try {
            const savedReq = localStorage.getItem('ecomate_requests');
            if (savedReq) {
              const parsed = JSON.parse(savedReq);
              setRequestCount(parsed.length);
              setPendingRequestCount(parsed.filter(r => (r.status || 'Pending').toLowerCase() === 'pending').length);
            }
          } catch (_) {}
        }

        // Fetch citizen waste reports
        const { data: repData } = await supabase.from('reports').select('*');
        if (repData) {
          setReportCount(repData.length);
          setPendingReportCount(repData.filter(r => (r.status || 'Pending').toLowerCase() === 'pending').length);
        } else {
          try {
            const savedRep = localStorage.getItem('ecomate_reports');
            if (savedRep) {
              const parsed = JSON.parse(savedRep);
              setReportCount(parsed.length);
              setPendingReportCount(parsed.filter(r => (r.status || 'Pending').toLowerCase() === 'pending').length);
            }
          } catch (_) {}
        }

        // Fetch news count
        const { data: newsData } = await supabase.from('news').select('id');
        if (newsData && newsData.length > 0) {
          setNewsCount(newsData.length);
        } else {
          try {
            const savedNews = localStorage.getItem('ecomate_news');
            if (savedNews) setNewsCount(JSON.parse(savedNews).length);
          } catch (_) {}
        }

        // Fetch user count if Admin
        const { data: usersData } = await supabase.from('users').select('id');
        if (usersData && usersData.length > 0) {
          setUserCount(usersData.length);
        }
      } catch (err) {
        console.warn('Dashboard fetch note:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  // Clean inline SVG icons paired with Poppins typography
  const Icons = {
    calendar: (size = 18) => (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
        <line x1="16" y1="2" x2="16" y2="6" />
        <line x1="8" y1="2" x2="8" y2="6" />
        <line x1="3" y1="10" x2="21" y2="10" />
      </svg>
    ),
    megaphone: (size = 18) => (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 11l18-5v12L3 14v-3z" />
        <path d="M11.6 16.8a3 3 0 1 1-5.8-1.6" />
      </svg>
    ),
    map: (size = 18) => (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6" />
        <line x1="8" y1="2" x2="8" y2="18" />
        <line x1="16" y1="6" x2="16" y2="22" />
      </svg>
    ),
    truck: (size = 18) => (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="1" y="3" width="15" height="13" rx="2" />
        <polygon points="16 8 20 8 23 11 23 16 16 16 16 8" />
        <circle cx="5.5" cy="18.5" r="2.5" />
        <circle cx="18.5" cy="18.5" r="2.5" />
      </svg>
    ),
    pin: (size = 18) => (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
        <circle cx="12" cy="10" r="3" />
      </svg>
    ),
    clipboard: (size = 18) => (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
        <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
        <line x1="9" y1="12" x2="15" y2="12" />
        <line x1="9" y1="16" x2="13" y2="16" />
      </svg>
    ),
    alert: (size = 18) => (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
        <line x1="12" y1="9" x2="12" y2="13" />
        <line x1="12" y1="17" x2="12.01" y2="17" />
      </svg>
    ),
    users: (size = 18) => (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    ),
    bolt: (size = 18) => (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
      </svg>
    ),
    checkSquare: (size = 18) => (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
        <rect x="3" y="3" width="18" height="18" rx="4" fill="#84cc16" />
        <polyline points="8 12.5 11 15.5 16.5 9.5" fill="none" stroke="#09150c" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    )
  };

  return (
    // Root dashboard container with Poppins primary font and pairing font families
    <div
      className="ecomate-dashboard-wrap"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '1.35rem',
        fontFamily: "'Poppins', 'Inter', 'Plus Jakarta Sans', sans-serif"
      }}
    >
      {/* Font pairing definitions: Poppins (primary UI & body), Plus Jakarta Sans (headings), Inter (clean labels), JetBrains Mono (KPI numbers) */}
      <style>{`
        .ecomate-dashboard-wrap,
        .ecomate-dashboard-wrap button,
        .ecomate-dashboard-wrap input,
        .ecomate-dashboard-wrap span,
        .ecomate-dashboard-wrap p {
          font-family: 'Poppins', 'Inter', 'Plus Jakarta Sans', sans-serif;
        }
        .ecomate-heading-font {
          font-family: 'Plus Jakarta Sans', 'Poppins', 'Inter', sans-serif;
        }
        .ecomate-kpi-num {
          font-family: 'JetBrains Mono', 'Poppins', 'Inter', monospace;
          font-variant-numeric: tabular-nums;
          letter-spacing: -0.03em;
        }
        .ecomate-stat-card {
          background: #ffffff;
          border: 1px solid #e5e7eb;
          border-radius: 16px;
          transition: all 0.2s ease;
          box-shadow: 0 1px 3px rgba(200, 26, 26, 0.02);
        }
        .ecomate-stat-card:hover {
          transform: translateY(-2px);
          box-shadow: 0 10px 22px -6px rgba(15, 23, 42, 0.08);
          border-color: #cbd5e1;
        }
        .ecomate-hero-btn-primary {
          background: #ed9b21;
          color: #0b190e;
          border: none;
          border-radius: 10px;
          padding: 0.65rem 1.1rem;
          font-weight: 700;
          font-size: 0.875rem;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 8px;
          transition: all 0.2s ease;
        }
        .ecomate-hero-btn-primary:hover {
          background: #a3e635;
          transform: translateY(-1px);
        }
        .ecomate-hero-btn-dark {
          background: rgba(10, 22, 12, 0.55);
          color: #ffffff;
          border: 1px solid rgba(255, 255, 255, 0.18);
          border-radius: 10px;
          padding: 0.65rem 1.1rem;
          font-weight: 600;
          font-size: 0.875rem;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 8px;
          transition: all 0.2s ease;
        }
        .ecomate-hero-btn-dark:hover {
          background: rgba(10, 22, 12, 0.85);
          border-color: rgba(255, 255, 255, 0.35);
          transform: translateY(-1px);
        }
        .ecomate-quick-row {
          width: 100%;
          background: #ffffff;
          border: 1px solid #e5e7eb;
          border-radius: 12px;
          padding: 0.85rem 1rem;
          display: flex;
          align-items: center;
          justify-content: space-between;
          color: #111827;
          font-weight: 600;
          font-size: 0.875rem;
          cursor: pointer;
          transition: all 0.18s ease;
        }
        .ecomate-quick-row:hover {
          background: #f8fafc;
          border-color: #16a34a;
          transform: translateX(3px);
        }
        @media (max-width: 1024px) {
          .ecomate-top-grid { grid-template-columns: repeat(2, 1fr) !important; }
          .ecomate-mid-grid { grid-template-columns: 1fr !important; }
          .ecomate-bottom-grid { grid-template-columns: 1fr !important; }
        }
        @media (max-width: 600px) {
          .ecomate-top-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>

      {/* Dark green gradient welcome banner */}
      <div style={{
        padding: '2rem 2.25rem',
        borderRadius: '18px',
        background: 'linear-gradient(100deg, #0b130d 0%, #0d2b12 45%, #007f0e 100%)',
        color: '#ffffff',
        boxShadow: '0 10px 25px -5px rgba(0, 80, 10, 0.22)'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1.5rem' }}>
          <div style={{ maxWidth: '560px' }}>
            {/* Council badge pill */}
            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '0.3rem 0.85rem',
              borderRadius: '999px',
              backgroundColor: 'rgba(255, 255, 255, 0.08)',
              border: '1px solid rgba(132, 204, 22, 0.35)',
              color: '#bef264',
              fontFamily: "'Inter', 'Poppins', sans-serif",
              fontSize: '0.78rem',
              fontWeight: 600,
              marginBottom: '0.85rem'
            }}>
              <span style={{
                width: '7px',
                height: '7px',
                borderRadius: '50%',
                backgroundColor: '#84cc16',
                display: 'inline-block'
              }} />
              Gampaha Municipal Council • SWMS
            </div>

            {/* Dashboard main title */}
            <h2 className="ecomate-heading-font" style={{ margin: 0, fontSize: '2rem', fontWeight: 800, color: '#ffffff', letterSpacing: '-0.02em' }}>
              {role === 'Admin' ? t('admin_dashboard') : t('supervisor_dashboard')}
            </h2>

            {/* Banner subtitle */}
            <p style={{ margin: '0.5rem 0 0', color: 'rgba(255, 255, 255, 0.78)', fontSize: '0.92rem', lineHeight: 1.55 }}>
              Real-time municipal solid waste management, schedule planning, and vehicle tracking
            </p>
          </div>

          {/* Primary hero action buttons */}
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="ecomate-hero-btn-primary"
              onClick={() => navigate('/schedules')}
            >
              {Icons.calendar(16)}
              <span>{t('schedules')}</span>
            </button>
            <button
              type="button"
              className="ecomate-hero-btn-dark"
              onClick={() => navigate('/news')}
            >
              {Icons.megaphone(16)}
              <span>{t('news_management')}</span>
            </button>
            <button
              type="button"
              className="ecomate-hero-btn-dark"
              onClick={() => navigate('/routes')}
            >
              {Icons.map(16)}
              <span>{t('live_routes')}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Top row: 4 vertical KPI summary cards */}
      <div className="ecomate-top-grid" style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(4, 1fr)',
        gap: '1.15rem'
      }}>
        {/* Card 1: Collection schedules */}
        <div className="ecomate-stat-card" style={{ padding: '1.35rem', cursor: 'pointer' }} onClick={() => navigate('/schedules')}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <span style={{ fontFamily: "'Inter', 'Poppins', sans-serif", fontSize: '0.88rem', fontWeight: 600, color: '#4b5563' }}>
              {t('schedules')}
            </span>
            <div style={{
              width: 36,
              height: 36,
              borderRadius: '10px',
              backgroundColor: '#dcfce7',
              color: '#15803d',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              {Icons.calendar(18)}
            </div>
          </div>
          <div className="ecomate-kpi-num" style={{ fontSize: '2.25rem', fontWeight: 800, color: '#0f172a', lineHeight: 1.1, marginBottom: '1rem' }}>
            {scheduleCount}
          </div>
          <div style={{ fontSize: '0.82rem', color: '#16a34a', fontWeight: 700 }}>
            {scheduleCount === 0 ? 'Add real schedules →' : 'Scheduled calendar trips →'}
          </div>
        </div>

        {/* Card 2: Active fleet */}
        <div className="ecomate-stat-card" style={{ padding: '1.35rem', cursor: 'pointer' }} onClick={() => navigate('/routes')}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <span style={{ fontFamily: "'Inter', 'Poppins', sans-serif", fontSize: '0.88rem', fontWeight: 600, color: '#4b5563' }}>
              Active Fleet
            </span>
            <div style={{
              width: 36,
              height: 36,
              borderRadius: '10px',
              backgroundColor: '#dcfce7',
              color: '#15803d',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              {Icons.truck(18)}
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '1rem' }}>
            <span className="ecomate-kpi-num" style={{ fontSize: '2.25rem', fontWeight: 800, color: '#0f172a', lineHeight: 1.1 }}>
              {truckCount}
            </span>
            <span style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: '0.2rem 0.65rem',
              borderRadius: '999px',
              backgroundColor: '#dcfce7',
              color: '#15803d',
              fontSize: '0.75rem',
              fontWeight: 700
            }}>
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#ee1f1f' }} />
              Live
            </span>
          </div>
          <div style={{ fontSize: '0.82rem', color: '#16a34a', fontWeight: 700 }}>
            View live OSM map →
          </div>
        </div>

        {/* Card 3: Council divisions */}
        <div className="ecomate-stat-card" style={{ padding: '1.35rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <span style={{ fontFamily: "'Inter', 'Poppins', sans-serif", fontSize: '0.88rem', fontWeight: 600, color: '#4b5563' }}>
              Council Divisions
            </span>
            <div style={{
              width: 36,
              height: 36,
              borderRadius: '10px',
              backgroundColor: '#dcfce7',
              color: '#15803d',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              {Icons.pin(18)}
            </div>
          </div>
          <div className="ecomate-kpi-num" style={{ fontSize: '2.25rem', fontWeight: 800, color: '#0f172a', lineHeight: 1.1, marginBottom: '1rem' }}>
            6
          </div>
          <div style={{ fontSize: '0.82rem', color: '#4b5563', fontWeight: 600 }}>
            Gampaha North, South & more
          </div>
        </div>

        {/* Card 4: Citizen truck requests */}
        <div
          className="ecomate-stat-card"
          style={{
            padding: '1.35rem',
            cursor: 'pointer',
            borderLeft: pendingRequestCount > 0 ? '4px solid #f59e0b' : '1px solid #e5e7eb'
          }}
          onClick={() => navigate('/requests')}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <span style={{ fontFamily: "'Inter', 'Poppins', sans-serif", fontSize: '0.88rem', fontWeight: 600, color: '#4b5563' }}>
              Truck Requests
            </span>
            <div style={{
              width: 36,
              height: 36,
              borderRadius: '10px',
              backgroundColor: '#dcfce7',
              color: '#15803d',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              {Icons.clipboard(18)}
            </div>
          </div>
          <div className="ecomate-kpi-num" style={{ fontSize: '2.25rem', fontWeight: 800, color: '#0f172a', lineHeight: 1.1, marginBottom: '1rem' }}>
            {requestCount}
          </div>
          <div style={{ fontSize: '0.82rem', color: pendingRequestCount > 0 ? '#b45309' : '#16a34a', fontWeight: 700 }}>
            {pendingRequestCount > 0 ? `⚡ ${pendingRequestCount} pending approval →` : 'Manage requests →'}
          </div>
        </div>
      </div>

      {/* Middle row: 3 horizontal compact KPI cards */}
      <div className="ecomate-mid-grid" style={{
        display: 'grid',
        gridTemplateColumns: role === 'Admin' ? 'repeat(3, 1fr)' : 'repeat(2, 1fr)',
        gap: '1.15rem'
      }}>
        {/* Waste reports card */}
        <div
          className="ecomate-stat-card"
          style={{
            padding: '1.15rem 1.35rem',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderLeft: pendingReportCount > 0 ? '4px solid #ef4444' : '1px solid #e5e7eb'
          }}
          onClick={() => navigate('/reports')}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem' }}>
            <div style={{
              width: 42,
              height: 42,
              borderRadius: '12px',
              backgroundColor: '#fef3c7',
              color: '#b45309',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}>
              {Icons.alert(20)}
            </div>
            <div>
              <div style={{ fontFamily: "'Inter', 'Poppins', sans-serif", fontSize: '0.88rem', fontWeight: 600, color: '#4b5563' }}>
                Waste Reports
              </div>
              <div style={{ fontSize: '0.82rem', color: pendingReportCount > 0 ? '#dc2626' : '#16a34a', fontWeight: 700, marginTop: '2px' }}>
                {pendingReportCount > 0 ? `${pendingReportCount} pending review →` : 'Investigate reports →'}
              </div>
            </div>
          </div>
          <div className="ecomate-kpi-num" style={{ fontSize: '1.85rem', fontWeight: 800, color: '#0f172a' }}>
            {reportCount}
          </div>
        </div>

        {/* News and notices card */}
        <div
          className="ecomate-stat-card"
          style={{
            padding: '1.15rem 1.35rem',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between'
          }}
          onClick={() => navigate('/news')}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem' }}>
            <div style={{
              width: 42,
              height: 42,
              borderRadius: '12px',
              backgroundColor: '#dcfce7',
              color: '#0c7658',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}>
              {Icons.megaphone(20)}
            </div>
            <div>
              <div style={{ fontFamily: "'Inter', 'Poppins', sans-serif", fontSize: '0.88rem', fontWeight: 600, color: '#4b5563' }}>
                {t('news_management')}
              </div>
              <div style={{ fontSize: '0.82rem', color: '#16a34a', fontWeight: 700, marginTop: '2px' }}>
                Broadcast alerts →
              </div>
            </div>
          </div>
          <div className="ecomate-kpi-num" style={{ fontSize: '1.85rem', fontWeight: 800, color: '#0f172a' }}>
            {newsCount}
          </div>
        </div>

        {/* Manage users card (Admin role only) */}
        {role === 'Admin' && (
          <div
            className="ecomate-stat-card"
            style={{
              padding: '1.15rem 1.35rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}
            onClick={() => navigate('/users')}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem' }}>
              <div style={{
                width: 42,
                height: 42,
                borderRadius: '12px',
                backgroundColor: '#dcfce7',
                color: '#15803d',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}>
                {Icons.users(20)}
              </div>
              <div>
                <div style={{ fontFamily: "'Inter', 'Poppins', sans-serif", fontSize: '0.88rem', fontWeight: 600, color: '#4b5563' }}>
                  {t('manage_users')}
                </div>
                <div style={{ fontSize: '0.82rem', color: '#16a34a', fontWeight: 700, marginTop: '2px' }}>
                  Staff & Citizens →
                </div>
              </div>
            </div>
            <div className="ecomate-kpi-num" style={{ fontSize: '1.85rem', fontWeight: 800, color: '#0f172a' }}>
              {userCount}
            </div>
          </div>
        )}
      </div>

      {/* Bottom section: Collection schedule overview + Quick actions & cleanup illustration */}
      <div className="ecomate-bottom-grid" style={{
        display: 'grid',
        gridTemplateColumns: 'minmax(320px, 1.45fr) minmax(280px, 1fr)',
        gap: '1.25rem',
        alignItems: 'start'
      }}>

        {/* Collection schedule overview card */}
        <div className="ecomate-stat-card" style={{ padding: '1.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', gap: '1rem', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
              <div style={{
                width: 40,
                height: 40,
                borderRadius: '12px',
                backgroundColor: '#dcfce7',
                color: '#15803d',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                {Icons.calendar(20)}
              </div>
              <div>
                <h3 className="ecomate-heading-font" style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: '#0f172a' }}>
                  {t('schedules')}
                </h3>
                <p style={{ margin: '2px 0 0', color: '#6b7280', fontSize: '0.84rem' }}>
                  Calendar dates and waste collection trips
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate('/schedules')}
              style={{
                backgroundColor: '#008a0e',
                color: '#ffffff',
                border: 'none',
                borderRadius: '10px',
                fontSize: '0.84rem',
                fontWeight: 700,
                padding: '0.55rem 1rem',
                cursor: 'pointer'
              }}
            >
              {t('open_calendar')} ↗
            </button>
          </div>

          {/* Empty state vs upcoming schedules list */}
          {loading ? (
            <div style={{ textAlign: 'center', padding: '2.5rem 1rem', color: '#6b7280', fontSize: '0.88rem' }}>
              Loading schedules...
            </div>
          ) : upcomingSchedules.length === 0 ? (
            <div style={{
              textAlign: 'center',
              padding: '3rem 1.5rem',
              backgroundColor: '#d2fdd3',
              borderRadius: '16px',
              border: '1px dashed #d1d5db'
            }}>
              <div style={{
                width: 52,
                height: 52,
                borderRadius: '50%',
                backgroundColor: '#5bd185',
                color: '#15803d',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '0.9rem'
              }}>
                {Icons.calendar(24)}
              </div>
              <h4 className="ecomate-heading-font" style={{ margin: 0, fontSize: '1rem', fontWeight: 700, color: '#111827' }}>
                No real schedules added yet
              </h4>
              <p style={{ margin: '6px auto 1.4rem', maxWidth: '380px', color: '#6b7280', fontSize: '0.85rem', lineHeight: 1.55 }}>
                Mock data has been removed. You can now add real collection dates and trips into the calendar.
              </p>
              <button
                type="button"
                onClick={() => navigate('/schedules')}
                style={{
                  backgroundColor: '#7c8a00',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '10px',
                  fontSize: '0.875rem',
                  fontWeight: 700,
                  padding: '0.65rem 1.25rem',
                  cursor: 'pointer'
                }}
              >
                + Add Real Schedule to Calendar
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {upcomingSchedules.map(sch => (
                <div key={sch.id} style={{
                  padding: '0.9rem 1rem',
                  borderRadius: '12px',
                  backgroundColor: '#cffad0',
                  border: '1px solid #23ad08',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '0.75rem',
                  flexWrap: 'wrap'
                }}>
                  <div>
                    <div style={{ fontWeight: 700, color: '#0f172a' }}>{sch.division}</div>
                    <div className="ecomate-kpi-num" style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '3px' }}>
                      {sch.date} • {sch.time_slot} • {sch.truck}
                    </div>
                  </div>
                  <span style={{
                    padding: '0.25rem 0.7rem',
                    borderRadius: '999px',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    backgroundColor:
                      sch.status === 'In Progress'
                        ? '#0c495a' // Blue for In Progress
                        : sch.status === 'Completed'
                        ? '#027e30' // Dark green for Completed
                        : sch.status === 'Cancelled'
                        ? '#dc2626' // Red for Cancelled
                        : '#96ac02', // Teal/green for Scheduled
                    color: '#ffffff'
                  }}>
                    {sch.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right column: Quick navigation shortcuts and right-bottom community cleanup illustration */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>

          {/* Quick navigation shortcuts */}
          <div className="ecomate-stat-card" style={{ padding: '1.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.1rem' }}>
              <div style={{
                width: 36,
                height: 36,
                borderRadius: '10px',
                backgroundColor: '#dcfce7',
                color: '#15803d',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                {Icons.bolt(18)}
              </div>
              <h3 className="ecomate-heading-font" style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#0f172a' }}>
                {t('quick_actions')}
              </h3>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              <button
                type="button"
                className="ecomate-quick-row"
                style={
                  pendingRequestCount > 0
                    ? {
                        backgroundColor: '#fffbeb',
                        borderColor: '#f59e0b',
                      }
                    : undefined
                }
                onClick={() => navigate('/requests')}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{ color: pendingRequestCount > 0 ? '#b45309' : '#111827', display: 'flex' }}>
                    {Icons.truck(17)}
                  </span>
                  <span>
                    Review Citizen Truck Requests {pendingRequestCount > 0 && `(${pendingRequestCount} new)`}
                  </span>
                </span>
                {pendingRequestCount > 0 && (
                  <span
                    style={{
                      backgroundColor: '#fef3c7',
                      color: '#b45309',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      padding: '0.2rem 0.55rem',
                      borderRadius: '999px',
                    }}
                  >
                    Pending
                  </span>
                )}
              </button>

              <button type="button" className="ecomate-quick-row" onClick={() => navigate('/reports')}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{ color: '#111827', display: 'flex' }}>{Icons.alert(17)}</span>
                  <span>Investigate Waste Reports {pendingReportCount > 0 && `(${pendingReportCount} new)`}</span>
                </span>
              </button>

              <button type="button" className="ecomate-quick-row" onClick={() => navigate('/routes')}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{ color: '#111827', display: 'flex' }}>{Icons.map(17)}</span>
                  <span>View Live Collection Routes</span>
                </span>
              </button>

              {role === 'Admin' && (
                <button type="button" className="ecomate-quick-row" onClick={() => navigate('/users')}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <span style={{ color: '#111827', display: 'flex' }}>{Icons.users(17)}</span>
                    <span>Manage System Users</span>
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* Community cleanup illustration card */}
          <div className="ecomate-stat-card" style={{ padding: '1.25rem', textAlign: 'center' }}>
            <img
              src={CLEANUP_ILLUSTRATION_SRC}
              alt="Community cleanup"
              style={{
                width: '100%',
                maxHeight: '190px',
                objectFit: 'contain',
                borderRadius: '12px',
                display: 'block',
                margin: '0 auto'
              }}
            />
          </div>

        </div>
      </div>
    </div>
  );
};

export default Dashboard;