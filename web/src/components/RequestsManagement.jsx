import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../supabaseClient';

const RequestsManagement = () => {
  const { t } = useTranslation();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('All'); // All | Pending | Approved | Rejected
  const [alertBanner, setAlertBanner] = useState(null);

  // Review Modal state
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [adminDecision, setAdminDecision] = useState('Approved'); // Approved | Rejected
  const [customMessage, setCustomMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Fetch requests from Supabase
  const fetchRequests = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('requests')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        console.warn('Fetch requests note:', error.message);
        // Fallback to localStorage if any
        try {
          const saved = localStorage.getItem('ecomate_requests');
          if (saved) setRequests(JSON.parse(saved));
        } catch (_) {}
      } else if (data) {
        setRequests(data);
        try {
          localStorage.setItem('ecomate_requests', JSON.stringify(data));
        } catch (_) {}
      }
    } catch (err) {
      console.warn('Requests fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();

    // Subscribe to realtime changes on requests
    let channel = null;
    try {
      channel = supabase
        .channel('public:requests-admin')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'requests' }, () => {
          fetchRequests();
        })
        .subscribe();
    } catch (_) {}

    return () => {
      if (channel) {
        try { supabase.removeChannel(channel); } catch (_) {}
      }
    };
  }, []);

  // Filtered requests
  const filteredRequests = useMemo(() => {
    return requests.filter(req => {
      if (filterStatus !== 'All' && req.status?.toLowerCase() !== filterStatus.toLowerCase()) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesTitle = req.title?.toLowerCase().includes(q);
        const matchesName = req.citizen_name?.toLowerCase().includes(q);
        const matchesAddr = req.address?.toLowerCase().includes(q);
        const matchesPhone = req.contact_number?.toLowerCase().includes(q);
        if (!matchesTitle && !matchesName && !matchesAddr && !matchesPhone) return false;
      }
      return true;
    });
  }, [requests, filterStatus, searchQuery]);

  // Stats
  const stats = useMemo(() => {
    const total = requests.length;
    const pending = requests.filter(r => (r.status || 'Pending').toLowerCase() === 'pending').length;
    const approved = requests.filter(r => (r.status || '').toLowerCase() === 'approved').length;
    const rejected = requests.filter(r => (r.status || '').toLowerCase() === 'rejected').length;
    return { total, pending, approved, rejected };
  }, [requests]);

  // Open Review Modal
  const openReviewModal = (req) => {
    setSelectedRequest(req);
    const initialStatus = req.status === 'Rejected' ? 'Rejected' : 'Approved';
    setAdminDecision(initialStatus);
    setCustomMessage(
      req.admin_message ||
      (initialStatus === 'Approved'
        ? `Request approved for ${req.request_date || 'the requested date'}. Municipal truck TRK-002 has been scheduled.`
        : 'Request cannot be fulfilled on the selected date. Please choose another date or contact the council office.')
    );
  };

  // Submit Admin Review Decision
  const handleDecisionSubmit = async (e) => {
    e.preventDefault();
    if (!selectedRequest) return;
    setIsSubmitting(true);

    try {
      const updateData = {
        status: adminDecision,
        admin_message: customMessage.trim(),
        admin_action_date: new Date().toISOString()
      };

      // 1. Update in Supabase
      const { error } = await supabase
        .from('requests')
        .update(updateData)
        .eq('id', selectedRequest.id);

      if (error) {
        console.warn('Update request error:', error.message);
      }

      // 2. Optimistic local update
      setRequests(prev => prev.map(r => r.id === selectedRequest.id ? { ...r, ...updateData } : r));

      // 3. Send Notification to citizen
      await supabase.from('notifications').insert([{
        title: `Truck Request ${adminDecision}: ${selectedRequest.title}`,
        message: customMessage.trim() || `Your waste truck request for ${selectedRequest.request_date} was ${adminDecision.toLowerCase()}.`,
        type: adminDecision === 'Approved' ? 'schedule' : 'alert',
        is_read: false
      }]);

      setAlertBanner({
        type: 'success',
        text: `Request successfully marked as ${adminDecision}! Feedback sent to citizen.`
      });
      setSelectedRequest(null);
      fetchRequests();
    } catch (err) {
      console.error('Decision submission error:', err);
      setAlertBanner({
        type: 'error',
        text: `Error saving decision: ${err.message}`
      });
    } finally {
      setIsSubmitting(false);
      setTimeout(() => setAlertBanner(null), 4000);
    }
  };

  const getStatusBadge = (status) => {
    const s = (status || 'Pending').toLowerCase();
    if (s === 'approved') {
      return { bg: '#d1fae5', color: '#065f46', label: 'Approved' };
    }
    if (s === 'rejected') {
      return { bg: '#fee2e2', color: '#991b1b', label: 'Rejected' };
    }
    if (s === 'completed') {
      return { bg: '#e0e7ff', color: '#3730a3', label: 'Completed' };
    }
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
        background: 'linear-gradient(135deg, rgba(255,255,255,0.95) 0%, rgba(209,250,229,0.45) 100%)',
        border: '1px solid rgba(16,185,129,0.2)'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
              <span style={{ fontSize: '1.4rem' }}>🚛</span>
              <h2 style={{ margin: 0, fontSize: '1.6rem', color: '#0f172a' }}>
                Citizen Waste Truck Requests
              </h2>
            </div>
            <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              Review, approve, or reject special waste collection truck requests submitted by citizens for events & cleanups
            </p>
          </div>

          <button 
            className="btn btn-outline" 
            onClick={fetchRequests} 
            disabled={loading}
            style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <span>🔄</span> Refresh Requests
          </button>
        </div>
      </div>

      {/* Statistics Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
        <div className="card glass" style={{ padding: '1.25rem', borderLeft: '4px solid #10b981' }}>
          <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', fontWeight: 600 }}>Total Requests</div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#0f172a', marginTop: '4px' }}>{stats.total}</div>
        </div>
        <div className="card glass" style={{ padding: '1.25rem', borderLeft: '4px solid #f59e0b' }}>
          <div style={{ fontSize: '0.85rem', color: '#b45309', fontWeight: 600 }}>Pending Approval</div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#b45309', marginTop: '4px' }}>{stats.pending}</div>
        </div>
        <div className="card glass" style={{ padding: '1.25rem', borderLeft: '4px solid #10b981' }}>
          <div style={{ fontSize: '0.85rem', color: '#047857', fontWeight: 600 }}>Approved</div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#047857', marginTop: '4px' }}>{stats.approved}</div>
        </div>
        <div className="card glass" style={{ padding: '1.25rem', borderLeft: '4px solid #ef4444' }}>
          <div style={{ fontSize: '0.85rem', color: '#b91c1c', fontWeight: 600 }}>Rejected</div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#b91c1c', marginTop: '4px' }}>{stats.rejected}</div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="card glass" style={{ padding: '1rem 1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          {['All', 'Pending', 'Approved', 'Rejected'].map(st => (
            <button
              key={st}
              onClick={() => setFilterStatus(st)}
              className={filterStatus === st ? 'btn btn-primary' : 'btn btn-outline'}
              style={{ padding: '0.45rem 0.9rem', fontSize: '0.85rem', borderRadius: '20px' }}
            >
              {st === 'All' ? 'All Requests' : st}
              {st === 'Pending' && stats.pending > 0 && (
                <span style={{ marginLeft: '6px', background: '#f59e0b', color: 'white', padding: '1px 6px', borderRadius: '10px', fontSize: '0.75rem' }}>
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
            placeholder="Search title, citizen, address..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ paddingLeft: '2rem', margin: 0, fontSize: '0.85rem' }}
          />
          <span style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', opacity: 0.5 }}>🔍</span>
        </div>
      </div>

      {/* Requests List */}
      <div className="card glass" style={{ padding: '1.25rem' }}>
        {loading ? (
          <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
            <div style={{ fontSize: '2rem', marginBottom: '8px' }}>⏳</div>
            Loading citizen requests...
          </div>
        ) : filteredRequests.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3.5rem 1rem', color: 'var(--text-muted)' }}>
            <div style={{ fontSize: '3rem', marginBottom: '12px' }}>📭</div>
            <h3 style={{ margin: '0 0 6px', color: '#0f172a' }}>No Truck Requests Found</h3>
            <p style={{ margin: 0, fontSize: '0.9rem' }}>
              {searchQuery || filterStatus !== 'All' 
                ? 'Try adjusting your search or status filter' 
                : 'Citizen requests submitted via the mobile app will appear here in real time'}
            </p>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: '1rem' }}>
            {filteredRequests.map(req => {
              const badge = getStatusBadge(req.status);
              return (
                <div 
                  key={req.id} 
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
                  {/* Top Bar: Title, Date, Status */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ fontSize: '1.2rem' }}>🚛</span>
                        <h4 style={{ margin: 0, fontSize: '1.15rem', color: '#0f172a', fontWeight: 700 }}>
                          {req.title}
                        </h4>
                      </div>
                      <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                        📅 Requested Date: <strong>{req.request_date}</strong> • Type: <strong>{req.waste_type || 'General Waste'}</strong>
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
                        onClick={() => openReviewModal(req)}
                        style={{ padding: '0.4rem 0.85rem', fontSize: '0.825rem' }}
                      >
                        ✍️ Review & Respond
                      </button>
                    </div>
                  </div>

                  {/* Citizen Contact & Address Row */}
                  <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                    gap: '0.75rem',
                    backgroundColor: '#f8fafc',
                    padding: '0.85rem 1rem',
                    borderRadius: '10px',
                    fontSize: '0.85rem'
                  }}>
                    <div>
                      <span style={{ color: 'var(--text-muted)' }}>Citizen: </span>
                      <strong>{req.citizen_name || 'Citizen'}</strong>
                    </div>
                    <div>
                      <span style={{ color: 'var(--text-muted)' }}>Phone: </span>
                      <strong style={{ color: '#0d9488' }}>{req.contact_number}</strong>
                    </div>
                    <div style={{ gridColumn: 'span 2' }}>
                      <span style={{ color: 'var(--text-muted)' }}>Address: </span>
                      <strong>{req.address}</strong>
                    </div>
                  </div>

                  {/* Description */}
                  {req.description && (
                    <p style={{ margin: 0, fontSize: '0.9rem', color: '#334155', lineHeight: 1.4 }}>
                      {req.description}
                    </p>
                  )}

                  {/* Admin feedback if present */}
                  {req.admin_message && (
                    <div style={{
                      backgroundColor: req.status === 'Approved' ? '#f0fdf4' : '#fef2f2',
                      borderLeft: `3px solid ${req.status === 'Approved' ? '#10b981' : '#ef4444'}`,
                      padding: '0.65rem 0.85rem',
                      borderRadius: '6px',
                      fontSize: '0.85rem',
                      color: '#1e293b'
                    }}>
                      <strong>Council Action ({req.status}):</strong> {req.admin_message}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Review Modal */}
      {selectedRequest && (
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
                Review Waste Truck Request
              </h3>
              <button 
                onClick={() => setSelectedRequest(null)}
                style={{ background: 'none', border: 'none', fontSize: '1.2rem', cursor: 'pointer', color: 'var(--text-muted)' }}
              >
                ✕
              </button>
            </div>

            <div style={{ backgroundColor: '#f8fafc', padding: '1rem', borderRadius: '10px', marginBottom: '1.25rem', fontSize: '0.9rem' }}>
              <div style={{ fontWeight: 700, fontSize: '1rem', marginBottom: '4px', color: '#0f172a' }}>
                {selectedRequest.title}
              </div>
              <div style={{ color: 'var(--text-muted)' }}>
                Target Date: <strong>{selectedRequest.request_date}</strong> • Citizen: <strong>{selectedRequest.citizen_name}</strong> ({selectedRequest.contact_number})
              </div>
              <div style={{ color: 'var(--text-muted)', marginTop: '4px' }}>
                Address: <strong>{selectedRequest.address}</strong>
              </div>
              {selectedRequest.description && (
                <div style={{ marginTop: '8px', paddingTop: '8px', borderTop: '1px solid #e2e8f0', color: '#334155' }}>
                  "{selectedRequest.description}"
                </div>
              )}
            </div>

            <form onSubmit={handleDecisionSubmit}>
              {/* Decision Toggle */}
              <div style={{ marginBottom: '1.25rem' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, marginBottom: '6px' }}>
                  Admin Decision:
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setAdminDecision('Approved');
                      if (!customMessage || customMessage.includes('cannot')) {
                        setCustomMessage(`Approved! Municipal truck TRK-002 dispatched for ${selectedRequest.request_date}. Team will contact you before arrival.`);
                      }
                    }}
                    style={{
                      padding: '0.75rem',
                      borderRadius: '10px',
                      border: adminDecision === 'Approved' ? '2px solid #10b981' : '1px solid #e2e8f0',
                      backgroundColor: adminDecision === 'Approved' ? '#ecfdf5' : 'white',
                      color: adminDecision === 'Approved' ? '#065f46' : 'var(--text-muted)',
                      fontWeight: 700,
                      cursor: 'pointer',
                      fontSize: '0.95rem'
                    }}
                  >
                    ✅ Approve Request
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAdminDecision('Rejected');
                      if (!customMessage || customMessage.includes('dispatched')) {
                        setCustomMessage('Unfortunately, all municipal trucks are booked on this date. Please submit a request for an alternate date.');
                      }
                    }}
                    style={{
                      padding: '0.75rem',
                      borderRadius: '10px',
                      border: adminDecision === 'Rejected' ? '2px solid #ef4444' : '1px solid #e2e8f0',
                      backgroundColor: adminDecision === 'Rejected' ? '#fef2f2' : 'white',
                      color: adminDecision === 'Rejected' ? '#991b1b' : 'var(--text-muted)',
                      fontWeight: 700,
                      cursor: 'pointer',
                      fontSize: '0.95rem'
                    }}
                  >
                    ❌ Reject Request
                  </button>
                </div>
              </div>

              {/* Custom Message to Citizen */}
              <div style={{ marginBottom: '1.5rem' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, marginBottom: '6px' }}>
                  Custom Message to Citizen (sent in push notification):
                </label>
                <textarea
                  className="input-field"
                  rows={4}
                  value={customMessage}
                  onChange={(e) => setCustomMessage(e.target.value)}
                  placeholder="Enter details, instructions, truck assignment, or reason for rejection..."
                  required
                  style={{ width: '100%', resize: 'vertical', fontSize: '0.9rem' }}
                />
              </div>

              {/* Action Buttons */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setSelectedRequest(null)}
                  disabled={isSubmitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={isSubmitting}
                  style={{
                    backgroundColor: adminDecision === 'Approved' ? '#10b981' : '#ef4444',
                    borderColor: adminDecision === 'Approved' ? '#10b981' : '#ef4444'
                  }}
                >
                  {isSubmitting ? 'Saving Decision...' : `Confirm & Send ${adminDecision}`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default RequestsManagement;
