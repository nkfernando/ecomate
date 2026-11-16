import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase, authAdminClient } from '../supabaseClient';

const DIVISIONS = [
  'Gampaha North',
  'Gampaha South',
  'Gampaha East',
  'Gampaha West',
  'Miriswatta',
  'Yakkala'
];

const WASTE_TYPES = [
  'Organic Waste',
  'Plastic & Polythene',
  'Paper & Cardboard',
  'Glass & Metal',
  'General Waste'
];

const TRUCKS = ['TRK-001', 'TRK-002', 'TRK-003', 'TRK-004'];

const UserManagement = () => {
  const { t } = useTranslation();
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

  // Modal 1: Create / Edit User Modal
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

  // Modal 2: Assign Task Modal for Collector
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

  // Fetch Users from Supabase (Real database only, mock users and Admin excluded)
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
        // Exclude admin accounts and any residual mock records
        const realUsers = data.filter(u => 
          u.role?.toLowerCase() !== 'admin' &&
          !u.email?.toLowerCase().includes('admin@') &&
          !u.id?.toString().startsWith('usr-')
        );
        setUsers(realUsers);
        localStorage.setItem('ecomate_users', JSON.stringify(realUsers));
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

  // Compute collector tasks count
  const getCollectorTasks = (collector) => {
    if (!collector) return [];
    return schedules.filter(s => {
      const matchName = s.collector && s.collector.toLowerCase().includes(collector.name.toLowerCase());
      const matchId = s.collector_id && s.collector_id === collector.id;
      return matchName || matchId;
    });
  };

  // Filtered Users (Admin and mock users are never shown)
  const filteredUsers = useMemo(() => {
    return users.filter(u => {
      // Exclude Admin accounts and mock entries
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

  // Handle Create or Edit User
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

        // 1. Try to register user in Supabase Auth (using non-session-persisting admin client)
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
          // If already in public.users, update the record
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
          // New insert - Tier 1: Try full payload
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

          // Tier 2: Column error fallback (e.g. truck_id, password, or status column not yet added to table)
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

          // Tier 3: Collector ID unique constraint collision or error fallback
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
              // Try completely without collector_id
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

        // Check final result
        if (dbError) {
          console.error('Final Supabase insert error:', dbError);
          setAlertBanner({
            type: 'error',
            message: `Database Save Failed: ${dbError.message} (Code: ${dbError.code || 'UNKNOWN'}). If this is a table structure or RLS issue, run the updated SQL in supabase/schema.sql in Supabase SQL editor.`
          });
          setIsSubmitting(false);
          return;
        }

        // Successfully inserted to Supabase!
        const record = insertedData || { ...payload, id: `usr-${Date.now()}` };
        const updated = [record, ...users.filter(u => u.email !== emailTrimmed)];
        setUsers(updated);
        localStorage.setItem('ecomate_users', JSON.stringify(updated));

        setAlertBanner({
          type: 'success',
          message: `Collector "${payload.name}" successfully created in database! Mobile login ready with email "${payload.email}".`
        });
        setIsUserModalOpen(false);

        // Fetch fresh list from Supabase
        await fetchUsers();
      } else {
        // Edit Mode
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

  // Open Assign Task Modal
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

  // Save Task Assignment to Schedules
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
      // 1. Insert into schedules table
      let { data, error } = await supabase
        .from('schedules')
        .insert([schedulePayload])
        .select();

      // If failed due to collector_id foreign key constraint, retry without collector_id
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

      // 2. Dispatch in-app notification to collector and citizens
      try {
        await supabase.from('notifications').insert([{
          title: `New Route Assigned: ${assignFormData.division}`,
          message: `Collector ${selectedCollector.name} assigned to ${assignFormData.division} (${assignFormData.waste_type}) on ${assignFormData.date}. Truck: ${assignFormData.truck}.`,
          type: 'schedule',
          is_read: false,
        }]);
      } catch (_) {}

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

  // Delete User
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
        setAlertBanner({ type: 'success', message: `User "${user.name}" deleted from database.` });
        fetchUsers();
      }
    } catch (err) {
      console.warn('Error deleting user:', err);
    }
  };

  // Collector and personnel statistics (excluding admin and mock records)
  const realPersonnel = users.filter(u => 
    u.role?.toLowerCase() !== 'admin' && 
    !u.email?.toLowerCase().includes('admin@') &&
    !u.id?.toString().startsWith('usr-')
  );
  const collectorCount = realPersonnel.filter(u => u.role?.toLowerCase() === 'collector').length;
  const supervisorCount = realPersonnel.filter(u => u.role?.toLowerCase() === 'supervisor').length;
  const citizenCount = realPersonnel.filter(u => u.role?.toLowerCase() === 'citizen').length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Alert Banner */}
      {alertBanner && (
        <div style={{
          padding: '1rem 1.25rem',
          borderRadius: '12px',
          backgroundColor: alertBanner.type === 'success' ? '#ecfdf5' : '#fef2f2',
          border: `1px solid ${alertBanner.type === 'success' ? '#a7f3d0' : '#fecaca'}`,
          color: alertBanner.type === 'success' ? '#065f46' : '#991b1b',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          fontWeight: 600,
          fontSize: '0.95rem'
        }}>
          <div>
            <span style={{ marginRight: '8px' }}>{alertBanner.type === 'success' ? '✅' : '⚠️'}</span>
            {alertBanner.message}
          </div>
          <button
            onClick={() => setAlertBanner(null)}
            style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.2rem', color: 'inherit' }}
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
              <span style={{ fontSize: '1.4rem' }}>👥</span>
              <h2 style={{ margin: 0, fontSize: '1.6rem', color: '#0f172a' }}>
                {t('manage_users')} & Collector Operations
              </h2>
            </div>
            <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              Create collector accounts with truck assignments, allocate daily collection tasks, and monitor personnel
            </p>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <button 
              className="btn btn-outline" 
              onClick={() => { fetchUsers(); fetchSchedules(); }}
              disabled={loading}
              style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
            >
              <span>🔄</span> Refresh
            </button>
            <button 
              className="btn btn-primary"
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
              style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
            >
              <span>➕</span> Create Collector Account
            </button>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
        <div className="card glass" style={{ padding: '1.25rem', borderLeft: '4px solid #10b981' }}>
          <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', fontWeight: 600 }}>Total Personnel</div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#0f172a', marginTop: '4px' }}>{realPersonnel.length}</div>
        </div>
        <div className="card glass" style={{ padding: '1.25rem', borderLeft: '4px solid #f59e0b' }}>
          <div style={{ fontSize: '0.85rem', color: '#b45309', fontWeight: 600 }}>Active Collectors</div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#b45309', marginTop: '4px' }}>{collectorCount}</div>
        </div>
        <div className="card glass" style={{ padding: '1.25rem', borderLeft: '4px solid #3b82f6' }}>
          <div style={{ fontSize: '0.85rem', color: '#1e40af', fontWeight: 600 }}>Supervisors</div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#1e40af', marginTop: '4px' }}>{supervisorCount}</div>
        </div>
        <div className="card glass" style={{ padding: '1.25rem', borderLeft: '4px solid #8b5cf6' }}>
          <div style={{ fontSize: '0.85rem', color: '#5b21b6', fontWeight: 600 }}>Registered Citizens</div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#5b21b6', marginTop: '4px' }}>{citizenCount}</div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="card glass" style={{ padding: '1rem 1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          {['All', 'Collector', 'Supervisor', 'Citizen'].map(r => (
            <button
              key={r}
              onClick={() => setRoleFilter(r)}
              className={roleFilter === r ? 'btn btn-primary' : 'btn btn-outline'}
              style={{ padding: '0.45rem 0.9rem', fontSize: '0.85rem', borderRadius: '20px' }}
            >
              {r === 'All' ? 'All Roles' : `${r}s`}
            </button>
          ))}
        </div>

        <div style={{ minWidth: '260px' }}>
          <input
            type="text"
            placeholder="Search by name, email, phone, badge..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              width: '100%',
              padding: '0.55rem 1rem',
              borderRadius: '20px',
              border: '1px solid var(--border)',
              background: 'white',
              fontSize: '0.9rem'
            }}
          />
        </div>
      </div>

      {/* Users & Collectors Table */}
      <div className="card glass" style={{ padding: '0', overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '850px' }}>
            <thead>
              <tr style={{ background: '#f8fafc', borderBottom: '2px solid var(--border)', color: 'var(--text-muted)', fontSize: '0.85rem', textTransform: 'uppercase' }}>
                <th style={{ padding: '1rem 1.25rem' }}>Personnel</th>
                <th style={{ padding: '1rem' }}>Role</th>
                <th style={{ padding: '1rem' }}>Collector Badge</th>
                <th style={{ padding: '1rem' }}>Assigned Truck</th>
                <th style={{ padding: '1rem' }}>Contact Info</th>
                <th style={{ padding: '1rem' }}>Assigned Tasks</th>
                <th style={{ padding: '1rem 1.25rem', textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan="7" style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                    No personnel found matching the selected filters.
                  </td>
                </tr>
              ) : (
                filteredUsers.map(user => {
                  const tasks = getCollectorTasks(user);
                  const isCollector = user.role === 'Collector';

                  return (
                    <tr key={user.id || user.email} style={{ borderBottom: '1px solid var(--border)', transition: 'background 0.2s' }}>
                      {/* Name & Avatar */}
                      <td style={{ padding: '1rem 1.25rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                          <div style={{
                            width: '40px',
                            height: '40px',
                            borderRadius: '50%',
                            background: isCollector ? 'linear-gradient(135deg, #10b981, #0d7c4d)' : '#64748b',
                            color: 'white',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: 800,
                            fontSize: '1rem'
                          }}>
                            {user.name ? user.name[0].toUpperCase() : 'U'}
                          </div>
                          <div>
                            <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.95rem' }}>
                              {user.name}
                            </div>
                            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                              {user.email}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Role Pill */}
                      <td style={{ padding: '1rem' }}>
                        <span style={{
                          padding: '0.3rem 0.75rem',
                          borderRadius: '999px',
                          fontSize: '0.8rem',
                          fontWeight: 700,
                          backgroundColor: user.role === 'Collector' ? '#fef3c7' : user.role === 'Supervisor' ? '#dbeafe' : user.role === 'Admin' ? '#fee2e2' : '#d1fae5',
                          color: user.role === 'Collector' ? '#92400e' : user.role === 'Supervisor' ? '#1e40af' : user.role === 'Admin' ? '#991b1b' : '#065f46',
                        }}>
                          {user.role}
                        </span>
                      </td>

                      {/* Collector Badge */}
                      <td style={{ padding: '1rem' }}>
                        {isCollector ? (
                          <span style={{
                            padding: '0.25rem 0.6rem',
                            borderRadius: '8px',
                            fontSize: '0.8rem',
                            fontWeight: 700,
                            backgroundColor: '#e2e8f0',
                            color: '#334155',
                          }}>
                            🏷️ {user.collector_id || 'COL-001'}
                          </span>
                        ) : (
                          <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>—</span>
                        )}
                      </td>

                      {/* Assigned Truck */}
                      <td style={{ padding: '1rem' }}>
                        {isCollector ? (
                          <span style={{
                            padding: '0.25rem 0.6rem',
                            borderRadius: '8px',
                            fontSize: '0.8rem',
                            fontWeight: 700,
                            backgroundColor: '#ecfdf5',
                            color: '#065f46',
                            border: '1px solid #a7f3d0'
                          }}>
                            🚛 {user.truck_id || 'TRK-001'}
                          </span>
                        ) : (
                          <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>—</span>
                        )}
                      </td>

                      {/* Phone */}
                      <td style={{ padding: '1rem', fontSize: '0.85rem', color: '#334155' }}>
                        📞 {user.phone || '07X XXXXXXX'}
                      </td>

                      {/* Tasks count */}
                      <td style={{ padding: '1rem' }}>
                        {isCollector ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span style={{
                              fontWeight: 800,
                              color: tasks.length > 0 ? '#10b981' : 'var(--text-muted)',
                              fontSize: '0.9rem'
                            }}>
                              {tasks.length} routes
                            </span>
                            {tasks.length > 0 && (
                              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                ({tasks[0].division})
                              </span>
                            )}
                          </div>
                        ) : (
                          <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>—</span>
                        )}
                      </td>

                      {/* Actions */}
                      <td style={{ padding: '1rem 1.25rem', textAlign: 'right' }}>
                        <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                          {isCollector && (
                            <button
                              onClick={() => handleOpenAssignModal(user)}
                              className="btn btn-primary"
                              style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem', borderRadius: '8px' }}
                              title="Assign Route to this Collector"
                            >
                              📋 Assign Task
                            </button>
                          )}
                          <button
                            onClick={() => {
                              setUserModalMode('edit');
                              setEditingUserId(user.id);
                              setUserFormData({
                                name: user.name || '',
                                email: user.email || '',
                                password: user.password || 'col1234',
                                role: user.role || 'Collector',
                                phone: user.phone || '',
                                collector_id: user.collector_id || 'COL-001',
                                truck_id: user.truck_id || 'TRK-001',
                              });
                              setIsUserModalOpen(true);
                            }}
                            className="btn btn-outline"
                            style={{ padding: '0.35rem 0.65rem', fontSize: '0.8rem', borderRadius: '8px' }}
                          >
                            ✏️ Edit
                          </button>
                          <button
                            onClick={() => handleDeleteUser(user)}
                            className="btn btn-outline"
                            style={{ padding: '0.35rem 0.65rem', fontSize: '0.8rem', borderRadius: '8px', color: '#ef4444', borderColor: '#ef4444' }}
                          >
                            🗑️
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

      {/* MODAL 1: Create / Edit User Modal */}
      {isUserModalOpen && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(15, 23, 42, 0.65)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          padding: '1rem'
        }}>
          <div className="card glass" style={{
            background: 'white',
            width: '100%',
            maxWidth: '540px',
            borderRadius: '20px',
            padding: '2rem',
            maxHeight: '90vh',
            overflowY: 'auto'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '1.4rem' }}>{userFormData.role === 'Collector' ? '🚛' : '👤'}</span>
                <h3 style={{ margin: 0, fontSize: '1.3rem', color: '#0f172a' }}>
                  {userModalMode === 'create' ? 'Create Collector / User Account' : 'Edit User Account'}
                </h3>
              </div>
              <button 
                onClick={() => setIsUserModalOpen(false)}
                style={{ background: 'none', border: 'none', fontSize: '1.4rem', cursor: 'pointer', color: '#64748b' }}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveUser} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, marginBottom: '4px', color: '#334155' }}>
                  Role *
                </label>
                <select
                  value={userFormData.role}
                  onChange={(e) => setUserFormData({ ...userFormData, role: e.target.value })}
                  style={{ width: '100%', padding: '0.65rem 1rem', borderRadius: '10px', border: '1px solid var(--border)' }}
                >
                  <option value="Collector">Collector (Mobile Truck Driver)</option>
                  <option value="Supervisor">Supervisor</option>
                  <option value="Citizen">Citizen</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, marginBottom: '4px', color: '#334155' }}>
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Kamal Perera"
                  value={userFormData.name}
                  onChange={(e) => setUserFormData({ ...userFormData, name: e.target.value })}
                  style={{ width: '100%', padding: '0.65rem 1rem', borderRadius: '10px', border: '1px solid var(--border)' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, marginBottom: '4px', color: '#334155' }}>
                  Email Address (App Login ID) *
                </label>
                <input
                  type="email"
                  required
                  disabled={userModalMode === 'edit'}
                  placeholder="e.g. kamal@ecomate.com"
                  value={userFormData.email}
                  onChange={(e) => setUserFormData({ ...userFormData, email: e.target.value })}
                  style={{ width: '100%', padding: '0.65rem 1rem', borderRadius: '10px', border: '1px solid var(--border)' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, marginBottom: '4px', color: '#334155' }}>
                  Login Password *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. col1234"
                  value={userFormData.password}
                  onChange={(e) => setUserFormData({ ...userFormData, password: e.target.value })}
                  style={{ width: '100%', padding: '0.65rem 1rem', borderRadius: '10px', border: '1px solid var(--border)' }}
                />
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>The collector will use this password to sign into the mobile app.</span>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, marginBottom: '4px', color: '#334155' }}>
                  Phone Number
                </label>
                <input
                  type="text"
                  placeholder="07X XXXXXXX"
                  value={userFormData.phone}
                  onChange={(e) => setUserFormData({ ...userFormData, phone: e.target.value })}
                  style={{ width: '100%', padding: '0.65rem 1rem', borderRadius: '10px', border: '1px solid var(--border)' }}
                />
              </div>

              {userFormData.role === 'Collector' && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', background: '#f8fafc', padding: '1rem', borderRadius: '12px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, marginBottom: '4px', color: '#334155' }}>
                      Collector Badge ID
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. COL-003"
                      value={userFormData.collector_id}
                      onChange={(e) => setUserFormData({ ...userFormData, collector_id: e.target.value })}
                      style={{ width: '100%', padding: '0.65rem 1rem', borderRadius: '10px', border: '1px solid var(--border)', background: 'white' }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, marginBottom: '4px', color: '#334155' }}>
                      Assigned Truck
                    </label>
                    <select
                      value={userFormData.truck_id}
                      onChange={(e) => setUserFormData({ ...userFormData, truck_id: e.target.value })}
                      style={{ width: '100%', padding: '0.65rem 1rem', borderRadius: '10px', border: '1px solid var(--border)', background: 'white' }}
                    >
                      {TRUCKS.map(trk => (
                        <option key={trk} value={trk}>{trk}</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end', marginTop: '1rem' }}>
                <button
                  type="button"
                  onClick={() => setIsUserModalOpen(false)}
                  className="btn btn-outline"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="btn btn-primary"
                >
                  {isSubmitting ? 'Saving...' : userModalMode === 'create' ? 'Create Account' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Assign Task / Route to Collector Modal */}
      {isAssignModalOpen && selectedCollector && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(15, 23, 42, 0.65)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          padding: '1rem'
        }}>
          <div className="card glass" style={{
            background: 'white',
            width: '100%',
            maxWidth: '540px',
            borderRadius: '20px',
            padding: '2rem',
            maxHeight: '90vh',
            overflowY: 'auto'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '1.4rem' }}>📋</span>
                <h3 style={{ margin: 0, fontSize: '1.3rem', color: '#0f172a' }}>
                  Assign Collection Task
                </h3>
              </div>
              <button 
                onClick={() => setIsAssignModalOpen(false)}
                style={{ background: 'none', border: 'none', fontSize: '1.4rem', cursor: 'pointer', color: '#64748b' }}
              >
                ✕
              </button>
            </div>

            {/* Collector Banner */}
            <div style={{
              padding: '1rem',
              borderRadius: '14px',
              backgroundColor: '#ecfdf5',
              border: '1px solid #a7f3d0',
              marginBottom: '1.25rem',
              display: 'flex',
              alignItems: 'center',
              gap: '12px'
            }}>
              <div style={{
                width: '44px',
                height: '44px',
                borderRadius: '50%',
                backgroundColor: '#10b981',
                color: 'white',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 800,
                fontSize: '1.1rem'
              }}>
                {selectedCollector.name ? selectedCollector.name[0].toUpperCase() : 'C'}
              </div>
              <div>
                <div style={{ fontWeight: 800, color: '#065f46', fontSize: '1rem' }}>
                  {selectedCollector.name}
                </div>
                <div style={{ fontSize: '0.8rem', color: '#047857' }}>
                  Badge: {selectedCollector.collector_id || 'COL-001'} • Default Truck: {selectedCollector.truck_id || 'TRK-001'}
                </div>
              </div>
            </div>

            <form onSubmit={handleSaveTaskAssignment} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, marginBottom: '4px', color: '#334155' }}>
                  Collection Date *
                </label>
                <input
                  type="date"
                  required
                  value={assignFormData.date}
                  onChange={(e) => setAssignFormData({ ...assignFormData, date: e.target.value })}
                  style={{ width: '100%', padding: '0.65rem 1rem', borderRadius: '10px', border: '1px solid var(--border)' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, marginBottom: '4px', color: '#334155' }}>
                  Assigned Route / Division *
                </label>
                <select
                  value={assignFormData.division}
                  onChange={(e) => setAssignFormData({ ...assignFormData, division: e.target.value })}
                  style={{ width: '100%', padding: '0.65rem 1rem', borderRadius: '10px', border: '1px solid var(--border)' }}
                >
                  {DIVISIONS.map(div => (
                    <option key={div} value={div}>{div}</option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, marginBottom: '4px', color: '#334155' }}>
                    Assigned Truck *
                  </label>
                  <select
                    value={assignFormData.truck}
                    onChange={(e) => setAssignFormData({ ...assignFormData, truck: e.target.value })}
                    style={{ width: '100%', padding: '0.65rem 1rem', borderRadius: '10px', border: '1px solid var(--border)' }}
                  >
                    {TRUCKS.map(trk => (
                      <option key={trk} value={trk}>{trk}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, marginBottom: '4px', color: '#334155' }}>
                    Waste Category *
                  </label>
                  <select
                    value={assignFormData.waste_type}
                    onChange={(e) => setAssignFormData({ ...assignFormData, waste_type: e.target.value })}
                    style={{ width: '100%', padding: '0.65rem 1rem', borderRadius: '10px', border: '1px solid var(--border)' }}
                  >
                    {WASTE_TYPES.map(wt => (
                      <option key={wt} value={wt}>{wt}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, marginBottom: '4px', color: '#334155' }}>
                  Collection Shift Hours
                </label>
                <select
                  value={assignFormData.time_slot}
                  onChange={(e) => setAssignFormData({ ...assignFormData, time_slot: e.target.value })}
                  style={{ width: '100%', padding: '0.65rem 1rem', borderRadius: '10px', border: '1px solid var(--border)' }}
                >
                  <option value="07:30 AM - 10:30 AM">Morning Shift (07:30 AM - 10:30 AM)</option>
                  <option value="10:30 AM - 01:30 PM">Midday Shift (10:30 AM - 01:30 PM)</option>
                  <option value="02:00 PM - 05:00 PM">Afternoon Shift (02:00 PM - 05:00 PM)</option>
                </select>
              </div>

              <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end', marginTop: '1rem' }}>
                <button
                  type="button"
                  onClick={() => setIsAssignModalOpen(false)}
                  className="btn btn-outline"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="btn btn-primary"
                >
                  {isSubmitting ? 'Assigning...' : 'Assign Task'}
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
