import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../supabaseClient';

// Admin component for reviewing and resolving citizen waste problem reports
const ReportsManagement = () => {
  const { t } = useTranslation();
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('All'); // All | Pending | In Progress | Resolved
  const [alertBanner, setAlertBanner] = useState(null);

  // Action modal and image zoom state
  const [selectedReport, setSelectedReport] = useState(null);
  const [newStatus, setNewStatus] = useState('In Progress');
  const [adminFeedback, setAdminFeedback] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [zoomedImage, setZoomedImage] = useState(null);

  // Fetch reports from Supabase with localStorage fallback
  const fetchReports = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('reports')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        console.warn('Fetch reports note:', error.message);
        // Fallback to cached local reports if database query fails
        try {
          const saved = localStorage.getItem('ecomate_reports');
          if (saved) setReports(JSON.parse(saved));
        } catch (_) {}
      } else if (data) {
        setReports(data);
        try {
          localStorage.setItem('ecomate_reports', JSON.stringify(data));
        } catch (_) {}
      }
    } catch (err) {
      console.warn('Reports fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  // Initial fetch and realtime subscription on reports table
  useEffect(() => {
    fetchReports();

    // Subscribe to realtime reports updates
    let channel = null;
    try {
      channel = supabase
        .channel('public:reports-admin')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'reports' }, () => {
          fetchReports();
        })
        .subscribe();
    } catch (_) {}

    return () => {
      if (channel) {
        try { supabase.removeChannel(channel); } catch (_) {}
      }
    };
  }, []);

  // Filter reports by status pill and text search query
  const filteredReports = useMemo(() => {
    return reports.filter(rep => {
      if (filterStatus !== 'All' && (rep.status || 'Pending').toLowerCase() !== filterStatus.toLowerCase()) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesTitle = rep.title?.toLowerCase().includes(q);
        const matchesType = rep.issue_type?.toLowerCase().includes(q);
        const matchesLoc = rep.location_address?.toLowerCase().includes(q);
        const matchesDesc = rep.description?.toLowerCase().includes(q);
        const matchesCitizen = rep.citizen_name?.toLowerCase().includes(q);
        if (!matchesTitle && !matchesType && !matchesLoc && !matchesDesc && !matchesCitizen) return false;
      }
      return true;
    });
  }, [reports, filterStatus, searchQuery]);

  // Summary counts for stat cards
  const stats = useMemo(() => {
    const total = reports.length;
    const pending = reports.filter(r => (r.status || 'Pending').toLowerCase() === 'pending').length;
    const inProgress = reports.filter(r => (r.status || '').toLowerCase() === 'in progress').length;
    const resolved = reports.filter(r => (r.status || '').toLowerCase() === 'resolved').length;
    return { total, pending, inProgress, resolved };
  }, [reports]);

  // Open action modal prefilled for selected report
  const openActionModal = (rep) => {
    setSelectedReport(rep);
    setNewStatus(rep.status === 'Resolved' ? 'Resolved' : 'In Progress');
    setAdminFeedback(
      rep.admin_message ||
      `Municipal team dispatched to ${rep.location_address || 'the reported area'}. Issue is currently being resolved.`
    );
  };

  // Submit investigation status update and notify citizen
  const handleStatusSubmit = async (e) => {
    e.preventDefault();
    if (!selectedReport) return;
    setIsSubmitting(true);

    try {
      const updateData = {
        status: newStatus,
        admin_message: adminFeedback.trim(),
        admin_action_date: new Date().toISOString()
      };

      // Update report record in Supabase
      const { error } = await supabase
        .from('reports')
        .update(updateData)
        .eq('id', selectedReport.id);

      if (error) console.warn('Report update note:', error.message);

      // Optimistic local state update
      setReports(prev => prev.map(r => r.id === selectedReport.id ? { ...r, ...updateData } : r));

      // Push notification to citizen
      await supabase.from('notifications').insert([{
        title: `Waste Report Update: ${selectedReport.title}`,
        message: adminFeedback.trim() || `Your report regarding "${selectedReport.issue_type}" status is now ${newStatus}.`,
        type: newStatus === 'Resolved' ? 'system' : 'alert',
        is_read: false
      }]);

      setAlertBanner({
        type: 'success',
        text: `Report status updated to "${newStatus}"! Update notification sent to citizen.`
      });
      setSelectedReport(null);
      fetchReports();
    } catch (err) {
      console.error('Error submitting report action:', err);
      setAlertBanner({
        type: 'error',
        text: `Error updating report: ${err.message}`
      });
    } finally {
      setIsSubmitting(false);
      setTimeout(() => setAlertBanner(null), 4000);
    }
  };

  // Issue category badge styling helper
  const getIssueColor = (type) => {
    const val = (type || '').toLowerCase();
    if (val.includes('overflow')) return { bg: '#fee2e2', color: '#991b1b', icon: '🗑️' };
    if (val.includes('illegal')) return { bg: '#ffedd5', color: '#c2410c', icon: '🚫' };
    if (val.includes('hazardous')) return { bg: '#fef3c7', color: '#b45309', icon: '☣️' };
    if (val.includes('missed')) return { bg: '#e0e7ff', color: '#4338ca', icon: '🚛' };
    if (val.includes('drain')) return { bg: '#cffafe', color: '#0e7490', icon: '🌊' };
    return { bg: '#dcfce7', color: '#15803d', icon: '⚠️' };
  };

  // Status badge styling helper
  const getStatusBadge = (status) => {
    const s = (status || 'Pending').toLowerCase();
    if (s === 'resolved') return { bg: '#dcfce7', color: '#15803d', label: 'Resolved' };
    if (s === 'in progress') return { bg: '#dbeafe', color: '#1e40af', label: 'In Progress' };
    if (s === 'dismissed') return { bg: '#f1f5f9', color: '#64748b', label: 'Dismissed' };
    return { bg: '#fef3c7', color: '#92400e', label: 'Pending Review' };
  };

  return (
    // Root reports container with Poppins primary font and pairing font families
    <div
      className="ecomate-rep-wrap"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '1.35rem',
        fontFamily: "'Poppins', 'Inter', 'Plus Jakarta Sans', sans-serif",
        color: '#607fc7'
      }}
    >
      {/* Theme styles matching Admin Dashboard hero gradient, lime badges, green cards, and dark sync card */}
      <style>{`
        .ecomate-rep-wrap,
        .ecomate-rep-wrap button,
        .ecomate-rep-wrap input,
        .ecomate-rep-wrap select,
        .ecomate-rep-wrap textarea,
        .ecomate-rep-wrap span,
        .ecomate-rep-wrap p,
        .ecomate-rep-wrap label {
          font-family: 'Poppins', 'Inter', 'Plus Jakarta Sans', sans-serif;
        }
        .ecomate-rep-heading {
          font-family: 'Plus Jakarta Sans', 'Poppins', 'Inter', sans-serif;
        }
        .ecomate-rep-mono {
          font-family: 'JetBrains Mono', 'Poppins', 'Inter', monospace;
          font-variant-numeric: tabular-nums;
        }
        .ecomate-rep-hero {
          background: linear-gradient(125deg, #061309 0%, #0b2411 45%, #12481a 82%, #196b20 100%);
          border-radius: 22px;
          padding: 1.65rem 1.85rem;
          color: #ffffff;
          box-shadow: 0 12px 28px rgba(6, 19, 9, 0.14);
        }
        .ecomate-rep-dark-pill-btn {
          background: rgba(255, 255, 255, 0.08);
          color: #f8fafc;
          border: 1px solid rgba(255, 255, 255, 0.16);
          border-radius: 10px;
          padding: 0.54rem 0.95rem;
          font-weight: 600;
          font-size: 0.83rem;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          transition: all 0.18s ease;
        }
        .ecomate-rep-dark-pill-btn:hover {
          background: rgba(255, 255, 255, 0.15);
        }
        .ecomate-rep-card {
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 18px;
          box-shadow: 0 2px 8px rgba(15, 23, 42, 0.03);
        }
        .ecomate-rep-stat-card {
          background: #faef593c;
          border: 1px solid #e2e8f0;
          border-radius: 16px;
          padding: 1.2rem 1.3rem;
          box-shadow: 0 2px 8px rgba(15, 23, 42, 0.03);
          transition: all 0.18s ease;
        }
        .ecomate-rep-stat-card:hover {
          border-color: #bbf7d0;
          transform: translateY(-1px);
        }
        .ecomate-rep-green-btn {
          background: #0d8a2a;
          color: #ffffff;
          border: none;
          border-radius: 10px;
          padding: 0.5rem 0.92rem;
          font-weight: 700;
          font-size: 0.82rem;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          transition: all 0.18s ease;
        }
        .ecomate-rep-green-btn:hover {
          background: #097021;
          transform: translateY(-1px);
        }
        .ecomate-rep-outline-btn {
          background: #ffffff;
          color: #0f172a;
          border: 1px solid #cbd5e1;
          border-radius: 10px;
          padding: 0.46rem 0.85rem;
          font-weight: 600;
          font-size: 0.82rem;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          transition: all 0.18s ease;
        }
        .ecomate-rep-outline-btn:hover {
          background: #f0fdf4;
          border-color: #16a34a;
          color: #15803d;
        }
        .ecomate-rep-sync-box {
          background: #070b08;
          color: #ffffff;
          border-radius: 18px;
          padding: 1.15rem 1.35rem;
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 0.75rem;
        }
      `}</style>

      {/* Alert feedback banner */}
      {alertBanner && (
        <div style={{
          padding: '0.8rem 1.15rem',
          borderRadius: '12px',
          backgroundColor: alertBanner.type === 'success' ? '#f0fdf4' : '#fef2f2',
          color: alertBanner.type === 'success' ? '#15803d' : '#991b1b',
          border: `1px solid ${alertBanner.type === 'success' ? '#86efac' : '#fecaca'}`,
          fontWeight: 600,
          fontSize: '0.85rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <span>{alertBanner.text}</span>
          <button
            type="button"
            onClick={() => setAlertBanner(null)}
            style={{ background: 'none', border: 'none', cursor: 'pointer', fontWeight: 700, color: 'inherit', fontSize: '1rem' }}
          >
            ✕
          </button>
        </div>
      )}

      {/* Dark forest-green hero header matching Admin Dashboard */}
      <div className="ecomate-rep-hero">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              padding: '0.28rem 0.78rem',
              borderRadius: '999px',
              backgroundColor: 'rgba(255, 255, 255, 0.08)',
              border: '1px solid rgba(158, 240, 26, 0.35)',
              color: '#a3e635',
              fontSize: '0.76rem',
              fontWeight: 600,
              marginBottom: '0.65rem'
            }}>
              <span style={{ width: 7, height: 7, borderRadius: '50%', backgroundColor: '#9ef01a', display: 'inline-block' }} />
              <span>Gampaha Municipal Council • Field Incident Reports</span>
            </div>

            <h2 className="ecomate-rep-heading" style={{ margin: 0, fontSize: '1.7rem', fontWeight: 800, color: '#ffffff', letterSpacing: '-0.02em' }}>
              Citizen Waste Problem Reports
            </h2>
            <p style={{ margin: '5px 0 0', color: 'rgba(226, 232, 240, 0.82)', fontSize: '0.88rem' }}>
              Investigate overflowing bins, illegal dumping, hazardous waste, and dispatch sanitation crews to resolve citizen reports
            </p>
          </div>

          <button
            type="button"
            className="ecomate-rep-dark-pill-btn"
            onClick={fetchReports}
            disabled={loading}
          >
            <span style={{ display: 'inline-block', transform: loading ? 'rotate(360deg)' : 'none', transition: 'transform 0.5s ease' }}>🔄</span>
            <span>{loading ? 'Refreshing...' : 'Refresh Reports'}</span>
          </button>
        </div>
      </div>

      {/* KPI statistics cards row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
        <div className="ecomate-rep-stat-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontFamily: "'Inter', 'Poppins', sans-serif", fontSize: '0.82rem', color: '#475569', fontWeight: 600 }}>Total Reports</span>
            <span style={{ width: 28, height: 28, borderRadius: '8px', backgroundColor: '#dcfce7', color: '#0d8a2a', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.85rem' }}>⚠️</span>
          </div>
          <div className="ecomate-rep-mono" style={{ fontSize: '1.8rem', fontWeight: 800, color: '#0f172a', marginTop: '0.45rem' }}>{stats.total}</div>
        </div>

        <div className="ecomate-rep-stat-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontFamily: "'Inter', 'Poppins', sans-serif", fontSize: '0.82rem', color: '#b91c1c', fontWeight: 600 }}>Pending Review</span>
            <span style={{ width: 28, height: 28, borderRadius: '8px', backgroundColor: '#fee2e2', color: '#dc2626', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.85rem' }}>🕒</span>
          </div>
          <div className="ecomate-rep-mono" style={{ fontSize: '1.8rem', fontWeight: 800, color: '#b91c1c', marginTop: '0.45rem' }}>{stats.pending}</div>
        </div>

        <div className="ecomate-rep-stat-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontFamily: "'Inter', 'Poppins', sans-serif", fontSize: '0.82rem', color: '#1d4ed8', fontWeight: 600 }}>In Progress</span>
            <span style={{ width: 28, height: 28, borderRadius: '8px', backgroundColor: '#dbeafe', color: '#2563eb', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.85rem' }}>🔄</span>
          </div>
          <div className="ecomate-rep-mono" style={{ fontSize: '1.8rem', fontWeight: 800, color: '#1d4ed8', marginTop: '0.45rem' }}>{stats.inProgress}</div>
        </div>

        <div className="ecomate-rep-stat-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontFamily: "'Inter', 'Poppins', sans-serif", fontSize: '0.82rem', color: '#15803d', fontWeight: 600 }}>Resolved Issues</span>
            <span style={{ width: 28, height: 28, borderRadius: '8px', backgroundColor: '#dcfce7', color: '#15803d', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.85rem' }}>✓</span>
          </div>
          <div className="ecomate-rep-mono" style={{ fontSize: '1.8rem', fontWeight: 800, color: '#15803d', marginTop: '0.45rem' }}>{stats.resolved}</div>
        </div>
      </div>

      {/* Filter pills and search bar card */}
      <div className="ecomate-rep-card" style={{ padding: '1rem 1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
          {['All', 'Pending', 'In Progress', 'Resolved'].map(st => {
            const isActive = filterStatus === st;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setFilterStatus(st)}
                style={{
                  padding: '0.44rem 0.95rem',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  borderRadius: '999px',
                  cursor: 'pointer',
                  border: isActive ? '1px solid #0d8a2a' : '1px solid #cbd5e1',
                  backgroundColor: isActive ? '#0d8a2a' : '#ffffff',
                  color: isActive ? '#ffffff' : '#334155',
                  transition: 'all 0.16s ease'
                }}
              >
                {st === 'All' ? 'All Reports' : st}
                {st === 'Pending' && stats.pending > 0 && (
                  <span
                    className="ecomate-rep-mono"
                    style={{
                      marginLeft: '6px',
                      background: isActive ? '#9ef01a' : '#ef4444',
                      color: isActive ? '#07190a' : '#ffffff',
                      padding: '1px 6px',
                      borderRadius: '10px',
                      fontSize: '0.72rem',
                      fontWeight: 700
                    }}
                  >
                    {stats.pending}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div style={{ position: 'relative', minWidth: '260px' }}>
          <input
            type="text"
            placeholder="Search issue, location, citizen..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              width: '100%',
              boxSizing: 'border-box',
              height: '38px',
              paddingLeft: '2.1rem',
              paddingRight: '0.85rem',
              borderRadius: '10px',
              border: '1px solid #cbd5e1',
              backgroundColor: '#ffffff',
              color: '#3b71ee',
              fontSize: '0.83rem',
              outline: 'none'
            }}
          />
          <span style={{ position: 'absolute', left: '11px', top: '50%', transform: 'translateY(-50%)', opacity: 0.55, fontSize: '0.85rem' }}>🔍</span>
        </div>
      </div>

      {/* Reports list card */}
      <div className="ecomate-rep-card" style={{ padding: '1.35rem' }}>
        {loading ? (
          <div style={{ textAlign: 'center', padding: '3rem', color: '#64748b' }}>
            <div style={{ fontSize: '1.8rem', marginBottom: '8px' }}>⏳</div>
            Loading citizen waste reports...
          </div>
        ) : filteredReports.length === 0 ? (
          <div style={{
            textAlign: 'center',
            padding: '3.25rem 1.25rem',
            borderRadius: '16px',
            border: '1px dashed #cbd5e1',
            backgroundColor: '#f8fafc',
            color: '#64748b'
          }}>
            <div style={{
              width: 48,
              height: 48,
              margin: '0 auto 0.8rem',
              borderRadius: '14px',
              backgroundColor: '#dcfce7',
              color: '#df5833',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.4rem'
            }}>
              ✅
            </div>
            <h3 className="ecomate-rep-heading" style={{ margin: '0 0 6px', color: '#0f172a', fontSize: '1.05rem', fontWeight: 700 }}>
              No Waste Problem Reports
            </h3>
            <p style={{ margin: 0, fontSize: '0.85rem' }}>
              {searchQuery || filterStatus !== 'All'
                ? 'Try adjusting your search or status filter'
                : 'Reports filed by citizens via the mobile app will be displayed here'}
            </p>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: '1rem' }}>
            {filteredReports.map(rep => {
              const badge = getStatusBadge(rep.status);
              const issueBadge = getIssueColor(rep.issue_type);

              return (
                <div
                  key={rep.id}
                  style={{
                    backgroundColor: '#ffffff',
                    borderRadius: '14px',
                    padding: '1.25rem',
                    border: '1px solid #e2e8f0',
                    boxShadow: '0 2px 8px rgba(15, 23, 42, 0.03)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.85rem'
                  }}
                >
                  {/* Report title, category tag, status badge, and investigate action */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span style={{
                          padding: '0.24rem 0.65rem',
                          borderRadius: '8px',
                          backgroundColor: issueBadge.bg,
                          color: issueBadge.color,
                          fontWeight: 700,
                          fontSize: '0.78rem',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px'
                        }}>
                          {issueBadge.icon} {rep.issue_type || 'Waste Issue'}
                        </span>
                        <h4 className="ecomate-rep-heading" style={{ margin: 0, fontSize: '1.1rem', color: '#0f172a', fontWeight: 700 }}>
                          {rep.title}
                        </h4>
                      </div>
                      <div style={{ fontSize: '0.83rem', color: '#475569', marginTop: '5px' }}>
                        📍 Location: <strong>{rep.location_address}</strong> • Reported by: <strong>{rep.citizen_name || 'Citizen'}</strong>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{
                        padding: '0.28rem 0.75rem',
                        borderRadius: '999px',
                        backgroundColor: badge.bg,
                        color: badge.color,
                        fontSize: '0.76rem',
                        fontWeight: 700
                      }}>
                        {badge.label}
                      </span>

                      <button
                        type="button"
                        className="ecomate-rep-green-btn"
                        onClick={() => openActionModal(rep)}
                      >
                        <span>⚡</span>
                        <span>Investigate / Update</span>
                      </button>
                    </div>
                  </div>

                  {/* Attachment thumbnail and description */}
                  <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'flex-start' }}>
                    {/* Clickable photo preview */}
                    {rep.image_url && (
                      <div
                        onClick={() => setZoomedImage(rep.image_url)}
                        style={{
                          position: 'relative',
                          width: '120px',
                          height: '90px',
                          borderRadius: '10px',
                          overflow: 'hidden',
                          cursor: 'pointer',
                          border: '1px solid #cbd5e1',
                          backgroundColor: '#f1f5f9',
                          flexShrink: 0
                        }}
                      >
                        <img
                          src={rep.image_url}
                          alt="Report attachment"
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          onError={(e) => { e.target.style.display = 'none'; }}
                        />
                        <div style={{
                          position: 'absolute',
                          bottom: '4px',
                          right: '4px',
                          background: 'rgba(7, 25, 10, 0.72)',
                          color: '#ffffff',
                          borderRadius: '4px',
                          padding: '1px 5px',
                          fontSize: '0.7rem',
                          fontWeight: 700
                        }}>
                          🔍 Zoom
                        </div>
                      </div>
                    )}

                    {/* Issue summary text and citizen contact */}
                    <div style={{ flex: 1, minWidth: '220px' }}>
                      <p style={{ margin: 0, fontSize: '0.88rem', color: '#334155', lineHeight: 1.45 }}>
                        {rep.description}
                      </p>
                      {rep.contact_number && (
                        <div className="ecomate-rep-mono" style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '6px' }}>
                          📞 Citizen Contact: <strong style={{ color: '#0d8a2a' }}>{rep.contact_number}</strong>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Council response note if recorded */}
                  {rep.admin_message && (
                    <div style={{
                      backgroundColor: rep.status === 'Resolved' ? '#f0fdf4' : '#eff6ff',
                      borderLeft: `3px solid ${rep.status === 'Resolved' ? '#0d8a2a' : '#2563eb'}`,
                      padding: '0.7rem 0.9rem',
                      borderRadius: '8px',
                      fontSize: '0.84rem',
                      color: '#1e293b'
                    }}>
                      <strong>Council Action ({rep.status}):</strong> {rep.admin_message}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Dark Supabase live sync footer card matching dashboard bottom card */}
      <div className="ecomate-rep-sync-box">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <span style={{
            width: 24,
            height: 24,
            borderRadius: '7px',
            backgroundColor: '#22c55e',
            color: '#07190a',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontWeight: 800,
            fontSize: '0.85rem'
          }}>
            ✓
          </span>
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: '#ffffff' }}>
              Supabase Database Synced
            </div>
            <div style={{ fontSize: '0.78rem', color: 'rgba(203, 213, 225, 0.8)' }}>
              Citizen incident reports and crew dispatch updates synchronize live with Supabase.
            </div>
          </div>
        </div>
        <div className="ecomate-rep-mono" style={{ fontSize: '0.78rem', color: '#a3e635' }}>
          Total: {stats.total} • Resolved: {stats.resolved}
        </div>
      </div>

      {/* Investigation status and feedback modal */}
      {selectedReport && (
        <div style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: 'rgba(7, 25, 10, 0.52)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          padding: '1rem'
        }}>
          <div className="ecomate-rep-card" style={{
            maxWidth: '560px',
            width: '100%',
            backgroundColor: '#ffffff',
            borderRadius: '18px',
            padding: '1.75rem',
            maxHeight: '90vh',
            overflowY: 'auto'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <h3 className="ecomate-rep-heading" style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, color: '#0f172a' }}>
                Update Waste Problem Report
              </h3>
              <button
                type="button"
                onClick={() => setSelectedReport(null)}
                style={{ background: 'none', border: 'none', fontSize: '1.2rem', cursor: 'pointer', color: '#64748b' }}
              >
                ✕
              </button>
            </div>

            <div style={{ backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', padding: '1rem', borderRadius: '12px', marginBottom: '1.25rem', fontSize: '0.88rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px', flexWrap: 'wrap' }}>
                <strong style={{ fontSize: '1rem', color: '#0f172a' }}>{selectedReport.title}</strong>
                <span style={{ fontSize: '0.78rem', padding: '2px 8px', borderRadius: '12px', background: '#dcfce7', color: '#15803d', fontWeight: 600 }}>
                  {selectedReport.issue_type}
                </span>
              </div>
              <div style={{ color: '#475569' }}>
                📍 {selectedReport.location_address} • Citizen: {selectedReport.citizen_name} ({selectedReport.contact_number || 'N/A'})
              </div>
              {selectedReport.description && (
                <div style={{ marginTop: '8px', paddingTop: '8px', borderTop: '1px solid #e2e8f0', color: '#334155' }}>
                  "{selectedReport.description}"
                </div>
              )}
            </div>

            <form onSubmit={handleStatusSubmit}>
              {/* Investigation status buttons */}
              <div style={{ marginBottom: '1.25rem' }}>
                <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 700, marginBottom: '6px', color: '#0f172a' }}>
                  Update Investigation Status:
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.5rem' }}>
                  {['In Progress', 'Resolved', 'Dismissed'].map(st => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => {
                        setNewStatus(st);
                        if (st === 'Resolved') {
                          setAdminFeedback('Municipal crew dispatched and cleared the waste. Area has been inspected and sanitized.');
                        } else if (st === 'In Progress') {
                          setAdminFeedback('Report acknowledged. Inspection officer assigned to evaluate and schedule cleanup team.');
                        } else {
                          setAdminFeedback('Report investigated: Area already cleared during scheduled morning route.');
                        }
                      }}
                      style={{
                        padding: '0.65rem 0.5rem',
                        borderRadius: '10px',
                        border: newStatus === st
                          ? (st === 'Resolved' ? '2px solid #0d8a2a' : st === 'In Progress' ? '2px solid #2563eb' : '2px solid #64748b')
                          : '1px solid #cbd5e1',
                        backgroundColor: newStatus === st
                          ? (st === 'Resolved' ? '#f0fdf4' : st === 'In Progress' ? '#eff6ff' : '#f1f5f9')
                          : '#ffffff',
                        color: newStatus === st
                          ? (st === 'Resolved' ? '#15803d' : st === 'In Progress' ? '#1e40af' : '#334155')
                          : '#475569',
                        fontWeight: 700,
                        cursor: 'pointer',
                        fontSize: '0.84rem'
                      }}
                    >
                      {st === 'Resolved' ? '✅ Resolved' : st === 'In Progress' ? '🔄 In Progress' : '⚪ Dismiss'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Action feedback message for citizen */}
              <div style={{ marginBottom: '1.5rem' }}>
                <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 700, marginBottom: '6px', color: '#0f172a' }}>
                  Council Action Message (sent directly to citizen):
                </label>
                <textarea
                  rows={4}
                  value={adminFeedback}
                  onChange={(e) => setAdminFeedback(e.target.value)}
                  placeholder="Detail municipal sanitation actions taken or next steps..."
                  required
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    padding: '0.75rem 0.9rem',
                    borderRadius: '12px',
                    border: '1px solid #cbd5e1',
                    resize: 'vertical',
                    fontSize: '0.88rem',
                    color: '#54f251',
                    outline: 'none'
                  }}
                />
              </div>

              {/* Modal cancel and submit actions */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                <button
                  type="button"
                  className="ecomate-rep-outline-btn"
                  onClick={() => setSelectedReport(null)}
                  disabled={isSubmitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="ecomate-rep-green-btn"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? 'Updating...' : 'Save & Notify Citizen'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Fullscreen attachment image preview modal */}
      {zoomedImage && (
        <div
          onClick={() => setZoomedImage(null)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(7, 25, 10, 0.85)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 2000,
            padding: '2rem'
          }}
        >
          <img
            src={zoomedImage}
            alt="Zoomed report attachment"
            style={{ maxWidth: '90vw', maxHeight: '85vh', borderRadius: '12px', boxShadow: '0 8px 32px rgba(0,0,0,0.4)' }}
          />
        </div>
      )}
    </div>
  );
};

export default ReportsManagement;