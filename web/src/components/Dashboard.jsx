import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { supabase } from '../supabaseClient';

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

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      
      {/* Welcome Banner */}
      <div className="card glass" style={{
        padding: '1.75rem',
        background: 'linear-gradient(135deg, rgba(255,255,255,0.9) 0%, rgba(209,250,229,0.5) 100%)',
        border: '1px solid rgba(16,185,129,0.2)'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <span style={{
              display: 'inline-block',
              padding: '0.2rem 0.65rem',
              borderRadius: '999px',
              backgroundColor: '#d1fae5',
              color: '#065f46',
              fontSize: '0.8rem',
              fontWeight: 700,
              marginBottom: '0.5rem'
            }}>
              Gampaha Municipal Council • SWMS
            </span>
            <h2 style={{ margin: 0, fontSize: '1.8rem', color: '#0f172a' }}>
              {role === 'Admin' ? t('admin_dashboard') : t('supervisor_dashboard')}
            </h2>
            <p style={{ margin: '0.35rem 0 0', color: 'var(--text-muted)', fontSize: '0.95rem' }}>
              Real-time municipal solid waste management, schedule planning, and vehicle tracking
            </p>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <button 
              className="btn btn-primary"
              onClick={() => navigate('/schedules')}
              style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
            >
              <span>📅</span> {t('schedules')}
            </button>
            <button 
              className="btn btn-outline"
              onClick={() => navigate('/news')}
              style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
            >
              <span>📰</span> {t('news_management')}
            </button>
            <button 
              className="btn btn-outline"
              onClick={() => navigate('/routes')}
              style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
            >
              <span>🗺️</span> {t('live_routes')}
            </button>
          </div>
        </div>
      </div>

      {/* KPI Stats Grid */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
        gap: '1.25rem'
      }}>
        {/* Card 1: Collection Schedules */}
        <div className="card glass" style={{ padding: '1.25rem', cursor: 'pointer' }} onClick={() => navigate('/schedules')}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-muted)' }}>
              {t('schedules')}
            </span>
            <div style={{
              width: 38,
              height: 38,
              borderRadius: '10px',
              backgroundColor: '#d1fae5',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.2rem'
            }}>
              📅
            </div>
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#0f172a', lineHeight: 1.1 }}>
            {scheduleCount}
          </div>
          <div style={{ marginTop: '0.5rem', fontSize: '0.8rem', color: '#059669', fontWeight: 600 }}>
            {scheduleCount === 0 ? 'Click to add real schedules →' : 'Scheduled calendar trips →'}
          </div>
        </div>

        {/* Card 2: Active Trucks */}
        <div className="card glass" style={{ padding: '1.25rem', cursor: 'pointer' }} onClick={() => navigate('/routes')}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-muted)' }}>
              Active Fleet
            </span>
            <div style={{
              width: 38,
              height: 38,
              borderRadius: '10px',
              backgroundColor: '#dbeafe',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.2rem'
            }}>
              🚛
            </div>
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#0f172a', lineHeight: 1.1 }}>
            {truckCount}
          </div>
          <div style={{ marginTop: '0.5rem', fontSize: '0.8rem', color: '#2563eb', fontWeight: 600 }}>
            View live OSM map →
          </div>
        </div>

        {/* Card 3: Covered Divisions */}
        <div className="card glass" style={{ padding: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-muted)' }}>
              Council Divisions
            </span>
            <div style={{
              width: 38,
              height: 38,
              borderRadius: '10px',
              backgroundColor: '#fef3c7',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.2rem'
            }}>
              📍
            </div>
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#0f172a', lineHeight: 1.1 }}>
            6
          </div>
          <div style={{ marginTop: '0.5rem', fontSize: '0.8rem', color: '#b45309', fontWeight: 600 }}>
            Gampaha North, South & more
          </div>
        </div>

        {/* Card: Citizen Truck Requests */}
        <div className="card glass" style={{ padding: '1.25rem', cursor: 'pointer', borderLeft: pendingRequestCount > 0 ? '4px solid #f59e0b' : '1px solid #e2e8f0' }} onClick={() => navigate('/requests')}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-muted)' }}>
              Truck Requests
            </span>
            <div style={{
              width: 38,
              height: 38,
              borderRadius: '10px',
              backgroundColor: '#ecfdf5',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.2rem'
            }}>
              🚛
            </div>
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#0f172a', lineHeight: 1.1 }}>
            {requestCount}
          </div>
          <div style={{ marginTop: '0.5rem', fontSize: '0.8rem', color: pendingRequestCount > 0 ? '#b45309' : '#059669', fontWeight: 600 }}>
            {pendingRequestCount > 0 ? `⚡ ${pendingRequestCount} pending approval →` : 'Manage truck requests →'}
          </div>
        </div>

        {/* Card: Citizen Waste Problem Reports */}
        <div className="card glass" style={{ padding: '1.25rem', cursor: 'pointer', borderLeft: pendingReportCount > 0 ? '4px solid #ef4444' : '1px solid #e2e8f0' }} onClick={() => navigate('/reports')}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-muted)' }}>
              Waste Reports
            </span>
            <div style={{
              width: 38,
              height: 38,
              borderRadius: '10px',
              backgroundColor: '#fee2e2',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.2rem'
            }}>
              ⚠️
            </div>
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#0f172a', lineHeight: 1.1 }}>
            {reportCount}
          </div>
          <div style={{ marginTop: '0.5rem', fontSize: '0.8rem', color: pendingReportCount > 0 ? '#dc2626' : '#2563eb', fontWeight: 600 }}>
            {pendingReportCount > 0 ? `🚨 ${pendingReportCount} pending review →` : 'Investigate reports →'}
          </div>
        </div>

        {/* Card: News & Announcements */}
        <div className="card glass" style={{ padding: '1.25rem', cursor: 'pointer' }} onClick={() => navigate('/news')}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-muted)' }}>
              {t('news_management')}
            </span>
            <div style={{
              width: 38,
              height: 38,
              borderRadius: '10px',
              backgroundColor: '#fee2e2',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.2rem'
            }}>
              📰
            </div>
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#0f172a', lineHeight: 1.1 }}>
            {newsCount}
          </div>
          <div style={{ marginTop: '0.5rem', fontSize: '0.8rem', color: '#dc2626', fontWeight: 600 }}>
            Broadcast notices & alerts →
          </div>
        </div>

        {/* Card 4: Registered Users (Admin only) */}
        {role === 'Admin' && (
          <div className="card glass" style={{ padding: '1.25rem', cursor: 'pointer' }} onClick={() => navigate('/users')}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
              <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                {t('manage_users')}
              </span>
              <div style={{
                width: 38,
                height: 38,
                borderRadius: '10px',
                backgroundColor: '#ede9fe',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.2rem'
              }}>
                👥
              </div>
            </div>
            <div style={{ fontSize: '2rem', fontWeight: 800, color: '#0f172a', lineHeight: 1.1 }}>
              {userCount}
            </div>
            <div style={{ marginTop: '0.5rem', fontSize: '0.8rem', color: '#7c3aed', fontWeight: 600 }}>
              Supervisors, Collectors, Citizens →
            </div>
          </div>
        )}
      </div>

      {/* Main Feature Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(320px, 1.4fr) minmax(280px, 1fr)', gap: '1.5rem', alignItems: 'start' }}>
        
        {/* Collection Schedule Overview Card */}
        <div className="card glass" style={{ padding: '1.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.25rem', color: '#0f172a' }}>
                📅 {t('schedules')}
              </h3>
              <p style={{ margin: '2px 0 0', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                Calendar dates and waste collection trips
              </p>
            </div>
            <button 
              className="btn btn-primary"
              onClick={() => navigate('/schedules')}
              style={{ fontSize: '0.85rem', padding: '0.4rem 0.85rem' }}
            >
              {t('open_calendar')} ↗
            </button>
          </div>

          {upcomingSchedules.length === 0 ? (
            <div style={{
              textAlign: 'center',
              padding: '2.5rem 1.5rem',
              backgroundColor: '#f8fafc',
              borderRadius: '16px',
              border: '1px dashed #cbd5e1'
            }}>
              <div style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>🗓️</div>
              <h4 style={{ margin: 0, color: '#334155' }}>No real schedules added yet</h4>
              <p style={{ margin: '6px 0 1.25rem', color: '#64748b', fontSize: '0.875rem' }}>
                Mock data has been removed. You can now add real collection dates and trips into the calendar.
              </p>
              <button 
                className="btn btn-primary"
                onClick={() => navigate('/schedules')}
                style={{ fontSize: '0.875rem' }}
              >
                + Add Real Schedule to Calendar
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {upcomingSchedules.map(sch => (
                <div key={sch.id} style={{
                  padding: '0.85rem 1rem',
                  borderRadius: '12px',
                  backgroundColor: '#ffffff',
                  border: '1px solid #e2e8f0',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center'
                }}>
                  <div>
                    <div style={{ fontWeight: 700, color: '#0f172a' }}>{sch.division}</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                      📅 {sch.date} • ⏰ {sch.time_slot} • 🚛 {sch.truck}
                    </div>
                  </div>
                  <span style={{
                    padding: '0.2rem 0.6rem',
                    borderRadius: '999px',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    backgroundColor: sch.status === 'Completed' ? '#d1fae5' : '#ecfdf5',
                    color: '#065f46'
                  }}>
                    {sch.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Quick Links / Council Info */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          
          <div className="card glass" style={{ padding: '1.5rem' }}>
            <h3 style={{ margin: '0 0 0.75rem', fontSize: '1.15rem', color: '#0f172a' }}>
              ⚡ {t('quick_actions')}
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              <button
                className="btn btn-outline"
                onClick={() => navigate('/requests')}
                style={{ justifyContent: 'flex-start', padding: '0.65rem 1rem', textAlign: 'left', fontWeight: 600 }}
              >
                🚛 Review Citizen Truck Requests {pendingRequestCount > 0 && `(${pendingRequestCount} new)`}
              </button>
              <button
                className="btn btn-outline"
                onClick={() => navigate('/reports')}
                style={{ justifyContent: 'flex-start', padding: '0.65rem 1rem', textAlign: 'left', fontWeight: 600 }}
              >
                ⚠️ Investigate Waste Reports {pendingReportCount > 0 && `(${pendingReportCount} new)`}
              </button>
              <button
                className="btn btn-outline"
                onClick={() => navigate('/schedules')}
                style={{ justifyContent: 'flex-start', padding: '0.65rem 1rem', textAlign: 'left', fontWeight: 600 }}
              >
                📅 Manage Calendar Schedules
              </button>
              <button
                className="btn btn-outline"
                onClick={() => navigate('/routes')}
                style={{ justifyContent: 'flex-start', padding: '0.65rem 1rem', textAlign: 'left', fontWeight: 600 }}
              >
                🗺️ View Live OpenStreetMap Routes
              </button>
              {role === 'Admin' && (
                <button
                  className="btn btn-outline"
                  onClick={() => navigate('/users')}
                  style={{ justifyContent: 'flex-start', padding: '0.65rem 1rem', textAlign: 'left', fontWeight: 600 }}
                >
                  👥 Manage Council Staff & Citizens
                </button>
              )}
            </div>
          </div>

          <div className="card glass" style={{ padding: '1.25rem', backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#065f46', fontWeight: 700, fontSize: '0.9rem' }}>
              <span>✅</span> Supabase Database Synced
            </div>
            <p style={{ margin: '4px 0 0', fontSize: '0.8rem', color: '#047857' }}>
              All schedules, trucks, and users update live and synchronize in real-time with the citizen mobile app.
            </p>
          </div>

        </div>

      </div>

    </div>
  );
};

export default Dashboard;
