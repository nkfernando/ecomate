import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../supabaseClient';

// Admin view for reviewing citizen special waste truck requests
const RequestsManagement = () => {
  const { t } = useTranslation();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('All'); // All | Pending | Approved | Rejected
  const [alertBanner, setAlertBanner] = useState(null);

  // Review modal state
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [adminDecision, setAdminDecision] = useState('Approved'); // Approved | Rejected
  const [customMessage, setCustomMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Fetch requests from Supabase with localStorage fallback
  const fetchRequests = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('requests')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        console.warn('Fetch requests note:', error.message);
        // Fallback to localStorage if query fails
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

  // Initial load and realtime subscription on requests table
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

  // Filter requests by status tab and search query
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

  // Summary counts for stat cards
  const stats = useMemo(() => {
    const total = requests.length;
    const pending = requests.filter(r => (r.status || 'Pending').toLowerCase() === 'pending').length;
    const approved = requests.filter(r => (r.status || '').toLowerCase() === 'approved').length;
    const rejected = requests.filter(r => (r.status || '').toLowerCase() === 'rejected').length;
    return { total, pending, approved, rejected };
  }, [requests]);

  // Open review modal and prefill response message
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

  // Submit admin approval/rejection and notify citizen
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

      // Update request status and feedback in Supabase
      const { error } = await supabase
        .from('requests')
        .update(updateData)
        .eq('id', selectedRequest.id);

      if (error) {
        console.warn('Update request error:', error.message);
      }

      // Optimistic local state update
      setRequests(prev => prev.map(r => r.id === selectedRequest.id ? { ...r, ...updateData } : r));

      // Insert push notification record for the citizen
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

  // Badge style helper for request status
  const getStatusBadge = (status) => {
    const s = (status || 'Pending').toLowerCase();
    if (s === 'approved') {
      return { bg: '#dcfce7', color: '#15803d', label: 'Approved' };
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
    // Root requests container with Poppins primary font and pairing font families
    <div
      className="ecomate-req-wrap"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '1.4rem', // [Tweak 1] Container vertical gap polish
        fontFamily: "'Poppins', 'Inter', 'Plus Jakarta Sans', sans-serif",
        color: '#0f172a'
      }}
    >
      {/* Theme styles matching Admin Dashboard hero gradient, lime badges, green cards, and dark sync card */}
      <style>{`
        .ecomate-req-wrap,
        .ecomate-req-wrap button,
        .ecomate-req-wrap input,
        .ecomate-req-wrap select,
        .ecomate-req-wrap textarea,
        .ecomate-req-wrap span,
        .ecomate-req-wrap p,
        .ecomate-req-wrap label {
          font-family: 'Poppins', 'Inter', 'Plus Jakarta Sans', sans-serif;
        }
        .ecomate-req-heading {
          font-family: 'Plus Jakarta Sans', 'Poppins', 'Inter', sans-serif;
        }
        .ecomate-req-mono {
          font-family: 'JetBrains Mono', 'Poppins', 'Inter', monospace;
          font-variant-numeric: tabular-nums;
        }
        .ecomate-req-hero {
          background: linear-gradient(125deg, #061309 0%, #0b2411 45%, #12481a 82%, #196b20 100%);
          border-radius: 22px;
          padding: 1.7rem 1.9rem; // [Tweak 2] Hero padding polish
          color: #ffffff;
          box-shadow: 0 14px 30px rgba(6, 19, 9, 0.16); // [Tweak 3] Hero shadow depth polish
        }
        .ecomate-req-lime-btn {
          background: #9ef01a;
          color: #07190a;
          border: none;
          border-radius: 10px;
          padding: 0.54rem 0.95rem;
          font-weight: 700;
          font-size: 0.83rem;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          transition: all 0.18s ease;
        }
        .ecomate-req-lime-btn:hover {
          background: #8ce00d;
          transform: translateY(-1px);
        }
        .ecomate-req-dark-pill-btn {
          background: rgba(255, 255, 255, 0.08);
          color: #f8fafc;
          border: 1px solid rgba(255, 255, 255, 0.16);
          border-radius: 10px;
          padding: 0.56rem 1rem; // [Tweak 4] Refresh button spacing polish
          font-weight: 600;
          font-size: 0.83rem;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          transition: all 0.18s ease;
        }
        .ecomate-req-dark-pill-btn:hover:not(:disabled) {
          background: rgba(255, 255, 255, 0.15);
          border-color: rgba(158, 240, 26, 0.35); // [Tweak 5] Refresh hover border accent
        }
        .ecomate-req-dark-pill-btn:hover:not(:disabled) .ecomate-req-refresh-icon {
          transform: rotate(90deg);
        }
        .ecomate-req-dark-pill-btn:disabled {
          opacity: 0.65;
          cursor: not-allowed;
        }
        .ecomate-req-refresh-icon {
          display: inline-block;
          transition: transform 0.3s ease;
        }
        .ecomate-req-alert-close {
          background: none;
          border: none;
          cursor: pointer;
          font-weight: 700;
          color: inherit;
          font-size: 1rem;
          border-radius: 6px;
          padding: 2px 6px;
          transition: background-color 0.15s ease; // [Tweak 6] Alert close button transition
        }
        .ecomate-req-alert-close:hover {
          background-color: rgba(15, 23, 42, 0.08);
        }
        .ecomate-req-card {
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 18px;
          box-shadow: 0 2px 10px rgba(15, 23, 42, 0.035); // [Tweak 7] Card shadow polish
        }
        .ecomate-req-filter-pill {
          padding: 0.45rem 0.96rem;
          font-size: 0.82rem;
          font-weight: 600;
          border-radius: 999px;
          cursor: pointer;
          transition: all 0.16s ease;
        }
        .ecomate-req-filter-pill:hover {
          border-color: #0d8a2a;
          transform: translateY(-1px); // [Tweak 8] Filter pill lift polish
        }
        .ecomate-req-item-card {
          background-color: #ffffff;
          border-radius: 14px;
          padding: 1.28rem; // [Tweak 9] Request item card padding polish
          border: 1px solid #e2e8f0;
          box-shadow: 0 2px 8px rgba(15, 23, 42, 0.03);
          display: flex;
          flex-direction: column;
          gap: 0.85rem;
          transition: transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease;
        }
        .ecomate-req-item-card:hover {
          transform: translateY(-1px);
          box-shadow: 0 8px 22px rgba(15, 23, 42, 0.065); // [Tweak 10] Request item hover shadow
          border-color: #cbd5e1;
        }
        .ecomate-req-choice-btn {
          padding: 0.78rem; // [Tweak 11] Modal choice button padding
          border-radius: 12px;
          font-weight: 700;
          cursor: pointer;
          font-size: 0.9rem;
          transition: all 0.16s ease;
        }
        .ecomate-req-choice-btn:hover {
          transform: translateY(-1px);
        }
        .ecomate-req-modal-close {
          background: none;
          border: none;
          font-size: 1.2rem;
          cursor: pointer;
          color: #64748b;
          border-radius: 8px;
          padding: 2px 7px;
          transition: background-color 0.15s ease, color 0.15s ease; // [Tweak 12] Modal close button polish
        }
        .ecomate-req-modal-close:hover {
          background-color: #f1f5f9;
          color: #0f172a;
        }
        .ecomate-req-stat-card {
          background: #faef593c;
          border: 1px solid #e2e8f0;
          border-radius: 16px;
          padding: 1.22rem 1.32rem;
          box-shadow: 0 2px 8px rgba(15, 23, 42, 0.03);
          transition: all 0.18s ease;
        }
        .ecomate-req-stat-card:hover {
          border-color: #bbf7d0;
          transform: translateY(-2px); // [Tweak 13] KPI stat card hover lift
        }
        .ecomate-req-green-btn {
          background: #0d8a2a;
          color: #ffffff;
          border: none;
          border-radius: 10px;
          padding: 0.54rem 0.98rem;
          font-weight: 700;
          font-size: 0.82rem;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          transition: all 0.18s ease;
        }
        .ecomate-req-green-btn:hover {
          background: #097021;
          transform: translateY(-1px);
        }
        .ecomate-req-outline-btn {
          background: #ffffff;
          color: #0f172a;
          border: 1px solid #cbd5e1;
          border-radius: 10px;
          padding: 0.48rem 0.88rem;
          font-weight: 600;
          font-size: 0.82rem;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          transition: all 0.18s ease;
        }
        .ecomate-req-outline-btn:hover {
          background: #f0fdf4;
          border-color: #16a34a;
          color: #15803d;
        }
        .ecomate-req-search-input {
          width: 100%;
          box-sizing: border-box;
          height: 38px;
          padding-left: 2.15rem; // [Tweak 14] Search input left icon clearance
          padding-right: 2rem;
          border-radius: 10px;
          border: 1px solid #cbd5e1;
          background-color: #ffffff;
          color: #0f172a;
          font-size: 0.83rem;
          outline: none;
          transition: border-color 0.16s ease, box-shadow 0.16s ease;
        }
        .ecomate-req-search-input:focus {
          border-color: #0d8a2a;
          box-shadow: 0 0 0 3px rgba(13, 138, 42, 0.15); // [Tweak 15] Focus ring subtle polish
        }
        .ecomate-req-sync-box {
          background: #070b08;
          color: #ffffff;
          border-radius: 18px;
          padding: 1.18rem 1.38rem; // [Tweak 16] Sync footer padding polish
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
          padding: '0.82rem 1.18rem',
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
            className="ecomate-req-alert-close"
            onClick={() => setAlertBanner(null)}
          >
            ✕
          </button>
        </div>
      )}

      {/* Dark forest-green hero header matching Admin Dashboard */}
      <div className="ecomate-req-hero">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              padding: '0.28rem 0.8rem', // [Tweak 17] Hero tag horizontal padding polish
              borderRadius: '999px',
              backgroundColor: 'rgba(255, 255, 255, 0.08)',
              border: '1px solid rgba(158, 240, 26, 0.35)',
              color: '#a3e635',
              fontSize: '0.76rem',
              fontWeight: 600,
              marginBottom: '0.65rem'
            }}>
              <span style={{ width: 7, height: 7, borderRadius: '50%', backgroundColor: '#9ef01a', display: 'inline-block' }} />
              <span>Gampaha Municipal Council • Dispatch Requests</span>
            </div>

            <h2 className="ecomate-req-heading" style={{ margin: 0, fontSize: '1.72rem', fontWeight: 800, color: '#ffffff', letterSpacing: '-0.02em' }}>
              Citizen Waste Truck Requests
            </h2>
            <p style={{ margin: '6px 0 0', color: 'rgba(226, 232, 240, 0.84)', fontSize: '0.88rem' }}> {/* [Tweak 18] Subtitle contrast & top margin */}
              Review, approve, or reject special waste collection truck requests submitted by citizens for events & cleanups
            </p>
          </div>

          <button
            type="button"
            className="ecomate-req-dark-pill-btn"
            onClick={fetchRequests}
            disabled={loading}
          >
            <span
              className="ecomate-req-refresh-icon"
              style={{ transform: loading ? 'rotate(360deg)' : undefined }}
            >
              🔄
            </span>
            <span>{loading ? 'Refreshing...' : 'Refresh Requests'}</span>
          </button>
        </div>
      </div>

      {/* KPI statistics cards row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.05rem' }}> {/* [Tweak 19] KPI grid gap polish */}
        <div className="ecomate-req-stat-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontFamily: "'Inter', 'Poppins', sans-serif", fontSize: '0.82rem', color: '#475569', fontWeight: 600 }}>Total Requests</span>
            <span style={{ width: 28, height: 28, borderRadius: '8px', backgroundColor: '#dcfce7', color: '#0d8a2a', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.85rem' }}>🚛</span>
          </div>
          <div className="ecomate-req-mono" style={{ fontSize: '1.8rem', fontWeight: 800, color: '#0f172a', marginTop: '0.45rem' }}>{stats.total}</div>
        </div>

        <div className="ecomate-req-stat-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontFamily: "'Inter', 'Poppins', sans-serif", fontSize: '0.82rem', color: '#b45309', fontWeight: 600 }}>Pending Approval</span>
            <span style={{ width: 28, height: 28, borderRadius: '8px', backgroundColor: '#fef3c7', color: '#d97706', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.85rem' }}>⏳</span>
          </div>
          <div className="ecomate-req-mono" style={{ fontSize: '1.8rem', fontWeight: 800, color: '#b45309', marginTop: '0.45rem' }}>{stats.pending}</div>
        </div>

        <div className="ecomate-req-stat-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontFamily: "'Inter', 'Poppins', sans-serif", fontSize: '0.82rem', color: '#15803d', fontWeight: 600 }}>Approved</span>
            <span style={{ width: 28, height: 28, borderRadius: '8px', backgroundColor: '#dcfce7', color: '#15803d', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.85rem' }}>✓</span>
          </div>
          <div className="ecomate-req-mono" style={{ fontSize: '1.8rem', fontWeight: 800, color: '#15803d', marginTop: '0.45rem' }}>{stats.approved}</div>
        </div>

        <div className="ecomate-req-stat-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontFamily: "'Inter', 'Poppins', sans-serif", fontSize: '0.82rem', color: '#b91c1c', fontWeight: 600 }}>Rejected</span>
            <span style={{ width: 28, height: 28, borderRadius: '8px', backgroundColor: '#fee2e2', color: '#dc2626', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.85rem' }}>✕</span>
          </div>
          <div className="ecomate-req-mono" style={{ fontSize: '1.8rem', fontWeight: 800, color: '#b91c1c', marginTop: '0.45rem' }}>{stats.rejected}</div>
        </div>
      </div>

      {/* Filter pills and search bar card */}
      <div className="ecomate-req-card" style={{ padding: '1.05rem 1.28rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
          {['All', 'Pending', 'Approved', 'Rejected'].map(st => {
            const isActive = filterStatus === st;
            return (
              <button
                key={st}
                type="button"
                className="ecomate-req-filter-pill"
                onClick={() => setFilterStatus(st)}
                style={{
                  border: isActive ? '1px solid #0d8a2a' : '1px solid #cbd5e1',
                  backgroundColor: isActive ? '#0d8a2a' : '#ffffff',
                  color: isActive ? '#ffffff' : '#334155'
                }}
              >
                {st === 'All' ? 'All Requests' : st}
                {st === 'Pending' && stats.pending > 0 && (
                  <span
                    className="ecomate-req-mono"
                    style={{
                      marginLeft: '6px',
                      background: isActive ? '#9ef01a' : '#f59e0b',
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
          {(filterStatus !== 'All' || searchQuery.trim() !== '') && (
            <span
              className="ecomate-req-mono"
              style={{
                fontSize: '0.75rem',
                fontWeight: 600,
                color: '#15803d',
                backgroundColor: '#f0fdf4',
                border: '1px solid #bbf7d0',
                padding: '0.25rem 0.65rem',
                borderRadius: '999px'
              }}
            >
              Showing {filteredRequests.length} of {requests.length}
            </span>
          )}
        </div>

        <div style={{ position: 'relative', minWidth: '260px' }}>
          <input
            type="text"
            className="ecomate-req-search-input"
            placeholder="Search title, citizen, address..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <span style={{ position: 'absolute', left: '11px', top: '50%', transform: 'translateY(-50%)', opacity: 0.55, fontSize: '0.85rem' }}>🔍</span>
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              style={{
                position: 'absolute',
                right: '8px',
                top: '50%',
                transform: 'translateY(-50%)',
                background: 'none',
                border: 'none',
                color: '#64748b',
                cursor: 'pointer',
                fontSize: '0.85rem',
                padding: '2px 4px'
              }}
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Requests list card */}
      <div className="ecomate-req-card" style={{ padding: '1.38rem' }}>
        {loading ? (
          <div style={{ textAlign: 'center', padding: '3rem', color: '#64748b' }}>
            <div style={{ fontSize: '1.8rem', marginBottom: '8px' }}>⏳</div>
            Loading citizen requests...
          </div>
        ) : filteredRequests.length === 0 ? (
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
              color: '#0d8a2a',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.4rem'
            }}>
              📭
            </div>
            <h3 className="ecomate-req-heading" style={{ margin: '0 0 6px', color: '#0f172a', fontSize: '1.05rem', fontWeight: 700 }}>
              No Truck Requests Found
            </h3>
            <p style={{ margin: 0, fontSize: '0.85rem' }}>
              {searchQuery || filterStatus !== 'All'
                ? 'Try adjusting your search or status filter'
                : 'Citizen requests submitted via the mobile app will appear here in real time'}
            </p>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: '1rem' }}>
            {filteredRequests.map(req => {
              const badge = getStatusBadge(req.status);
              const isPending = (req.status || 'Pending').toLowerCase() === 'pending';
              return (
                <div
                  key={req.id}
                  className="ecomate-req-item-card"
                  style={{
                    borderLeft: isPending ? '4px solid #f59e0b' : '1px solid #e2e8f0'
                  }}
                >
                  {/* Request header, date, status badge, and review button */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ fontSize: '1.15rem' }}>🚛</span>
                        <h4 className="ecomate-req-heading" style={{ margin: 0, fontSize: '1.1rem', color: '#0f172a', fontWeight: 700 }}>
                          {req.title}
                        </h4>
                      </div>
                      <div className="ecomate-req-mono" style={{ fontSize: '0.8rem', color: '#475569', marginTop: '5px' }}>
                        📅 Requested Date: <strong>{req.request_date}</strong> • Type: <strong>{req.waste_type || 'General Waste'}</strong>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{
                        padding: '0.3rem 0.78rem', // [Tweak 20] Status badge horizontal padding polish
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
                        className="ecomate-req-green-btn"
                        onClick={() => openReviewModal(req)}
                      >
                        <span>✍️</span>
                        <span>Review & Respond</span>
                      </button>
                    </div>
                  </div>

                  {/* Citizen contact and location details */}
                  <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                    gap: '0.75rem',
                    backgroundColor: '#f8fafc',
                    border: '1px solid #f1f5f9',
                    padding: '0.85rem 1rem',
                    borderRadius: '12px',
                    fontSize: '0.84rem'
                  }}>
                    <div>
                      <span style={{ color: '#64748b' }}>Citizen: </span>
                      <strong>{req.citizen_name || 'Citizen'}</strong>
                    </div>
                    <div>
                      <span style={{ color: '#64748b' }}>Phone: </span>
                      <strong className="ecomate-req-mono" style={{ color: '#0d8a2a' }}>{req.contact_number}</strong>
                    </div>
                    <div style={{ gridColumn: '1 / -1' }}>
                      <span style={{ color: '#64748b' }}>Address: </span>
                      <strong>{req.address}</strong>
                    </div>
                  </div>

                  {/* Request notes */}
                  {req.description && (
                    <p style={{ margin: 0, fontSize: '0.88rem', color: '#334155', lineHeight: 1.45 }}>
                      {req.description}
                    </p>
                  )}

                  {/* Admin response note if already reviewed */}
                  {req.admin_message && (
                    <div style={{
                      backgroundColor: req.status === 'Approved' ? '#f0fdf4' : '#fef2f2',
                      borderLeft: `3px solid ${req.status === 'Approved' ? '#0d8a2a' : '#ef4444'}`,
                      padding: '0.7rem 0.9rem',
                      borderRadius: '8px',
                      fontSize: '0.84rem',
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

      {/* Dark Supabase live sync footer card matching dashboard bottom card */}
      <div className="ecomate-req-sync-box">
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
              Citizen truck requests and approval notifications synchronize in real time with Supabase.
            </div>
          </div>
        </div>
        <div className="ecomate-req-mono" style={{ fontSize: '0.78rem', color: '#a3e635' }}>
          Total: {stats.total} • Pending: {stats.pending}
        </div>
      </div>

      {/* Review and decision modal */}
      {selectedRequest && (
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
          <div className="ecomate-req-card" style={{
            maxWidth: '560px',
            width: '100%',
            backgroundColor: '#ffffff',
            borderRadius: '18px',
            padding: '1.75rem',
            maxHeight: '90vh',
            overflowY: 'auto'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <h3 className="ecomate-req-heading" style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, color: '#0f172a' }}>
                Review Waste Truck Request
              </h3>
              <button
                type="button"
                className="ecomate-req-modal-close"
                onClick={() => setSelectedRequest(null)}
              >
                ✕
              </button>
            </div>

            <div style={{ backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', padding: '1rem', borderRadius: '12px', marginBottom: '1.25rem', fontSize: '0.88rem' }}>
              <div style={{ fontWeight: 700, fontSize: '1rem', marginBottom: '4px', color: '#0f172a' }}>
                {selectedRequest.title}
              </div>
              <div style={{ color: '#475569' }}>
                Target Date: <strong>{selectedRequest.request_date}</strong> • Citizen: <strong>{selectedRequest.citizen_name}</strong> ({selectedRequest.contact_number})
              </div>
              <div style={{ color: '#475569', marginTop: '4px' }}>
                Address: <strong>{selectedRequest.address}</strong>
              </div>
              {selectedRequest.description && (
                <div style={{ marginTop: '8px', paddingTop: '8px', borderTop: '1px solid #e2e8f0', color: '#334155' }}>
                  "{selectedRequest.description}"
                </div>
              )}
            </div>

            <form onSubmit={handleDecisionSubmit}>
              {/* Approve vs Reject selector */}
              <div style={{ marginBottom: '1.25rem' }}>
                <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 700, marginBottom: '6px', color: '#0f172a' }}>
                  Admin Decision:
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  <button
                    type="button"
                    className="ecomate-req-choice-btn"
                    onClick={() => {
                      setAdminDecision('Approved');
                      if (!customMessage || customMessage.includes('cannot')) {
                        setCustomMessage(`Approved! Municipal truck TRK-002 dispatched for ${selectedRequest.request_date}. Team will contact you before arrival.`);
                      }
                    }}
                    style={{
                      border: adminDecision === 'Approved' ? '2px solid #0d8a2a' : '1px solid #cbd5e1',
                      backgroundColor: adminDecision === 'Approved' ? '#f0fdf4' : '#ffffff',
                      color: adminDecision === 'Approved' ? '#15803d' : '#475569'
                    }}
                  >
                    ✅ Approve Request
                  </button>
                  <button
                    type="button"
                    className="ecomate-req-choice-btn"
                    onClick={() => {
                      setAdminDecision('Rejected');
                      if (!customMessage || customMessage.includes('dispatched')) {
                        setCustomMessage('Unfortunately, all municipal trucks are booked on this date. Please submit a request for an alternate date.');
                      }
                    }}
                    style={{
                      border: adminDecision === 'Rejected' ? '2px solid #dc2626' : '1px solid #cbd5e1',
                      backgroundColor: adminDecision === 'Rejected' ? '#fef2f2' : '#ffffff',
                      color: adminDecision === 'Rejected' ? '#991b1b' : '#475569'
                    }}
                  >
                    ❌ Reject Request
                  </button>
                </div>
              </div>

              {/* Citizen notification message input */}
              <div style={{ marginBottom: '1.5rem' }}>
                <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 700, marginBottom: '6px', color: '#0f172a' }}>
                  Custom Message to Citizen (sent in push notification):
                </label>
                <textarea
                  rows={3}
                  value={customMessage}
                  onChange={(e) => setCustomMessage(e.target.value)}
                  placeholder="Enter message for the citizen..."
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    padding: '0.75rem 0.9rem',
                    borderRadius: '12px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.86rem',
                    color: '#0f172a',
                    resize: 'vertical',
                    outline: 'none'
                  }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem' }}>
                <button
                  type="button"
                  className="ecomate-req-outline-btn"
                  onClick={() => setSelectedRequest(null)}
                  disabled={isSubmitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="ecomate-req-green-btn"
                  disabled={isSubmitting}
                >
                  <span>{isSubmitting ? 'Saving...' : 'Save & Notify Citizen'}</span>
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