import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../supabaseClient';

const DIVISIONS = [
  'Gampaha North',
  'Gampaha South',
  'Gampaha East',
  'Gampaha West',
  'Miriswatta',
  'Yakkala'
];

const WASTE_TYPES = [
  { label: 'Organic Waste', color: '#10b981' },
  { label: 'Plastic & Polythene', color: '#3b82f6' },
  { label: 'Paper & Cardboard', color: '#f59e0b' },
  { label: 'Glass & Metal', color: '#8b5cf6' },
  { label: 'General Waste', color: '#64748b' }
];

const TRUCKS = ['TRK-001', 'TRK-002', 'TRK-003', 'TRK-004'];
const COLLECTORS = ['Kamal Perera', 'Nimal Silva', 'Sunil Shantha', 'Chaminda Bandara'];
const STATUSES = ['Scheduled', 'In Progress', 'Completed', 'Cancelled'];

const Scheduling = () => {
  const { t, i18n } = useTranslation();

  // Schedules state (real user data only, mock data removed)
  const [schedules, setSchedules] = useState(() => {
    try {
      const saved = localStorage.getItem('ecomate_schedules');
      if (saved) {
        const parsed = JSON.parse(saved);
        return parsed.filter(s => !s.id?.startsWith('sch-10'));
      }
    } catch (_) {}
    return [];
  });

  // Calendar Date State (selected date and viewed month)
  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [currentYear, setCurrentYear] = useState(() => new Date().getFullYear());
  const [currentMonth, setCurrentMonth] = useState(() => new Date().getMonth()); // 0-indexed

  // Filters & Views
  const [viewMode, setViewMode] = useState('calendar'); // 'calendar' or 'table'
  const [filterDivision, setFilterDivision] = useState('All');
  const [filterWasteType, setFilterWasteType] = useState('All');
  const [filterStatus, setFilterStatus] = useState('All');

  // Sync / Notification State
  const [isSyncing, setIsSyncing] = useState(false);
  const [dbStatusMsg, setDbStatusMsg] = useState('Connected to Supabase');
  const [lastSyncedTime, setLastSyncedTime] = useState(new Date().toLocaleTimeString());
  const [alertBanner, setAlertBanner] = useState(null);

  // Modal State (Add / Edit)
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState('create'); // 'create' or 'edit'
  const [editingId, setEditingId] = useState(null);
  const [collectorOptions, setCollectorOptions] = useState([]);

  // Fetch dynamic collectors from database
  useEffect(() => {
    const loadCollectors = async () => {
      try {
        const { data, error } = await supabase
          .from('users')
          .select('name')
          .ilike('role', 'Collector');
        if (!error && data && data.length > 0) {
          const names = data.map(u => u.name).filter(Boolean);
          if (names.length > 0) {
            setCollectorOptions(names);
          }
        }
      } catch (_) {}
    };
    loadCollectors();
  }, []);
  const [formData, setFormData] = useState({
    division: 'Gampaha North',
    date: todayStr,
    time_slot: '07:30 AM - 10:30 AM',
    waste_type: 'Organic Waste',
    truck: 'TRK-001',
    collector: 'Kamal Perera',
    status: 'Scheduled'
  });

  // Delete Confirm Modal
  const [deleteId, setDeleteId] = useState(null);

  // Save to localStorage whenever schedules change
  useEffect(() => {
    try {
      localStorage.setItem('ecomate_schedules', JSON.stringify(schedules));
    } catch (_) {}
  }, [schedules]);

  // Fetch from Supabase
  const fetchSchedulesFromDb = async () => {
    setIsSyncing(true);
    try {
      // Avoid ordering on 'date' column in case the database column is named 'schedule_date'
      const { data, error } = await supabase
        .from('schedules')
        .select('*');

      if (error) {
        console.warn('Database fetch note:', error.message);
        setDbStatusMsg(`Database Sync Note: ${error.message}`);
      } else if (data) {
        // Normalize rows so both date and schedule_date, truck and truck_id work seamlessly
        const normalized = data.map(item => {
          let cleanDate = item.date || item.schedule_date || '';
          if (typeof cleanDate === 'string' && cleanDate.includes('T')) {
            cleanDate = cleanDate.split('T')[0];
          } else if (typeof cleanDate === 'string' && cleanDate.includes(' ')) {
            cleanDate = cleanDate.split(' ')[0];
          }

          return {
            id: item.id?.toString() || ('sch-' + Math.random().toString(36).substr(2, 9)),
            division: item.division || 'Gampaha North',
            date: cleanDate.trim(),
            time_slot: item.time_slot || item.time || '07:30 AM - 10:30 AM',
            waste_type: item.waste_type || 'Organic Waste',
            truck: item.truck || item.truck_id || 'TRK-001',
            collector: item.collector || 'Kamal Perera',
            status: item.status || 'Scheduled'
          };
        });

        // Filter and sort ascending by date
        const realData = normalized.filter(s => !s.id?.startsWith('sch-10'));
        realData.sort((a, b) => (a.date || '').localeCompare(b.date || ''));

        setSchedules(realData);
        localStorage.setItem('ecomate_schedules', JSON.stringify(realData));
        setDbStatusMsg('Supabase Synced (public.schedules)');
        setLastSyncedTime(new Date().toLocaleTimeString());
      }
    } catch (err) {
      console.warn('Database sync exception:', err);
      setDbStatusMsg('Local Storage Mode');
    } finally {
      setIsSyncing(false);
    }
  };

  // Initial fetch and Realtime subscription
  useEffect(() => {
    fetchSchedulesFromDb();

    // Subscribe to realtime updates on 'schedules'
    let subscription = null;
    try {
      subscription = supabase
        .channel('public:schedules')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'schedules' }, (payload) => {
          setAlertBanner({
            type: 'info',
            text: `Database Update: ${payload.eventType} event detected! Updating schedules...`
          });
          setTimeout(() => setAlertBanner(null), 4000);
          fetchSchedulesFromDb();
        })
        .subscribe();
    } catch (_) {}

    return () => {
      if (subscription) {
        try {
          supabase.removeChannel(subscription);
        } catch (_) {}
      }
    };
  }, []);

  // Calendar calculations
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const firstDayOfWeek = new Date(currentYear, currentMonth, 1).getDay(); // 0 is Sunday
  // Adjust Monday-first index: Monday = 0, Sunday = 6
  const startOffset = (firstDayOfWeek + 6) % 7;

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const handlePrevMonth = () => {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear(prev => prev - 1);
    } else {
      setCurrentMonth(prev => prev - 1);
    }
  };

  const handleNextMonth = () => {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear(prev => prev + 1);
    } else {
      setCurrentMonth(prev => prev + 1);
    }
  };

  const handleJumpToToday = () => {
    const now = new Date();
    setCurrentYear(now.getFullYear());
    setCurrentMonth(now.getMonth());
    setSelectedDate(todayStr);
  };

  // Group schedules by date for easy calendar lookup
  const schedulesByDate = useMemo(() => {
    const map = {};
    schedules.forEach(item => {
      if (!map[item.date]) map[item.date] = [];
      map[item.date].push(item);
    });
    return map;
  }, [schedules]);

  // Filtered schedules for Display
  const filteredSchedules = useMemo(() => {
    return schedules.filter(item => {
      // In calendar mode, if a date is selected, match the selected date (unless All Dates clicked)
      if (viewMode === 'calendar' && selectedDate) {
        if (item.date !== selectedDate) return false;
      }
      if (filterDivision !== 'All' && item.division !== filterDivision) return false;
      if (filterWasteType !== 'All' && item.waste_type !== filterWasteType) return false;
      if (filterStatus !== 'All' && item.status !== filterStatus) return false;
      return true;
    });
  }, [schedules, viewMode, selectedDate, filterDivision, filterWasteType, filterStatus]);

  // Open Create Modal
  const openCreateModal = (targetDate) => {
    setModalMode('create');
    setEditingId(null);
    setFormData({
      division: filterDivision !== 'All' ? filterDivision : 'Gampaha North',
      date: targetDate || selectedDate || todayStr,
      time_slot: '07:30 AM - 10:30 AM',
      waste_type: 'Organic Waste',
      truck: 'TRK-001',
      collector: 'Kamal Perera',
      status: 'Scheduled'
    });
    setIsModalOpen(true);
  };

  // Open Edit Modal
  const openEditModal = (schedule) => {
    setModalMode('edit');
    setEditingId(schedule.id);
    setFormData({
      division: schedule.division,
      date: schedule.date,
      time_slot: schedule.time_slot || '08:00 AM - 11:30 AM',
      waste_type: schedule.waste_type || 'General Waste',
      truck: schedule.truck || 'TRK-001',
      collector: schedule.collector || 'Kamal Perera',
      status: schedule.status || 'Scheduled'
    });
    setIsModalOpen(true);
  };

  // Handle Form Submit (Add or Edit)
  const handleSubmitForm = async (e) => {
    e.preventDefault();
    if (!formData.division || !formData.date) return;

    if (modalMode === 'create') {
      const newId = 'sch-' + Date.now();
      const newRecord = {
        id: newId,
        ...formData
      };

      // Optimistic state update
      setSchedules(prev => [newRecord, ...prev]);
      setSelectedDate(formData.date);

      // Prepare comprehensive payload compatible with both date/schedule_date and truck/truck_id
      const comprehensivePayload = {
        division: formData.division,
        date: formData.date,
        schedule_date: formData.date,
        time_slot: formData.time_slot || '07:30 AM - 10:30 AM',
        waste_type: formData.waste_type || 'Organic Waste',
        truck: formData.truck || 'TRK-001',
        truck_id: formData.truck || 'TRK-001',
        collector: formData.collector || 'Kamal Perera',
        status: formData.status || 'Scheduled'
      };

      try {
        let { error } = await supabase.from('schedules').insert([comprehensivePayload]);

        // If insert failed due to column mismatch (e.g. legacy schema cache), attempt legacy fallback
        if (error && (error.message?.includes('column') || error.code === 'PGRST204')) {
          console.warn('Full payload insert failed, trying legacy schema fallback...', error);
          const legacyPayload = {
            division: formData.division,
            schedule_date: formData.date,
            truck_id: formData.truck || 'TRK-001'
          };
          const fallbackRes = await supabase.from('schedules').insert([legacyPayload]);
          error = fallbackRes.error;
        }

        if (error) {
          console.error('Supabase schedule insert error:', error);
          setAlertBanner({
            type: 'error',
            text: `Database Error: ${error.message}. Please run the updated SQL in supabase/schema.sql in your Supabase SQL editor.`
          });
          setDbStatusMsg(`Save Failed: ${error.message}`);
        } else {
          setAlertBanner({
            type: 'success',
            text: `Schedule successfully saved to database for ${formData.division} on ${formData.date}!`
          });
          setDbStatusMsg('Supabase Synced (Record Saved in DB)');
          setLastSyncedTime(new Date().toLocaleTimeString());
          fetchSchedulesFromDb();

          // Push notification for citizens
          await supabase.from('notifications').insert([{
            title: `New Collection Schedule: ${formData.division}`,
            message: `${formData.waste_type} collection on ${formData.date} (${formData.time_slot}) by ${formData.truck}`,
            type: 'schedule',
            is_read: false
          }]);
        }
      } catch (err) {
        console.error('Supabase connection error:', err);
        setAlertBanner({
          type: 'error',
          text: `Database connection error: ${err.message}`
        });
      }

    } else {
      // Edit mode
      const updatedSchedules = schedules.map(s => 
        s.id === editingId ? { ...s, ...formData } : s
      );
      setSchedules(updatedSchedules);

      const updatePayload = {
        division: formData.division,
        date: formData.date,
        schedule_date: formData.date,
        time_slot: formData.time_slot,
        waste_type: formData.waste_type,
        truck: formData.truck,
        truck_id: formData.truck,
        collector: formData.collector,
        status: formData.status
      };

      try {
        let { error } = await supabase
          .from('schedules')
          .update(updatePayload)
          .eq('id', editingId);

        if (error && (error.message?.includes('column') || error.code === 'PGRST204')) {
          const legacyUpdate = {
            division: formData.division,
            schedule_date: formData.date,
            truck_id: formData.truck
          };
          const fallbackRes = await supabase
            .from('schedules')
            .update(legacyUpdate)
            .eq('id', editingId);
          error = fallbackRes.error;
        }

        if (error) {
          console.error('Supabase update error:', error);
          setAlertBanner({
            type: 'error',
            text: `Update failed: ${error.message}`
          });
          setDbStatusMsg(`Update Failed: ${error.message}`);
        } else {
          setAlertBanner({
            type: 'success',
            text: `Schedule updated in database for ${formData.division}!`
          });
          setDbStatusMsg('Supabase Synced (Record Updated in DB)');
          setLastSyncedTime(new Date().toLocaleTimeString());
          fetchSchedulesFromDb();
        }
      } catch (err) {
        console.error('Supabase update exception:', err);
      }
    }

    setIsModalOpen(false);
    setTimeout(() => setAlertBanner(null), 5000);
  };

  // Handle Delete
  const handleDeleteSchedule = async () => {
    if (!deleteId) return;

    const target = schedules.find(s => s.id === deleteId);
    setSchedules(prev => prev.filter(s => s.id !== deleteId));

    try {
      const { error } = await supabase.from('schedules').delete().eq('id', deleteId);
      if (error) {
        console.error('Supabase delete error:', error);
        setAlertBanner({
          type: 'error',
          text: `Delete failed: ${error.message}`
        });
        setDbStatusMsg(`Delete Failed: ${error.message}`);
      } else {
        setAlertBanner({
          type: 'warning',
          text: `Deleted schedule for ${target ? target.division : 'division'} from database.`
        });
        setDbStatusMsg('Supabase Synced (Record Deleted)');
        setLastSyncedTime(new Date().toLocaleTimeString());
        fetchSchedulesFromDb();
      }
    } catch (err) {
      console.error('Delete exception:', err);
    }

    setDeleteId(null);
    setTimeout(() => setAlertBanner(null), 4000);
  };

  // Status badge styling helper
  const getStatusBadge = (status) => {
    switch (status) {
      case 'Completed':
        return { bg: '#d1fae5', color: '#065f46', border: '#a7f3d0' };
      case 'In Progress':
        return { bg: '#dbeafe', color: '#1e40af', border: '#bfdbfe' };
      case 'Cancelled':
        return { bg: '#fee2e2', color: '#991b1b', border: '#fecaca' };
      case 'Scheduled':
      default:
        return { bg: '#ecfdf5', color: '#047857', border: '#a7f3d0' };
    }
  };

  // Waste type styling helper
  const getWasteTypeBadge = (type) => {
    const match = WASTE_TYPES.find(w => w.label.toLowerCase() === (type || '').toLowerCase());
    return match ? match.color : '#10b981';
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      
      {/* Top Card: Header & Controls */}
      <div className="card glass" style={{ padding: '1.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <h2 style={{ margin: 0, fontSize: '1.6rem', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span>📅</span> {t('schedules')}
              </h2>
              <span style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '0.2rem 0.65rem',
                borderRadius: '999px',
                backgroundColor: '#d1fae5',
                color: '#065f46',
                fontSize: '0.8rem',
                fontWeight: 600
              }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: '#10b981', display: 'inline-block' }}></span>
                {t('database_synced')}
              </span>
            </div>
            <p style={{ margin: '4px 0 0', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              Gampaha Municipal Council • Collection schedule calendar and route dispatch planner
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            {/* View Switcher */}
            <div style={{ display: 'flex', backgroundColor: '#e2e8f0', padding: '4px', borderRadius: '12px' }}>
              <button
                type="button"
                onClick={() => setViewMode('calendar')}
                style={{
                  padding: '0.45rem 1rem',
                  borderRadius: '8px',
                  border: 'none',
                  fontSize: '0.875rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  backgroundColor: viewMode === 'calendar' ? '#ffffff' : 'transparent',
                  color: viewMode === 'calendar' ? '#0D7C4D' : '#64748b',
                  boxShadow: viewMode === 'calendar' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                  transition: 'all 0.2s ease'
                }}
              >
                📅 {t('calendar_view')}
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                style={{
                  padding: '0.45rem 1rem',
                  borderRadius: '8px',
                  border: 'none',
                  fontSize: '0.875rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  backgroundColor: viewMode === 'table' ? '#ffffff' : 'transparent',
                  color: viewMode === 'table' ? '#0D7C4D' : '#64748b',
                  boxShadow: viewMode === 'table' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                  transition: 'all 0.2s ease'
                }}
              >
                📋 {t('list_view')}
              </button>
            </div>

            {/* Refresh DB button */}
            <button 
              className="btn btn-outline" 
              onClick={fetchSchedulesFromDb}
              disabled={isSyncing}
              title={t('sync_with_db')}
              style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.875rem' }}
            >
              <span style={{ display: 'inline-block', transform: isSyncing ? 'rotate(360deg)' : 'none', transition: 'transform 0.5s ease' }}>🔄</span>
              {isSyncing ? 'Syncing...' : 'Sync DB'}
            </button>

            {/* Create Schedule Button */}
            <button 
              className="btn btn-primary"
              onClick={() => openCreateModal()}
              style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
            >
              <span>+</span> {t('create_schedule')}
            </button>
          </div>
        </div>

        {/* Database Status Bar */}
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.5rem',
          padding: '0.6rem 1rem',
          backgroundColor: '#f8fafc',
          borderRadius: '10px',
          border: '1px solid #e2e8f0',
          fontSize: '0.825rem',
          color: '#475569'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              backgroundColor: '#10b981',
              boxShadow: '0 0 0 2px rgba(16, 185, 129, 0.2)'
            }}></span>
            <span><strong>Status:</strong> {dbStatusMsg}</span>
          </div>
          <div>
            <span><strong>Last Synced:</strong> {lastSyncedTime}</span>
            <span style={{ marginLeft: '12px' }}><strong>Total Schedules:</strong> {schedules.length}</span>
          </div>
        </div>

        {/* Alert / Feedback Notification Banner */}
        {alertBanner && (
          <div style={{
            marginTop: '0.75rem',
            padding: '0.75rem 1rem',
            borderRadius: '10px',
            backgroundColor: alertBanner.type === 'success' ? '#ecfdf5' : alertBanner.type === 'warning' ? '#fffbeb' : '#eff6ff',
            border: `1px solid ${alertBanner.type === 'success' ? '#a7f3d0' : alertBanner.type === 'warning' ? '#fde68a' : '#bfdbfe'}`,
            color: alertBanner.type === 'success' ? '#065f46' : alertBanner.type === 'warning' ? '#92400e' : '#1e40af',
            fontSize: '0.875rem',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between'
          }}>
            <span>{alertBanner.text}</span>
            <button 
              onClick={() => setAlertBanner(null)} 
              style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '1rem', color: 'inherit' }}
            >
              ×
            </button>
          </div>
        )}

        {/* Filters Row */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', marginTop: '1.25rem', alignItems: 'center' }}>
          {/* Division Filter */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#64748b' }}>{t('division')}:</span>
            <select 
              className="input-field" 
              value={filterDivision} 
              onChange={(e) => setFilterDivision(e.target.value)}
              style={{ width: 'auto', marginBottom: 0, padding: '0.4rem 0.75rem', fontSize: '0.85rem' }}
            >
              <option value="All">{t('all_divisions')}</option>
              {DIVISIONS.map(div => <option key={div} value={div}>{div}</option>)}
            </select>
          </div>

          {/* Waste Type Filter */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#64748b' }}>{t('waste_type')}:</span>
            <select 
              className="input-field" 
              value={filterWasteType} 
              onChange={(e) => setFilterWasteType(e.target.value)}
              style={{ width: 'auto', marginBottom: 0, padding: '0.4rem 0.75rem', fontSize: '0.85rem' }}
            >
              <option value="All">All Waste Types</option>
              {WASTE_TYPES.map(w => <option key={w.label} value={w.label}>{w.label}</option>)}
            </select>
          </div>

          {/* Status Filter */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#64748b' }}>{t('status')}:</span>
            <select 
              className="input-field" 
              value={filterStatus} 
              onChange={(e) => setFilterStatus(e.target.value)}
              style={{ width: 'auto', marginBottom: 0, padding: '0.4rem 0.75rem', fontSize: '0.85rem' }}
            >
              <option value="All">All Statuses</option>
              {STATUSES.map(st => <option key={st} value={st}>{st}</option>)}
            </select>
          </div>

          {/* Jump to Today & View All Dates buttons */}
          <div style={{ marginLeft: 'auto', display: 'flex', gap: '0.5rem' }}>
            <button 
              type="button" 
              onClick={handleJumpToToday}
              className="btn btn-outline"
              style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}
            >
              {t('today')}
            </button>
            {selectedDate && (
              <button 
                type="button" 
                onClick={() => setSelectedDate(null)}
                className="btn btn-outline"
                style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem', borderColor: '#94a3b8' }}
              >
                {t('all_dates')}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Content Area: Calendar View or Table View */}
      {viewMode === 'calendar' ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(320px, 1.2fr) minmax(340px, 1fr)', gap: '1.5rem', alignItems: 'start' }}>
          
          {/* Interactive Monthly Calendar Card */}
          <div className="card glass" style={{ padding: '1.5rem' }}>
            {/* Month Header with Navigation */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <h3 style={{ margin: 0, fontSize: '1.3rem', color: '#1e293b' }}>
                  {monthNames[currentMonth]} {currentYear}
                </h3>
                {todayStr.startsWith(`${currentYear}-${String(currentMonth + 1).padStart(2, '0')}`) && (
                  <span style={{ fontSize: '0.75rem', padding: '2px 8px', borderRadius: '6px', backgroundColor: '#e2e8f0', color: '#475569', fontWeight: 600 }}>
                    Current Month
                  </span>
                )}
              </div>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  className="btn btn-outline"
                  style={{ padding: '0.35rem 0.7rem', fontSize: '0.9rem' }}
                  title="Previous Month"
                >
                  ◀
                </button>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  className="btn btn-outline"
                  style={{ padding: '0.35rem 0.7rem', fontSize: '0.9rem' }}
                  title="Next Month"
                >
                  ▶
                </button>
              </div>
            </div>

            {/* Days of Week Header */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(7, 1fr)',
              gap: '6px',
              textAlign: 'center',
              fontWeight: 700,
              fontSize: '0.8rem',
              color: '#64748b',
              marginBottom: '8px'
            }}>
              <div>Mon</div>
              <div>Tue</div>
              <div>Wed</div>
              <div>Thu</div>
              <div>Fri</div>
              <div>Sat</div>
              <div style={{ color: '#ef4444' }}>Sun</div>
            </div>

            {/* Calendar Days Grid */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(7, 1fr)',
              gap: '6px'
            }}>
              {/* Empty placeholder cells before 1st of month */}
              {Array.from({ length: startOffset }).map((_, i) => (
                <div key={`empty-${i}`} style={{ height: '76px', borderRadius: '10px', backgroundColor: 'rgba(241, 245, 249, 0.4)' }} />
              ))}

              {/* Day cells */}
              {Array.from({ length: daysInMonth }).map((_, i) => {
                const dayNum = i + 1;
                const dateKey = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
                const daySchedules = schedulesByDate[dateKey] || [];
                const isToday = dateKey === todayStr;
                const isSelected = dateKey === selectedDate;

                return (
                  <div
                    key={dateKey}
                    onClick={() => setSelectedDate(dateKey)}
                    style={{
                      minHeight: '76px',
                      padding: '6px',
                      borderRadius: '12px',
                      cursor: 'pointer',
                      border: isSelected 
                        ? '2px solid #0D7C4D' 
                        : isToday 
                          ? '2px solid #10b981' 
                          : '1px solid #e2e8f0',
                      backgroundColor: isSelected 
                        ? '#ecfdf5' 
                        : isToday 
                          ? '#f0fdf4' 
                          : '#ffffff',
                      boxShadow: isSelected ? '0 4px 12px rgba(13, 124, 77, 0.15)' : 'none',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    {/* Date number & Today tag */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{
                        fontSize: '0.85rem',
                        fontWeight: isSelected || isToday ? 800 : 600,
                        color: isSelected ? '#065f46' : isToday ? '#10b981' : '#1e293b'
                      }}>
                        {dayNum}
                      </span>
                      {daySchedules.length > 0 && (
                        <span style={{
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          padding: '1px 5px',
                          borderRadius: '8px',
                          backgroundColor: '#0D7C4D',
                          color: '#ffffff'
                        }}>
                          {daySchedules.length}
                        </span>
                      )}
                    </div>

                    {/* Schedule items preview / chips */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', marginTop: '4px' }}>
                      {daySchedules.slice(0, 2).map((sch, idx) => (
                        <div
                          key={idx}
                          title={`${sch.division}: ${sch.waste_type} (${sch.time_slot})`}
                          style={{
                            fontSize: '0.65rem',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            padding: '2px 4px',
                            borderRadius: '4px',
                            backgroundColor: getWasteTypeBadge(sch.waste_type) + '18',
                            color: getWasteTypeBadge(sch.waste_type),
                            fontWeight: 600
                          }}
                        >
                          • {sch.division.replace('Gampaha ', '')}
                        </div>
                      ))}
                      {daySchedules.length > 2 && (
                        <span style={{ fontSize: '0.65rem', color: '#64748b', fontWeight: 600 }}>
                          +{daySchedules.length - 2} more
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Waste type color legend */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', marginTop: '1.25rem', paddingTop: '1rem', borderTop: '1px solid #e2e8f0', fontSize: '0.8rem' }}>
              {WASTE_TYPES.map(w => (
                <div key={w.label} style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <span style={{ width: 10, height: 10, borderRadius: '50%', backgroundColor: w.color }}></span>
                  <span style={{ color: '#475569' }}>{w.label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Right Panel: Selected Date Schedule Cards List */}
          <div className="card glass" style={{ padding: '1.5rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.25rem', color: '#0f172a' }}>
                  {selectedDate ? `${t('selected_date')}: ${selectedDate}` : t('all_dates')}
                </h3>
                <p style={{ margin: '2px 0 0', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                  {filteredSchedules.length} collection {filteredSchedules.length === 1 ? 'trip' : 'trips'} scheduled
                </p>
              </div>
              <button 
                className="btn btn-primary"
                onClick={() => openCreateModal(selectedDate)}
                style={{ padding: '0.4rem 0.85rem', fontSize: '0.85rem' }}
              >
                + Add Trip
              </button>
            </div>

            {filteredSchedules.length === 0 ? (
              <div style={{
                textAlign: 'center',
                padding: '3rem 1.5rem',
                backgroundColor: '#f8fafc',
                borderRadius: '16px',
                border: '1px dashed #cbd5e1'
              }}>
                <div style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>🗓️</div>
                <h4 style={{ margin: 0, color: '#334155' }}>{t('no_schedules')}</h4>
                <p style={{ margin: '6px 0 1.25rem', color: '#64748b', fontSize: '0.875rem' }}>
                  {selectedDate 
                    ? `No waste collection trips currently planned for ${selectedDate}.` 
                    : 'No schedules match the selected filters.'}
                </p>
                <button 
                  className="btn btn-primary"
                  onClick={() => openCreateModal(selectedDate)}
                  style={{ fontSize: '0.875rem' }}
                >
                  + Create Schedule for this Date
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', maxHeight: '620px', overflowY: 'auto', paddingRight: '4px' }}>
                {filteredSchedules.map(sch => {
                  const statusStyle = getStatusBadge(sch.status);
                  const wasteColor = getWasteTypeBadge(sch.waste_type);

                  return (
                    <div 
                      key={sch.id}
                      style={{
                        padding: '1rem 1.15rem',
                        borderRadius: '14px',
                        backgroundColor: '#ffffff',
                        border: '1px solid #e2e8f0',
                        boxShadow: '0 2px 6px rgba(0,0,0,0.03)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.65rem'
                      }}
                    >
                      {/* Card Header: Division & Status */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a' }}>
                          {sch.division}
                        </span>
                        <span style={{
                          padding: '0.2rem 0.65rem',
                          borderRadius: '999px',
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          backgroundColor: statusStyle.bg,
                          color: statusStyle.color,
                          border: `1px solid ${statusStyle.border}`
                        }}>
                          {sch.status}
                        </span>
                      </div>

                      {/* Waste Type Chip & Time Slot */}
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
                        <span style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          padding: '0.2rem 0.6rem',
                          borderRadius: '6px',
                          fontSize: '0.8rem',
                          fontWeight: 700,
                          backgroundColor: wasteColor + '15',
                          color: wasteColor
                        }}>
                          <span style={{ width: 6, height: 6, borderRadius: '50%', backgroundColor: wasteColor }}></span>
                          {sch.waste_type}
                        </span>

                        <span style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          fontSize: '0.8rem',
                          color: '#475569',
                          fontWeight: 600
                        }}>
                          ⏰ {sch.time_slot}
                        </span>
                      </div>

                      {/* Date, Truck, and Collector details */}
                      <div style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(3, 1fr)',
                        gap: '0.5rem',
                        fontSize: '0.8rem',
                        color: '#64748b',
                        padding: '0.5rem 0.6rem',
                        backgroundColor: '#f8fafc',
                        borderRadius: '8px'
                      }}>
                        <div>
                          <strong style={{ color: '#334155', display: 'block' }}>Date</strong>
                          {sch.date}
                        </div>
                        <div>
                          <strong style={{ color: '#334155', display: 'block' }}>Truck</strong>
                          🚛 {sch.truck}
                        </div>
                        <div>
                          <strong style={{ color: '#334155', display: 'block' }}>Collector</strong>
                          👤 {sch.collector}
                        </div>
                      </div>

                      {/* Actions: Edit & Delete */}
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', paddingTop: '0.25rem' }}>
                        <button
                          type="button"
                          className="btn btn-outline"
                          onClick={() => openEditModal(sch)}
                          style={{ padding: '0.25rem 0.65rem', fontSize: '0.8rem' }}
                        >
                          ✏️ {t('edit')}
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline"
                          onClick={() => setDeleteId(sch.id)}
                          style={{ padding: '0.25rem 0.65rem', fontSize: '0.8rem', color: '#ef4444', borderColor: '#fca5a5' }}
                        >
                          🗑️ {t('delete')}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Full Table / List View */
        <div className="card glass" style={{ padding: '1.5rem' }}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid var(--border)', color: 'var(--text-muted)' }}>
                  <th style={{ padding: '1rem' }}>{t('division')}</th>
                  <th style={{ padding: '1rem' }}>{t('date')}</th>
                  <th style={{ padding: '1rem' }}>{t('time_slot')}</th>
                  <th style={{ padding: '1rem' }}>{t('waste_type')}</th>
                  <th style={{ padding: '1rem' }}>{t('truck')}</th>
                  <th style={{ padding: '1rem' }}>{t('collector')}</th>
                  <th style={{ padding: '1rem' }}>{t('status')}</th>
                  <th style={{ padding: '1rem', textAlign: 'right' }}>{t('actions')}</th>
                </tr>
              </thead>
              <tbody>
                {filteredSchedules.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>
                      {t('no_schedules')}
                    </td>
                  </tr>
                ) : (
                  filteredSchedules.map(sch => {
                    const statusStyle = getStatusBadge(sch.status);
                    const wasteColor = getWasteTypeBadge(sch.waste_type);

                    return (
                      <tr key={sch.id} style={{ borderBottom: '1px solid var(--border)' }}>
                        <td style={{ padding: '1rem', fontWeight: 700, color: '#0f172a' }}>
                          {sch.division}
                        </td>
                        <td style={{ padding: '1rem', whiteSpace: 'nowrap' }}>
                          {sch.date}
                        </td>
                        <td style={{ padding: '1rem', fontSize: '0.875rem' }}>
                          {sch.time_slot}
                        </td>
                        <td style={{ padding: '1rem' }}>
                          <span style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            padding: '0.2rem 0.5rem',
                            borderRadius: '4px',
                            fontSize: '0.8rem',
                            fontWeight: 600,
                            backgroundColor: wasteColor + '18',
                            color: wasteColor
                          }}>
                            {sch.waste_type}
                          </span>
                        </td>
                        <td style={{ padding: '1rem' }}>
                          🚛 {sch.truck}
                        </td>
                        <td style={{ padding: '1rem' }}>
                          {sch.collector}
                        </td>
                        <td style={{ padding: '1rem' }}>
                          <span style={{ 
                            padding: '0.25rem 0.75rem', 
                            borderRadius: '999px', 
                            fontSize: '0.8rem',
                            fontWeight: 700,
                            backgroundColor: statusStyle.bg,
                            color: statusStyle.color
                          }}>
                            {sch.status}
                          </span>
                        </td>
                        <td style={{ padding: '1rem', textAlign: 'right' }}>
                          <div style={{ display: 'inline-flex', gap: '0.5rem' }}>
                            <button 
                              className="btn btn-outline" 
                              onClick={() => openEditModal(sch)}
                              style={{ padding: '0.25rem 0.5rem', fontSize: '0.8rem' }}
                            >
                              {t('edit')}
                            </button>
                            <button 
                              className="btn btn-outline" 
                              onClick={() => setDeleteId(sch.id)}
                              style={{ padding: '0.25rem 0.5rem', fontSize: '0.8rem', color: '#ef4444', borderColor: '#fca5a5' }}
                            >
                              {t('delete')}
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
      )}

      {/* Modal: Add or Edit Schedule */}
      {isModalOpen && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.5)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          padding: '1rem'
        }}>
          <div className="card" style={{
            backgroundColor: '#ffffff',
            borderRadius: '20px',
            maxWidth: '520px',
            width: '100%',
            padding: '2rem',
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h3 style={{ margin: 0, fontSize: '1.35rem', color: '#0f172a' }}>
                {modalMode === 'create' ? t('create_schedule') : t('edit_schedule')}
              </h3>
              <button 
                onClick={() => setIsModalOpen(false)}
                style={{ background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer', color: '#64748b' }}
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSubmitForm}>
              {/* Division */}
              <div style={{ marginBottom: '1rem' }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                  {t('division')}
                </label>
                <select 
                  className="input-field"
                  value={formData.division}
                  onChange={(e) => setFormData({ ...formData, division: e.target.value })}
                  required
                >
                  {DIVISIONS.map(div => <option key={div} value={div}>{div}</option>)}
                </select>
              </div>

              {/* Date & Time Slot Grid */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                <div>
                  <label style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                    {t('date')}
                  </label>
                  <input 
                    type="date" 
                    className="input-field"
                    value={formData.date}
                    onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                    {t('time_slot')}
                  </label>
                  <select
                    className="input-field"
                    value={formData.time_slot}
                    onChange={(e) => setFormData({ ...formData, time_slot: e.target.value })}
                  >
                    <option value="07:30 AM - 10:30 AM">07:30 AM - 10:30 AM</option>
                    <option value="08:00 AM - 11:30 AM">08:00 AM - 11:30 AM</option>
                    <option value="10:30 AM - 01:30 PM">10:30 AM - 01:30 PM</option>
                    <option value="01:30 PM - 04:30 PM">01:30 PM - 04:30 PM</option>
                    <option value="02:00 PM - 05:00 PM">02:00 PM - 05:00 PM</option>
                  </select>
                </div>
              </div>

              {/* Waste Type */}
              <div style={{ marginBottom: '1rem' }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                  {t('waste_type')}
                </label>
                <select 
                  className="input-field"
                  value={formData.waste_type}
                  onChange={(e) => setFormData({ ...formData, waste_type: e.target.value })}
                >
                  {WASTE_TYPES.map(w => <option key={w.label} value={w.label}>{w.label}</option>)}
                </select>
              </div>

              {/* Truck & Collector */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                <div>
                  <label style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                    {t('truck')}
                  </label>
                  <select 
                    className="input-field"
                    value={formData.truck}
                    onChange={(e) => setFormData({ ...formData, truck: e.target.value })}
                  >
                    {TRUCKS.map(trk => <option key={trk} value={trk}>{trk}</option>)}
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                    {t('collector')}
                  </label>
                  <select 
                    className="input-field"
                    value={formData.collector}
                    onChange={(e) => setFormData({ ...formData, collector: e.target.value })}
                  >
                    {collectorOptions.length > 0 ? (
                      collectorOptions.map(c => <option key={c} value={c}>{c}</option>)
                    ) : (
                      <option value="Assigned Collector">Assigned Collector</option>
                    )}
                  </select>
                </div>
              </div>

              {/* Status */}
              <div style={{ marginBottom: '1.5rem' }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                  {t('status')}
                </label>
                <select 
                  className="input-field"
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                >
                  {STATUSES.map(st => <option key={st} value={st}>{st}</option>)}
                </select>
              </div>

              {/* Modal Actions */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                <button 
                  type="button" 
                  className="btn btn-outline" 
                  onClick={() => setIsModalOpen(false)}
                >
                  {t('cancel')}
                </button>
                <button type="submit" className="btn btn-primary">
                  {modalMode === 'create' ? t('save') : t('update')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Delete Confirmation */}
      {deleteId && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.5)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          padding: '1rem'
        }}>
          <div className="card" style={{
            backgroundColor: '#ffffff',
            borderRadius: '20px',
            maxWidth: '440px',
            width: '100%',
            padding: '2rem',
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)'
          }}>
            <h3 style={{ margin: '0 0 0.75rem', color: '#991b1b', fontSize: '1.25rem' }}>
              🗑️ {t('delete')} Schedule
            </h3>
            <p style={{ margin: '0 0 1.5rem', color: '#475569', fontSize: '0.95rem' }}>
              {t('delete_schedule_confirm')}
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
              <button 
                type="button" 
                className="btn btn-outline" 
                onClick={() => setDeleteId(null)}
              >
                {t('cancel')}
              </button>
              <button 
                type="button" 
                className="btn btn-primary"
                onClick={handleDeleteSchedule}
                style={{ backgroundColor: '#ef4444', borderColor: '#ef4444' }}
              >
                {t('delete')}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default Scheduling;
