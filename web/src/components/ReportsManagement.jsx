import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../supabaseClient';

const ReportsManagement = () => {
  const { t } = useTranslation();
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('All'); // All | Pending | In Progress | Resolved
  const [alertBanner, setAlertBanner] = useState(null);

  // Modal State
  const [selectedReport, setSelectedReport] = useState(null);
  const [newStatus, setNewStatus] = useState('In Progress');
  const [adminFeedback, setAdminFeedback] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [zoomedImage, setZoomedImage] = useState(null);

  // Fetch reports from Supabase
  const fetchReports = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('reports')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        console.warn('Fetch reports note:', error.message);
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

  // Filtered reports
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

  // Statistics
  const stats = useMemo(() => {
    const total = reports.length;
    const pending = reports.filter(r => (r.status || 'Pending').toLowerCase() === 'pending').length;
    const inProgress = reports.filter(r => (r.status || '').toLowerCase() === 'in progress').length;
    const resolved = reports.filter(r => (r.status || '').toLowerCase() === 'resolved').length;
    return { total, pending, inProgress, resolved };
  }, [reports]);

  // Open modal
  const openActionModal = (rep) => {
    setSelectedReport(rep);
    setNewStatus(rep.status === 'Resolved' ? 'Resolved' : 'In Progress');
    setAdminFeedback(rep.admin_message || `Municipal team dispatched to ${rep.location_address || 'the reported area'}. Issue is currently being resolved.`);
  };

  // Submit report update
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

      // Update in Supabase
      const { error } = await supabase
        .from('reports')
        .update(updateData)
        .eq('id', selectedReport.id);

      if (error) console.warn('Report update note:', error.message);

      // Local update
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

  const getIssueColor = (type) => {
    const t = (type || '').toLowerCase();
    if (t.includes('overflow')) return { bg: '#fee2e2', color: '#991b1b', icon: '🗑️' };
    if (t.includes('illegal')) return { bg: '#ffedd5', color: '#c2410c', icon: '🚫' };
    if (t.includes('hazardous')) return { bg: '#fef3c7', color: '#b45309', icon: '☣️' };
    if (t.includes('missed')) return { bg: '#e0e7ff', color: '#4338ca', icon: '🚛' };
    if (t.includes('drain')) return { bg: '#cffafe', color: '#0e7490', icon: '🌊' };
    return { bg: '#f1f5f9', color: '#334155', icon: '⚠️' };
  };

  const getStatusBadge = (status) => {
    const s = (status || 'Pending').toLowerCase();
    if (s === 'resolved') return { bg: '#d1fae5', color: '#065f46', label: 'Resolved' };
    if (s === 'in progress') return { bg: '#dbeafe', color: '#1e40af', label: 'In Progress' };
    if (s === 'dismissed') return { bg: '#f1f5f9', color: '#64748b', label: 'Dismissed' };
    return { bg: '#fef3c7', color: '#92400e', label: 'Pending Review' };
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      
      {/* Alert Banner */}
      {alertBanner && (
        <div style={{
          padding: '0.85rem 1.25rem',
          borderRadius: '12px',
          backgroundColor: alertBanner.type === 'success' ? '#d1fae5' : '#fee2e2',
          color: alertBanner.type === 'success' ? '#065f46' : '#991b1b',
          border: `1px solid ${alertBanner.type === 'success' ? '#a7f3d0' : '#fecaca'}`,
          fontWeight: 600,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <span>{alertBanner.text}</span>
          <button 
            onClick={() => setAlertBanner(null)} 
            style={{ background: 'none', border: 'none', cursor: 'pointer', fontWeight: 700, color: 'inherit' }}
          >
            ✕
          </button>
        </div>
      )}

      {/* Header Banner */}
      <div className="card glass" style={{
        padding: '1.5rem',
        background: 'linear-gradient(135deg, rgba(255,255,255,0.95) 0%, rgba(254,243,199,0.35) 100%)',
        border: '1px solid rgba(245,158,11,0.2)'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
              <span style={{ fontSize: '1.4rem' }}>⚠️</span>
              <h2 style={{ margin: 0, fontSize: '1.6rem', color: '#0f172a' }}>
                Citizen Waste Problem Reports
              </h2>
            </div>
            <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              Investigate overflowing bins, illegal dumping, hazardous waste, and dispatch sanitation crews to resolve citizen reports
            </p>
          </div>

          <button 
            className="btn btn-outline" 
            onClick={fetchReports} 
            disabled={loading}
            style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <span>🔄</span> Refresh Reports
          </button>
        </div>
      </div>

      {/* Statistics Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
        <div className="card glass" style={{ padding: '1.25rem', borderLeft: '4px solid #f59e0b' }}>
          <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', fontWeight: 600 }}>Total Reports</div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#0f172a', marginTop: '4px' }}>{stats.total}</div>
        </div>
        <div className="card glass" style={{ padding: '1.25rem', borderLeft: '4px solid #ef4444' }}>
          <div style={{ fontSize: '0.85rem', color: '#b91c1c', fontWeight: 600 }}>Pending Review</div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#b91c1c', marginTop: '4px' }}>{stats.pending}</div>
        </div>
        <div className="card glass" style={{ padding: '1.25rem', borderLeft: '4px solid #3b82f6' }}>
          <div style={{ fontSize: '0.85rem', color: '#1d4ed8', fontWeight: 600 }}>In Progress</div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#1d4ed8', marginTop: '4px' }}>{stats.inProgress}</div>
        </div>
        <div className="card glass" style={{ padding: '1.25rem', borderLeft: '4px solid #10b981' }}>
          <div style={{ fontSize: '0.85rem', color: '#047857', fontWeight: 600 }}>Resolved Issues</div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#047857', marginTop: '4px' }}>{stats.resolved}</div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="card glass" style={{ padding: '1rem 1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          {['All', 'Pending', 'In Progress', 'Resolved'].map(st => (
            <button
              key={st}
              onClick={() => setFilterStatus(st)}
              className={filterStatus === st ? 'btn btn-primary' : 'btn btn-outline'}
              style={{ padding: '0.45rem 0.9rem', fontSize: '0.85rem', borderRadius: '20px' }}
            >
              {st === 'All' ? 'All Reports' : st}
              {st === 'Pending' && stats.pending > 0 && (
                <span style={{ marginLeft: '6px', background: '#ef4444', color: 'white', padding: '1px 6px', borderRadius: '10px', fontSize: '0.75rem' }}>
                  {stats.pending}
                </span>
              )}
            </button>
          ))}
        </div>

        <div style={{ position: 'relative', minWidth: '260px' }}>
          <input
            type="text"
            className="input-field"
            placeholder="Search issue, location, citizen..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ paddingLeft: '2rem', margin: 0, fontSize: '0.85rem' }}
          />
          <span style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', opacity: 0.5 }}>🔍</span>
        </div>
      </div>

      {/* Reports Grid */}
      <div className="card glass" style={{ padding: '1.25rem' }}>
        {loading ? (
          <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
            <div style={{ fontSize: '2rem', marginBottom: '8px' }}>⏳</div>
            Loading citizen waste reports...
          </div>
        ) : filteredReports.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3.5rem 1rem', color: 'var(--text-muted)' }}>
            <div style={{ fontSize: '3rem', marginBottom: '12px' }}>✅</div>
            <h3 style={{ margin: '0 0 6px', color: '#0f172a' }}>No Waste Problem Reports</h3>
            <p style={{ margin: 0, fontSize: '0.9rem' }}>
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
                    backgroundColor: 'white',
                    borderRadius: '14px',
                    padding: '1.25rem',
                    border: '1px solid #e2e8f0',
                    boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.85rem'
                  }}
                >
                  {/* Top Bar: Title, Issue Type, Status */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{
                          padding: '0.25rem 0.65rem',
                          borderRadius: '8px',
                          backgroundColor: issueBadge.bg,
                          color: issueBadge.color,
                          fontWeight: 700,
                          fontSize: '0.8rem',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px'
                        }}>
                          {issueBadge.icon} {rep.issue_type || 'Waste Issue'}
                        </span>
                        <h4 style={{ margin: 0, fontSize: '1.15rem', color: '#0f172a', fontWeight: 700 }}>
                          {rep.title}
                        </h4>
                      </div>
                      <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                        📍 Location: <strong>{rep.location_address}</strong> • Reported by: <strong>{rep.citizen_name || 'Citizen'}</strong>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{
                        padding: '0.3rem 0.75rem',
                        borderRadius: '20px',
                        backgroundColor: badge.bg,
                        color: badge.color,
                        fontSize: '0.8rem',
                        fontWeight: 700
                      }}>
                        {badge.label}
                      </span>

                      <button
                        className="btn btn-primary"
                        onClick={() => openActionModal(rep)}
                        style={{ padding: '0.4rem 0.85rem', fontSize: '0.825rem' }}
                      >
                        ⚡ Investigate / Update
                      </button>
                    </div>
                  </div>

                  {/* Body with optional image and description */}
                  <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'flex-start' }}>
                    {/* Attached Photo */}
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
                          background: 'rgba(0,0,0,0.6)',
                          color: 'white',
                          borderRadius: '4px',
                          padding: '1px 5px',
                          fontSize: '0.7rem',
                          fontWeight: 700
                        }}>
                          🔍 Zoom
                        </div>
                      </div>
                    )}

                    {/* Description Text */}
                    <div style={{ flex: 1, minWidth: '220px' }}>
                      <p style={{ margin: 0, fontSize: '0.9rem', color: '#334155', lineHeight: 1.45 }}>
                        {rep.description}
                      </p>
                      {rep.contact_number && (
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '6px' }}>
                          📞 Citizen Contact: <strong>{rep.contact_number}</strong>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Admin feedback if present */}
                  {rep.admin_message && (
                    <div style={{
                      backgroundColor: rep.status === 'Resolved' ? '#f0fdf4' : '#eff6ff',
                      borderLeft: `3px solid ${rep.status === 'Resolved' ? '#10b981' : '#3b82f6'}`,
                      padding: '0.65rem 0.85rem',
                      borderRadius: '6px',
                      fontSize: '0.85rem',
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

      {/* Action / Update Status Modal */}
      {selectedReport && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          padding: '1rem'
        }}>
          <div className="card glass" style={{
            maxWidth: '560px',
            width: '100%',
            backgroundColor: 'white',
            borderRadius: '16px',
            padding: '1.75rem',
            maxHeight: '90vh',
            overflowY: 'auto'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <h3 style={{ margin: 0, fontSize: '1.3rem', color: '#0f172a' }}>
                Update Waste Problem Report
              </h3>
              <button 
                onClick={() => setSelectedReport(null)}
                style={{ background: 'none', border: 'none', fontSize: '1.2rem', cursor: 'pointer', color: 'var(--text-muted)' }}
              >
                ✕
              </button>
            </div>

            <div style={{ backgroundColor: '#f8fafc', padding: '1rem', borderRadius: '10px', marginBottom: '1.25rem', fontSize: '0.9rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                <strong style={{ fontSize: '1rem', color: '#0f172a' }}>{selectedReport.title}</strong>
                <span style={{ fontSize: '0.8rem', padding: '2px 8px', borderRadius: '12px', background: '#e2e8f0', color: '#475569', fontWeight: 600 }}>
                  {selectedReport.issue_type}
                </span>
              </div>
              <div style={{ color: 'var(--text-muted)' }}>
                📍 {selectedReport.location_address} • Citizen: {selectedReport.citizen_name} ({selectedReport.contact_number || 'N/A'})
              </div>
              {selectedReport.description && (
                <div style={{ marginTop: '8px', paddingTop: '8px', borderTop: '1px solid #e2e8f0', color: '#334155' }}>
                  "{selectedReport.description}"
                </div>
              )}
            </div>

            <form onSubmit={handleStatusSubmit}>
              {/* Status Picker */}
              <div style={{ marginBottom: '1.25rem' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, marginBottom: '6px' }}>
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
                        borderRadius: '8px',
                        border: newStatus === st 
                          ? (st === 'Resolved' ? '2px solid #10b981' : st === 'In Progress' ? '2px solid #3b82f6' : '2px solid #64748b')
                          : '1px solid #e2e8f0',
                        backgroundColor: newStatus === st
                          ? (st === 'Resolved' ? '#ecfdf5' : st === 'In Progress' ? '#eff6ff' : '#f1f5f9')
                          : 'white',
                        color: newStatus === st
                          ? (st === 'Resolved' ? '#065f46' : st === 'In Progress' ? '#1e40af' : '#334155')
                          : 'var(--text-muted)',
                        fontWeight: 700,
                        cursor: 'pointer',
                        fontSize: '0.85rem'
                      }}
                    >
                      {st === 'Resolved' ? '✅ Resolved' : st === 'In Progress' ? '🔄 In Progress' : '⚪ Dismiss'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Message to Citizen */}
              <div style={{ marginBottom: '1.5rem' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, marginBottom: '6px' }}>
                  Council Action Message (sent directly to citizen):
                </label>
                <textarea
                  className="input-field"
                  rows={4}
                  value={adminFeedback}
                  onChange={(e) => setAdminFeedback(e.target.value)}
                  placeholder="Detail municipal sanitation actions taken or next steps..."
                  required
                  style={{ width: '100%', resize: 'vertical', fontSize: '0.9rem' }}
                />
              </div>

              {/* Buttons */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setSelectedReport(null)}
                  disabled={isSubmitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? 'Updating...' : 'Save & Notify Citizen'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Image Zoom Modal */}
      {zoomedImage && (
        <div 
          onClick={() => setZoomedImage(null)}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0,0,0,0.85)',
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
