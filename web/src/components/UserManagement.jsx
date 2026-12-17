import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase, authAdminClient } from '../supabaseClient';
import ExportReportButton from './ExportReportButton';

// Municipal divisions in Gampaha
const DIVISIONS = [
  'Gampaha North',
  'Gampaha South',
  'Gampaha East',
  'Gampaha West',
  'Miriswatta',
  'Yakkala'
];

// Supported waste categories for collection routes
const WASTE_TYPES = [
  'Organic Waste',
  'Plastic & Polythene',
  'Paper & Cardboard',
  'Glass & Metal',
  'General Waste'
];

// Available collection trucks
const TRUCKS = ['TRK-001', 'TRK-002', 'TRK-003', 'TRK-004'];

// Admin component for managing personnel accounts and assigning collector routes
const UserManagement = () => {
  const { t } = useTranslation();

  // Personnel state with localStorage fallback (excluding mock records and Admin accounts)
  const [users, setUsers] = useState(() => {
    try {
      const saved = localStorage.getItem('ecomate_users');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter(u =>
            !u.id?.toString().startsWith('usr-') &&
            u.role?.toLowerCase() !== 'admin' &&
            !u.email?.toLowerCase().includes('admin@')
          );
        }
      }
    } catch (_) {}
    return [];
  });

  const [schedules, setSchedules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [roleFilter, setRoleFilter] = useState('All'); // All | Collector | Supervisor | Citizen
  const [searchQuery, setSearchQuery] = useState('');
  const [alertBanner, setAlertBanner] = useState(null);
  const [lastSyncedTime, setLastSyncedTime] = useState(new Date().toLocaleTimeString());

  // Modal 1: Create / Edit User modal state
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [userModalMode, setUserModalMode] = useState('create'); // 'create' | 'edit'
  const [editingUserId, setEditingUserId] = useState(null);
  const [userFormData, setUserFormData] = useState({
    name: '',
    email: '',
    password: '',
    role: 'Collector',
    phone: '',
    collector_id: `COL-${String(Date.now()).slice(-4)}`,
    truck_id: 'TRK-001',
  });

  // Modal 2: Assign Task modal state for Collector
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [selectedCollector, setSelectedCollector] = useState(null);
  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);
  const [assignFormData, setAssignFormData] = useState({
    date: todayStr,
    division: 'Gampaha North',
    truck: 'TRK-001',
    waste_type: 'Organic Waste',
    time_slot: '07:30 AM - 10:30 AM',
    notes: 'Standard residential collection route',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Fetch users from Supabase (real database only, mock users and Admin excluded)
  const fetchUsers = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        console.warn('Users fetch note:', error.message);
      } else if (data) {
        const realUsers = data.filter(u =>
          u.role?.toLowerCase() !== 'admin' &&
          !u.email?.toLowerCase().includes('admin@') &&
          !u.id?.toString().startsWith('usr-')
        );
        setUsers(realUsers);
        localStorage.setItem('ecomate_users', JSON.stringify(realUsers));
        setLastSyncedTime(new Date().toLocaleTimeString());
      }
    } catch (err) {
      console.warn('Error fetching users:', err);
    } finally {
      setLoading(false);
    }
  };

  // Fetch schedules to count tasks assigned to each collector
  const fetchSchedules = async () => {
    try {
      const { data } = await supabase.from('schedules').select('*');
      if (data) {
        setSchedules(data);
      } else {
        const saved = localStorage.getItem('ecomate_schedules');
        if (saved) setSchedules(JSON.parse(saved));
      }
    } catch (_) {}
  };

  useEffect(() => {
    fetchUsers();
    fetchSchedules();

    // Subscribe to realtime changes on users table
    let channel = null;
    try {
      channel = supabase
        .channel('public:users-admin')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'users' }, () => {
          fetchUsers();
        })
        .subscribe();
    } catch (_) {}

    return () => {
      if (channel) supabase.removeChannel(channel);
    };
  }, []);

  // Compute schedules assigned to a collector
  const getCollectorTasks = (collector) => {
    if (!collector) return [];
    return schedules.filter(s => {
      const matchName = s.collector && s.collector.toLowerCase().includes(collector.name.toLowerCase());
      const matchId = s.collector_id && s.collector_id === collector.id;
      return matchName || matchId;
    });
  };

  // Filtered users by role and search query (Admin and mock users excluded)
  const filteredUsers = useMemo(() => {
    return users.filter(u => {
      if (
        u.role?.toLowerCase() === 'admin' ||
        u.email?.toLowerCase().includes('admin@') ||
        u.id?.toString().startsWith('usr-')
      ) {
        return false;
      }
      if (roleFilter !== 'All' && u.role?.toLowerCase() !== roleFilter.toLowerCase()) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = u.name?.toLowerCase().includes(q);
        const matchEmail = u.email?.toLowerCase().includes(q);
        const matchPhone = u.phone?.toLowerCase().includes(q);
        const matchColId = u.collector_id?.toLowerCase().includes(q);
        const matchTruck = u.truck_id?.toLowerCase().includes(q);
        return matchName || matchEmail || matchPhone || matchColId || matchTruck;
      }
      return true;
    });
  }, [users, roleFilter, searchQuery]);

  // Handle Create or Edit user submission
  const handleSaveUser = async (e) => {
    if (e) e.preventDefault();
    if (!userFormData.name.trim() || !userFormData.email.trim()) {
      setAlertBanner({ type: 'error', message: 'Name and email are required.' });
      return;
    }

    setIsSubmitting(true);
    setAlertBanner(null);

    const emailTrimmed = userFormData.email.trim().toLowerCase();
    const payload = {
      name: userFormData.name.trim(),
      email: emailTrimmed,
      role: userFormData.role,
      phone: userFormData.phone.trim() || null,
      collector_id: userFormData.role === 'Collector' ? (userFormData.collector_id.trim() || `COL-${String(Date.now()).slice(-4)}`) : null,
      truck_id: userFormData.role === 'Collector' ? (userFormData.truck_id || 'TRK-001') : null,
      password: userFormData.password.trim() || 'col1234',
      status: 'Active',
    };

    try {
      if (userModalMode === 'create') {
        let authId = null;

        // 1. Register user in Supabase Auth using non-session-persisting admin client
        try {
          const authRes = await authAdminClient.auth.signUp({
            email: emailTrimmed,
            password: payload.password,
            options: {
              data: {
                full_name: payload.name,
                role: payload.role,
                phone: payload.phone,
                collector_id: payload.collector_id,
                truck_id: payload.truck_id,
              }
            }
          });
          if (authRes.data?.user?.id) {
            authId = authRes.data.user.id;
          }
        } catch (authErr) {
          console.warn('Supabase Auth register note:', authErr.message);
        }

        // 2. Check if user already exists in public.users
        const { data: existingUser } = await supabase
          .from('users')
          .select('id, email')
          .eq('email', emailTrimmed)
          .maybeSingle();

        let dbError = null;
        let insertedData = null;

        if (existingUser) {
          const updateObj = {
            name: payload.name,
            role: payload.role,
            phone: payload.phone,
          };
          if (payload.collector_id) updateObj.collector_id = payload.collector_id;
          if (payload.truck_id) updateObj.truck_id = payload.truck_id;
          if (authId) updateObj.auth_id = authId;

          const updateRes = await supabase
            .from('users')
            .update(updateObj)
            .eq('email', emailTrimmed)
            .select();

          dbError = updateRes.error;
          insertedData = updateRes.data?.[0];
        } else {
          // Tier 1: Full payload insert
          const fullPayload = {
            name: payload.name,
            email: payload.email,
            role: payload.role,
            phone: payload.phone,
            collector_id: payload.collector_id,
            truck_id: payload.truck_id,
            password: payload.password,
            status: payload.status,
          };
          if (authId) fullPayload.auth_id = authId;

          let res = await supabase.from('users').insert([fullPayload]).select();
          dbError = res.error;
          insertedData = res.data?.[0];

          // Tier 2: Column error fallback
          if (dbError && (dbError.code === '42703' || dbError.message?.includes('column') || dbError.code === 'PGRST204')) {
            console.warn('Full payload insert failed with column error. Retrying with core schema payload...', dbError.message);
            const corePayload = {
              name: payload.name,
              email: payload.email,
              role: payload.role,
              phone: payload.phone,
              collector_id: payload.collector_id,
            };
            if (authId) corePayload.auth_id = authId;

            res = await supabase.from('users').insert([corePayload]).select();
            dbError = res.error;
            insertedData = res.data?.[0];
          }

          // Tier 3: Unique collector_id collision fallback
          if (dbError && (dbError.code === '23505' || dbError.message?.includes('collector_id'))) {
            console.warn('Collector ID error or collision. Retrying with fresh unique ID...', dbError.message);
            const fallbackPayload = {
              name: payload.name,
              email: payload.email,
              role: payload.role,
              phone: payload.phone,
              collector_id: `COL-${Date.now().toString().slice(-4)}`,
            };
            res = await supabase.from('users').insert([fallbackPayload]).select();
            dbError = res.error;
            insertedData = res.data?.[0];

            if (dbError) {
              const minimalPayload = {
                name: payload.name,
                email: payload.email,
                role: payload.role,
                phone: payload.phone,
              };
              res = await supabase.from('users').insert([minimalPayload]).select();
              dbError = res.error;
              insertedData = res.data?.[0];
            }
          }
        }

        if (dbError) {
          console.error('Final Supabase insert error:', dbError);
          setAlertBanner({
            type: 'error',
            message: `Database Save Failed: ${dbError.message} (Code: ${dbError.code || 'UNKNOWN'}). If this is a table structure or RLS issue, run the updated SQL in supabase/schema.sql in Supabase SQL editor.`
          });
          setIsSubmitting(false);
          return;
        }

        const record = insertedData || { ...payload, id: `usr-${Date.now()}` };
        const updated = [record, ...users.filter(u => u.email !== emailTrimmed)];
        setUsers(updated);
        localStorage.setItem('ecomate_users', JSON.stringify(updated));
        setLastSyncedTime(new Date().toLocaleTimeString());

        setAlertBanner({
          type: 'success',
          message: `Collector "${payload.name}" successfully created in database! Mobile login ready with email "${payload.email}".`
        });
        setIsUserModalOpen(false);
        await fetchUsers();
      } else {
        // Edit mode
        const updatePayload = {
          name: payload.name,
          role: payload.role,
          phone: payload.phone,
        };
        if (payload.collector_id) updatePayload.collector_id = payload.collector_id;
        if (payload.truck_id) updatePayload.truck_id = payload.truck_id;

        const { error } = await supabase
          .from('users')
          .update(updatePayload)
          .eq('email', emailTrimmed);

        if (error) {
          console.warn('DB update note:', error.message);
          setAlertBanner({
            type: 'error',
            message: `Update Note: ${error.message}`
          });
        } else {
          setAlertBanner({
            type: 'success',
            message: `User account "${payload.name}" updated successfully in database.`
          });
          setIsUserModalOpen(false);
          await fetchUsers();
        }
      }

      setUserFormData({
        name: '',
        email: '',
        password: '',
        role: 'Collector',
        phone: '',
        collector_id: `COL-00${users.filter(u => u.role === 'Collector').length + 3}`,
        truck_id: 'TRK-001',
      });
    } catch (err) {
      console.error('Error saving user:', err);
      setAlertBanner({ type: 'error', message: `Save error: ${err.message}` });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Open Assign Task modal for a collector
  const handleOpenAssignModal = (collector) => {
    setSelectedCollector(collector);
    setAssignFormData({
      date: todayStr,
      division: 'Gampaha North',
      truck: collector.truck_id || 'TRK-001',
      waste_type: 'Organic Waste',
      time_slot: '07:30 AM - 10:30 AM',
      notes: 'Assigned by Municipal Admin',
    });
    setIsAssignModalOpen(true);
  };

  // Save task assignment to schedules and broadcast notification
  const handleSaveTaskAssignment = async (e) => {
    if (e) e.preventDefault();
    if (!selectedCollector) return;

    setIsSubmitting(true);
    setAlertBanner(null);

    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(selectedCollector.id);

    const schedulePayload = {
      division: assignFormData.division,
      date: assignFormData.date,
      schedule_date: assignFormData.date,
      time_slot: assignFormData.time_slot,
      waste_type: assignFormData.waste_type,
      truck: assignFormData.truck,
      truck_id: assignFormData.truck,
      collector: selectedCollector.name,
      status: 'Scheduled',
    };
    if (isUuid) {
      schedulePayload.collector_id = selectedCollector.id;
    }

    try {
      let { data, error } = await supabase
        .from('schedules')
        .insert([schedulePayload])
        .select();

      if (error && (error.message?.includes('collector_id') || error.code === '23503')) {
        console.warn('Retrying schedule insert without collector_id foreign key...', error.message);
        delete schedulePayload.collector_id;
        const fallbackRes = await supabase.from('schedules').insert([schedulePayload]).select();
        data = fallbackRes.data;
        error = fallbackRes.error;
      }

      if (error) {
        console.error('Error inserting schedule:', error);
        setAlertBanner({
          type: 'error',
          message: `Database Error assigning task: ${error.message}`
        });
        setIsSubmitting(false);
        return;
      }

      const newSchedule = data && data[0] ? data[0] : { ...schedulePayload, id: `sch-${Date.now()}` };
      const updatedSchedules = [newSchedule, ...schedules];
      setSchedules(updatedSchedules);
      localStorage.setItem('ecomate_schedules', JSON.stringify(updatedSchedules));

      try {
        await supabase.from('notifications').insert([{
          title: `New Route Assigned: ${assignFormData.division}`,
          message: `Collector ${selectedCollector.name} assigned to ${assignFormData.division} (${assignFormData.waste_type}) on ${assignFormData.date}. Truck: ${assignFormData.truck}.`,
          type: 'schedule',
          is_read: false,
        }]);
      } catch (_) {}

      setLastSyncedTime(new Date().toLocaleTimeString());
      setAlertBanner({
        type: 'success',
        message: `Task successfully assigned to ${selectedCollector.name}! Route will appear live in the Collector's mobile app.`
      });
      setIsAssignModalOpen(false);
      fetchSchedules();
    } catch (err) {
      console.error('Error assigning task:', err);
      setAlertBanner({ type: 'error', message: `Task assignment error: ${err.message}` });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete user record
  const handleDeleteUser = async (user) => {
    if (!window.confirm(`Are you sure you want to delete user "${user.name}"?`)) return;

    try {
      const { error } = await supabase.from('users').delete().eq('email', user.email);
      if (error) {
        console.warn('Delete error:', error.message);
        setAlertBanner({ type: 'error', message: `Could not delete from database: ${error.message}` });
      } else {
        const updated = users.filter(u => u.email !== user.email);
        setUsers(updated);
        localStorage.setItem('ecomate_users', JSON.stringify(updated));
        setLastSyncedTime(new Date().toLocaleTimeString());
        setAlertBanner({ type: 'success', message: `User "${user.name}" deleted from database.` });
        fetchUsers();
      }
    } catch (err) {
      console.warn('Error deleting user:', err);
    }
  };

  // Personnel statistics (excluding admin and mock records)
  const realPersonnel = users.filter(u =>
    u.role?.toLowerCase() !== 'admin' &&
    !u.email?.toLowerCase().includes('admin@') &&
    !u.id?.toString().startsWith('usr-')
  );
  const collectorCount = realPersonnel.filter(u => u.role?.toLowerCase() === 'collector').length;
  const supervisorCount = realPersonnel.filter(u => u.role?.toLowerCase() === 'supervisor').length;
  const citizenCount = realPersonnel.filter(u => u.role?.toLowerCase() === 'citizen').length;

  return (
    // Root personnel container with Poppins primary font and pairing font families
    <div
      className="ecomate-users-wrap"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '1.35rem',
        fontFamily: "'Poppins', 'Inter', 'Plus Jakarta Sans', sans-serif",
        color: '#0f172a'
      }}
    >
      {/* Theme styles matching Admin Dashboard hero gradient, lime badges, green cards, and dark sync footer */}
      <style>{`
        .ecomate-users-wrap,
        .ecomate-users-wrap button,
        .ecomate-users-wrap input,
        .ecomate-users-wrap select,
        .ecomate-users-wrap span,
        .ecomate-users-wrap p,
        .ecomate-users-wrap label,
        .ecomate-users-wrap th,
        .ecomate-users-wrap td {
          font-family: 'Poppins', 'Inter', 'Plus Jakarta Sans', sans-serif;
        }
        .ecomate-users-heading {
          font-family: 'Plus Jakarta Sans', 'Poppins', 'Inter', sans-serif;
        }
        .ecomate-users-mono {
          font-family: 'JetBrains Mono', 'Poppins', 'Inter', monospace;
          font-variant-numeric: tabular-nums;
        }
        .ecomate-users-hero {
          background: linear-gradient(125deg, #061309 0%, #0b2411 45%, #12481a 82%, #196b20 100%);
          border-radius: 22px;
          padding: 1.65rem 1.85rem;
          color: #ffffff;
          box-shadow: 0 12px 28px rgba(6, 19, 9, 0.14);
        }
        .ecomate-users-lime-btn {
          background: #9ef01a;
          color: #07190a;
          border: none;
          border-radius: 10px;
          padding: 0.54rem 1rem;
          font-weight: 700;
          font-size: 0.83rem;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          transition: all 0.18s ease;
        }
        .ecomate-users-lime-btn:hover {
          background: #8ce00d;
          transform: translateY(-1px);
        }
        .ecomate-users-dark-pill-btn {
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
        .ecomate-users-dark-pill-btn:hover {
          background: rgba(255, 255, 255, 0.15);
        }
        .ecomate-users-card {
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 18px;
          box-shadow: 0 2px 8px rgba(15, 23, 42, 0.03);
        }
        .ecomate-users-green-btn {
          background: #0d8a2a;
          color: #ffffff;
          border: none;
          border-radius: 10px;
          padding: 0.48rem 0.9rem;
          font-weight: 700;
          font-size: 0.8rem;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 5px;
          transition: all 0.18s ease;
        }
        .ecomate-users-green-btn:hover {
          background: #097021;
        }
        .ecomate-users-outline-btn {
          background: #ffffff;
          color: #0f172a;
          border: 1px solid #cbd5e1;
          border-radius: 10px;
          padding: 0.45rem 0.8rem;
          font-weight: 600;
          font-size: 0.8rem;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 5px;
          transition: all 0.18s ease;
        }
        .ecomate-users-outline-btn:hover {
          background: #f0fdf4;
          border-color: #16a34a;
          color: #15803d;
        }
        .ecomate-users-sync-box {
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
        <div
          style={{
            padding: '0.85rem 1.15rem',
            borderRadius: '12px',
            backgroundColor: alertBanner.type === 'success' ? '#f0fdf4' : '#fef2f2',
            border: `1px solid ${alertBanner.type === 'success' ? '#86efac' : '#fecaca'}`,
            color: alertBanner.type === 'success' ? '#15803d' : '#991b1b',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontWeight: 600,
            fontSize: '0.86rem'
          }}
        >
          <div>
            <span style={{ marginRight: '8px' }}>{alertBanner.type === 'success' ? '✅' : '⚠️'}</span>
            {alertBanner.message}
          </div>
          <button
            type="button"
            onClick={() => setAlertBanner(null)}
            style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.15rem', color: 'inherit' }}
          >
            ✕
          </button>
        </div>
      )}

      {/* Dark forest-green hero header matching Admin Dashboard */}
      <div className="ecomate-users-hero">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '1.25rem'
          }}
        >
          <div>
            <div
              style={{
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
              }}
            >
              <span style={{ width: 7, height: 7, borderRadius: '50%', backgroundColor: '#cd622d', display: 'inline-block' }} />
              <span>Gampaha Municipal Council • Personnel & Fleet</span>
            </div>

            <h2 className="ecomate-users-heading" style={{ margin: 0, fontSize: '1.7rem', fontWeight: 800, color: '#ffffff', letterSpacing: '-0.02em' }}>
              {t('manage_users')} & Collector Operations
            </h2>
            <p style={{ margin: '5px 0 0', color: 'rgba(226, 232, 240, 0.82)', fontSize: '0.88rem' }}>
              Create collector accounts with truck assignments, allocate daily collection tasks, and monitor personnel
            </p>
          </div>

          <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <button
              type="button"
              className="ecomate-users-dark-pill-btn"
              onClick={() => { fetchUsers(); fetchSchedules(); }}
              disabled={loading}
            >
              <span>🔄</span>
              <span>{loading ? 'Refreshing...' : 'Refresh'}</span>
            </button>

            <button
              type="button"
              className="ecomate-users-lime-btn"
              onClick={() => {
                setUserModalMode('create');
                setUserFormData({
                  name: '',
                  email: '',
                  password: 'col' + Math.floor(1000 + Math.random() * 9000),
                  role: 'Collector',
                  phone: '077' + Math.floor(1000000 + Math.random() * 9000000),
                  collector_id: `COL-${String(Date.now()).slice(-4)}`,
                  truck_id: 'TRK-001',
                });
                setIsUserModalOpen(true);
              }}
            >

              <span>➕</span>
              <span>Create Collector Account</span>
            </button>

                        <ExportReportButton
              data={filteredUsers}
              fileName="users_report"
              label="Export Report"
              columns={[
                { key: 'name', label: 'Name' },
                { key: 'email', label: 'Email' },
                { key: 'role', label: 'Role' },
                { key: 'phone', label: 'Phone' },
                { key: 'collector_id', label: 'Collector ID' },
                { key: 'truck_id', label: 'Truck ID' }
              ]}
            />
            
          </div>
        </div>
      </div>

      {/* KPI summary cards with green icon badges */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '1.1rem' }}>
        <div className="ecomate-users-card" style={{ padding: '1.2rem 1.3rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: '0.82rem', color: '#475569', fontWeight: 600 }}>Total Personnel</div>
            <div className="ecomate-users-mono" style={{ fontSize: '1.9rem', fontWeight: 800, color: '#0f172a', marginTop: '2px' }}>{realPersonnel.length}</div>
          </div>
          <div style={{ width: 38, height: 38, borderRadius: '10px', backgroundColor: '#dcfce7', color: '#15803d', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.1rem' }}>👥</div>
        </div>

        <div className="ecomate-users-card" style={{ padding: '1.2rem 1.3rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: '0.82rem', color: '#475569', fontWeight: 600 }}>Active Collectors</div>
            <div className="ecomate-users-mono" style={{ fontSize: '1.9rem', fontWeight: 800, color: '#15803d', marginTop: '2px' }}>{collectorCount}</div>
          </div>
          <div style={{ width: 38, height: 38, borderRadius: '10px', backgroundColor: '#dcfce7', color: '#15803d', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.1rem' }}>🚛</div>
        </div>

        <div className="ecomate-users-card" style={{ padding: '1.2rem 1.3rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: '0.82rem', color: '#475569', fontWeight: 600 }}>Supervisors</div>
            <div className="ecomate-users-mono" style={{ fontSize: '1.9rem', fontWeight: 800, color: '#0f172a', marginTop: '2px' }}>{supervisorCount}</div>
          </div>
          <div style={{ width: 38, height: 38, borderRadius: '10px', backgroundColor: '#dcfce7', color: '#15803d', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.1rem' }}>🛡️</div>
        </div>

        <div className="ecomate-users-card" style={{ padding: '1.2rem 1.3rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: '0.82rem', color: '#1c8039', fontWeight: 600 }}>Registered Citizens</div>
            <div className="ecomate-users-mono" style={{ fontSize: '1.9rem', fontWeight: 800, color: '#0f172a', marginTop: '2px' }}>{citizenCount}</div>
          </div>
          <div style={{ width: 38, height: 38, borderRadius: '10px', backgroundColor: '#dcfce7', color: '#15803d', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.1rem' }}>🏠</div>
        </div>
      </div>

      {/* Role filter pills and search input card */}
      <div className="ecomate-users-card" style={{ padding: '1rem 1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
          {['All', 'Collector', 'Supervisor', 'Citizen'].map(r => {
            const active = roleFilter === r;
            return (
              <button
                type="button"
                key={r}
                onClick={() => setRoleFilter(r)}
                style={{
                  padding: '0.38rem 0.9rem',
                  borderRadius: '999px',
                  border: active ? '1px solid #54bb6c' : '1px solid #cbd5e1',
                  backgroundColor: active ? '#25d554' : '#ffffff',
                  color: active ? '#ffffff' : '#334155',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  transition: 'all 0.15s ease'
                }}
              >
                {r === 'All' ? 'All Roles' : `${r}s`}
              </button>
            );
          })}
        </div>

        <div style={{ minWidth: '260px', flex: '0 1 320px' }}>
          <input
            type="text"
            placeholder="Search by name, email, phone, badge..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              width: '100%',
              boxSizing: 'border-box',
              height: '36px',
              padding: '0 0.9rem',
              borderRadius: '999px',
              border: '1px solid #cbd5e1',
              backgroundColor: '#ffffff',
              color: '#0f172a',
              fontSize: '0.83rem',
              outline: 'none'
            }}
          />
        </div>
      </div>

      {/* Personnel & collectors table card */}
      <div className="ecomate-users-card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '850px' }}>
            <thead>
              <tr style={{ backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#64748b', fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                <th style={{ padding: '0.95rem 1.25rem' }}>Personnel</th>
                <th style={{ padding: '0.95rem 1rem' }}>Role</th>
                <th style={{ padding: '0.95rem 1rem' }}>Collector Badge</th>
                <th style={{ padding: '0.95rem 1rem' }}>Assigned Truck</th>
                <th style={{ padding: '0.95rem 1rem' }}>Contact Info</th>
                <th style={{ padding: '0.95rem 1rem' }}>Assigned Tasks</th>
                <th style={{ padding: '0.95rem 1.25rem', textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan="7" style={{ padding: '3rem', textAlign: 'center', color: '#64748b', fontSize: '0.88rem' }}>
                    No personnel found matching the selected filters.
                  </td>
                </tr>
              ) : (
                filteredUsers.map(user => {
                  const tasks = getCollectorTasks(user);
                  const isCollector = user.role === 'Collector';

                  return (
                    <tr key={user.id || user.email} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      {/* Name & Avatar */}
                      <td style={{ padding: '0.95rem 1.25rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                          <div style={{
                            width: '38px',
                            height: '38px',
                            borderRadius: '50%',
                            background: isCollector ? 'linear-gradient(135deg, #0d8a2a, #15803d)' : '#f1f5f9',
                            color: isCollector ? '#ffffff' : '#334155',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: 800,
                            fontSize: '0.92rem',
                            flexShrink: 0
                          }}>
                            {user.name ? user.name[0].toUpperCase() : 'U'}
                          </div>
                          <div>
                            <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.9rem' }}>
                              {user.name}
                            </div>
                            <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                              {user.email}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Role pill */}
                      <td style={{ padding: '0.95rem 1rem' }}>
                        <span style={{
                          padding: '0.24rem 0.7rem',
                          borderRadius: '999px',
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          backgroundColor: user.role === 'Collector' ? '#fef3c7' : user.role === 'Supervisor' ? '#dcfce7' : '#f1f5f9',
                          color: user.role === 'Collector' ? '#92400e' : user.role === 'Supervisor' ? '#15803d' : '#334155',
                        }}>
                          {user.role}
                        </span>
                      </td>

                      {/* Collector badge */}
                      <td style={{ padding: '0.95rem 1rem' }}>
                        {isCollector ? (
                          <span className="ecomate-users-mono" style={{
                            padding: '0.24rem 0.6rem',
                            borderRadius: '8px',
                            fontSize: '0.78rem',
                            fontWeight: 700,
                            backgroundColor: '#f8ee5b',
                            color: '#334155',
                          }}>
                            🏷️ {user.collector_id || 'COL-001'}
                          </span>
                        ) : (
                          <span style={{ color: '#94a3b8', fontSize: '0.85rem' }}>—</span>
                        )}
                      </td>

                      {/* Assigned truck */}
                      <td style={{ padding: '0.95rem 1rem' }}>
                        {isCollector ? (
                          <span className="ecomate-users-mono" style={{
                            padding: '0.24rem 0.65rem',
                            borderRadius: '8px',
                            fontSize: '0.78rem',
                            fontWeight: 700,
                            backgroundColor: '#f0fdf4',
                            color: '#15803d',
                            border: '1px solid #bbf7d0'
                          }}>
                            🚛 {user.truck_id || 'TRK-001'}
                          </span>
                        ) : (
                          <span style={{ color: '#94a3b8', fontSize: '0.85rem' }}>—</span>
                        )}
                      </td>

                      {/* Phone */}
                      <td className="ecomate-users-mono" style={{ padding: '0.95rem 1rem', fontSize: '0.82rem', color: '#334155' }}>
                        📞 {user.phone || '07X XXXXXXX'}
                      </td>

                      {/* Assigned tasks */}
                      <td style={{ padding: '0.95rem 1rem' }}>
                        {isCollector ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                            <span className="ecomate-users-mono" style={{
                              fontWeight: 800,
                              color: tasks.length > 0 ? '#f2935c' : '#64748b',
                              fontSize: '0.84rem'
                            }}>
                              {tasks.length} routes
                            </span>
                            {tasks.length > 0 && (
                              <span style={{ fontSize: '0.76rem', color: '#64748b' }}>
                                ({tasks[0].division})
                              </span>
                            )}
                          </div>
                        ) : (
                          <span style={{ color: '#94a3b8', fontSize: '0.85rem' }}>—</span>
                        )}
                      </td>

                      {/* Row actions */}
                      <td style={{ padding: '0.95rem 1.25rem', textAlign: 'right' }}>
                        <div style={{ display: 'flex', gap: '0.45rem', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                          {isCollector && (
                            <button
                              type="button"
                              onClick={() => handleOpenAssignModal(user)}
                              className="ecomate-users-green-btn"
                              title="Assign Route to this Collector"
                            >
                              <span>📋</span>
                              <span>Assign Task</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setUserModalMode('edit');
                              setEditingUserId(user.id);
                              setUserFormData({
                                name: user.name || '',
                                email: user.email || '',
                                password: '',
                                role: user.role || 'Collector',
                                phone: user.phone || '',
                                collector_id: user.collector_id || `COL-${String(Date.now()).slice(-4)}`,
                                truck_id: user.truck_id || 'TRK-001',
                              });
                              setIsUserModalOpen(true);
                            }}
                            className="ecomate-users-outline-btn"
                          >
                            <span>✏️</span>
                            <span>{t('edit')}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteUser(user)}
                            style={{
                              padding: '0.42rem 0.7rem',
                              borderRadius: '10px',
                              border: '1px solid #fecaca',
                              backgroundColor: '#fef2f2',
                              fontSize: '0.8rem',
                              fontWeight: 700,
                              color: '#eb2a0c',
                              cursor: 'pointer'
                            }}
                            title="Delete User"
                          >
                            🗑️Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Dark Supabase live sync footer card matching dashboard bottom card */}
      <div className="ecomate-users-sync-box">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <span
            style={{
              width: 24,
              height: 24,
              borderRadius: '7px',
              backgroundColor: '#22c55e',
              color: '#e38334',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 800,
              fontSize: '0.85rem'
            }}
          >
            ✓
          </span>
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: '#ffffff' }}>
              Supabase Personnel & Route Sync Active
            </div>
            <div style={{ fontSize: '0.78rem', color: 'rgba(203, 213, 225, 0.8)' }}>
              Collector accounts and assigned routes sync with Supabase and the field mobile app.
            </div>
          </div>
        </div>
        <div className="ecomate-users-mono" style={{ fontSize: '0.78rem', color: '#a3e635' }}>
          Last Synced: {lastSyncedTime} • Total: {realPersonnel.length}
        </div>
      </div>

      {/* Modal 1: Create or Edit User */}
      {isUserModalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(7, 25, 10, 0.52)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '1rem'
          }}
        >
          <div
            className="ecomate-users-card"
            style={{
              maxWidth: '520px',
              width: '100%',
              padding: '1.75rem',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.14)'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.2rem' }}>
              <h3 className="ecomate-users-heading" style={{ margin: 0, fontSize: '1.22rem', fontWeight: 800, color: '#0f172a' }}>
                {userModalMode === 'create' ? 'Create Personnel / Collector Account' : 'Edit User Account'}
              </h3>
              <button
                type="button"
                onClick={() => setIsUserModalOpen(false)}
                style={{ background: 'none', border: 'none', fontSize: '1.35rem', cursor: 'pointer', color: '#64748b' }}
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSaveUser} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>
                  Full Name *
                </label>
                <input
                  type="text"
                  value={userFormData.name}
                  onChange={(e) => setUserFormData({ ...userFormData, name: e.target.value })}
                  required
                  placeholder="e.g. Sunil Perera"
                  style={{ width: '100%', boxSizing: 'border-box', height: '38px', padding: '0 0.85rem', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '0.85rem' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div>
                  <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>
                    Email Address *
                  </label>
                  <input
                    type="email"
                    value={userFormData.email}
                    onChange={(e) => setUserFormData({ ...userFormData, email: e.target.value })}
                    required
                    disabled={userModalMode === 'edit'}
                    placeholder="collector@gampaha.lk"
                    style={{ width: '100%', boxSizing: 'border-box', height: '38px', padding: '0 0.85rem', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '0.85rem', backgroundColor: userModalMode === 'edit' ? '#f8fafc' : '#ffffff' }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>
                    Role
                  </label>
                  <select
                    value={userFormData.role}
                    onChange={(e) => setUserFormData({ ...userFormData, role: e.target.value })}
                    style={{ width: '100%', height: '38px', padding: '0 0.75rem', borderRadius: '10px', border: '1px solid #cbd5e1', backgroundColor: '#ffffff', fontSize: '0.85rem' }}
                  >
                    <option value="Collector">Collector</option>
                    <option value="Supervisor">Supervisor</option>
                    <option value="Citizen">Citizen</option>
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div>
                  <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>
                    Phone Number
                  </label>
                  <input
                    type="text"
                    value={userFormData.phone}
                    onChange={(e) => setUserFormData({ ...userFormData, phone: e.target.value })}
                    placeholder="0771234567"
                    style={{ width: '100%', boxSizing: 'border-box', height: '38px', padding: '0 0.85rem', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '0.85rem' }}
                  />
                </div>

                {userModalMode === 'create' && (
                  <div>
                    <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>
                      Initial Password
                    </label>
                    <input
                      type="text"
                      value={userFormData.password}
                      onChange={(e) => setUserFormData({ ...userFormData, password: e.target.value })}
                      placeholder="col1234"
                      style={{ width: '100%', boxSizing: 'border-box', height: '38px', padding: '0 0.85rem', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '0.85rem' }}
                    />
                  </div>
                )}
              </div>

              {userFormData.role === 'Collector' && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  <div>
                    <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>
                      Collector Badge ID
                    </label>
                    <input
                      type="text"
                      value={userFormData.collector_id}
                      onChange={(e) => setUserFormData({ ...userFormData, collector_id: e.target.value })}
                      style={{ width: '100%', boxSizing: 'border-box', height: '38px', padding: '0 0.85rem', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '0.85rem' }}
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>
                      Assigned Truck
                    </label>
                    <select
                      value={userFormData.truck_id}
                      onChange={(e) => setUserFormData({ ...userFormData, truck_id: e.target.value })}
                      style={{ width: '100%', height: '38px', padding: '0 0.75rem', borderRadius: '10px', border: '1px solid #cbd5e1', backgroundColor: '#ffffff', fontSize: '0.85rem' }}
                    >
                      {TRUCKS.map(tr => <option key={tr} value={tr}>{tr}</option>)}
                    </select>
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem', marginTop: '0.6rem' }}>
                <button type="button" className="ecomate-users-outline-btn" onClick={() => setIsUserModalOpen(false)}>
                  {t('cancel')}
                </button>
                <button type="submit" className="ecomate-users-green-btn" disabled={isSubmitting}>
                  {isSubmitting ? 'Saving...' : userModalMode === 'create' ? 'Create Account' : t('save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: Assign Collection Route / Task to Collector */}
      {isAssignModalOpen && selectedCollector && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(7, 25, 10, 0.52)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '1rem'
          }}
        >
          <div
            className="ecomate-users-card"
            style={{
              maxWidth: '520px',
              width: '100%',
              padding: '1.75rem',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.14)'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.15rem' }}>
              <div>
                <h3 className="ecomate-users-heading" style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800, color: '#0f172a' }}>
                  Assign Collection Route
                </h3>
                <p style={{ margin: '3px 0 0', fontSize: '0.82rem', color: '#15803d', fontWeight: 600 }}>
                  Collector: {selectedCollector.name} ({selectedCollector.collector_id || 'COL'})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsAssignModalOpen(false)}
                style={{ background: 'none', border: 'none', fontSize: '1.35rem', cursor: 'pointer', color: '#64748b' }}
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSaveTaskAssignment} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div>
                  <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>
                    Collection Date
                  </label>
                  <input
                    type="date"
                    value={assignFormData.date}
                    onChange={(e) => setAssignFormData({ ...assignFormData, date: e.target.value })}
                    required
                    style={{ width: '100%', boxSizing: 'border-box', height: '38px', padding: '0 0.75rem', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '0.85rem' }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>
                    Municipal Division
                  </label>
                  <select
                    value={assignFormData.division}
                    onChange={(e) => setAssignFormData({ ...assignFormData, division: e.target.value })}
                    style={{ width: '100%', height: '38px', padding: '0 0.75rem', borderRadius: '10px', border: '1px solid #cbd5e1', backgroundColor: '#ffffff', fontSize: '0.85rem' }}
                  >
                    {DIVISIONS.map(div => <option key={div} value={div}>{div}</option>)}
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div>
                  <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>
                    Waste Type
                  </label>
                  <select
                    value={assignFormData.waste_type}
                    onChange={(e) => setAssignFormData({ ...assignFormData, waste_type: e.target.value })}
                    style={{ width: '100%', height: '38px', padding: '0 0.75rem', borderRadius: '10px', border: '1px solid #cbd5e1', backgroundColor: '#ffffff', fontSize: '0.85rem' }}
                  >
                    {WASTE_TYPES.map(w => <option key={w} value={w}>{w}</option>)}
                  </select>
                </div>

                <div>
                  <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>
                    Truck
                  </label>
                  <select
                    value={assignFormData.truck}
                    onChange={(e) => setAssignFormData({ ...assignFormData, truck: e.target.value })}
                    style={{ width: '100%', height: '38px', padding: '0 0.75rem', borderRadius: '10px', border: '1px solid #cbd5e1', backgroundColor: '#ffffff', fontSize: '0.85rem' }}
                  >
                    {TRUCKS.map(tr => <option key={tr} value={tr}>{tr}</option>)}
                  </select>
                </div>
              </div>

              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>
                  Time Slot
                </label>
                <input
                  type="text"
                  value={assignFormData.time_slot}
                  onChange={(e) => setAssignFormData({ ...assignFormData, time_slot: e.target.value })}
                  style={{ width: '100%', boxSizing: 'border-box', height: '38px', padding: '0 0.85rem', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '0.85rem' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem', marginTop: '0.6rem' }}>
                <button type="button" className="ecomate-users-outline-btn" onClick={() => setIsAssignModalOpen(false)}>
                  {t('cancel')}
                </button>
                <button type="submit" className="ecomate-users-green-btn" disabled={isSubmitting}>
                  {isSubmitting ? 'Assigning...' : 'Assign Route'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default UserManagement;