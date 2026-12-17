import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../supabaseClient';
import ExportReportButton from './ExportReportButton';

// Municipal council divisions in Gampaha
const DIVISIONS = [
  'Gampaha North',
  'Gampaha South',
  'Gampaha East',
  'Gampaha West',
  'Miriswatta',
  'Yakkala'
];

// Waste categories with color indicators
const WASTE_TYPES = [
  { label: 'Organic Waste', color: '#10b981' },
  { label: 'Plastic & Polythene', color: '#3b82f6' },
  { label: 'Paper & Cardboard', color: '#f59e0b' },
  { label: 'Glass & Metal', color: '#8b5cf6' },
  { label: 'General Waste', color: '#64748b' }
];

// Default fleet trucks, collectors, and schedule statuses
const TRUCKS = ['TRK-001', 'TRK-002', 'TRK-003', 'TRK-004'];
const COLLECTORS = ['Kamal Perera', 'Nimal Silva', 'Sunil Shantha', 'Chaminda Bandara'];
const STATUSES = ['Scheduled', 'In Progress', 'Completed', 'Cancelled'];

// Main collection scheduling component styled with Admin Dashboard theme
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

  // Calendar date state (selected date and viewed month)
  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [currentYear, setCurrentYear] = useState(() => new Date().getFullYear());
  const [currentMonth, setCurrentMonth] = useState(() => new Date().getMonth()); // 0-indexed

  // Filters and view mode state
  const [viewMode, setViewMode] = useState('calendar'); // 'calendar' or 'table'
  const [filterDivision, setFilterDivision] = useState('All');
  const [filterWasteType, setFilterWasteType] = useState('All');
  const [filterStatus, setFilterStatus] = useState('All');

  // Database sync and notification banner state
  const [isSyncing, setIsSyncing] = useState(false);
  const [dbStatusMsg, setDbStatusMsg] = useState('Connected to Supabase');
  const [lastSyncedTime, setLastSyncedTime] = useState(new Date().toLocaleTimeString());
  const [alertBanner, setAlertBanner] = useState(null);

  // Add / Edit modal state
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

  // Schedule form input state
  const [formData, setFormData] = useState({
    division: 'Gampaha North',
    date: todayStr,
    time_slot: '07:30 AM - 10:30 AM',
    waste_type: 'Organic Waste',
    truck: 'TRK-001',
    collector: 'Kamal Perera',
    status: 'Scheduled'
  });

  // Delete confirmation modal target ID
  const [deleteId, setDeleteId] = useState(null);

  // Persist schedules to localStorage whenever state updates
  useEffect(() => {
    try {
      localStorage.setItem('ecomate_schedules', JSON.stringify(schedules));
    } catch (_) {}
  }, [schedules]);

  // Fetch schedules from Supabase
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

  // Calendar grid date calculations
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const firstDayOfWeek = new Date(currentYear, currentMonth, 1).getDay(); // 0 is Sunday
  // Adjust Monday-first index: Monday = 0, Sunday = 6
  const startOffset = (firstDayOfWeek + 6) % 7;

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  // Navigate to previous calendar month
  const handlePrevMonth = () => {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear(prev => prev - 1);
    } else {
      setCurrentMonth(prev => prev - 1);
    }
  };

  // Navigate to next calendar month
  const handleNextMonth = () => {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear(prev => prev + 1);
    } else {
      setCurrentMonth(prev => prev + 1);
    }
  };

  // Jump calendar view back to current date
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

  // Filtered schedules for display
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

  // Open Create modal prefilled with target date
  const openCreateModal = (targetDate) => {
    setModalMode('create');
    setEditingId(null);
    setFormData({
      division: filterDivision !== 'All' ? filterDivision : 'Gampaha North',
      date: targetDate || selectedDate || todayStr,
      time_slot: '07:30 AM - 10:30 AM',
      waste_type: 'Organic Waste',
      truck: 'TRK-001',
      collector: collectorOptions[0] || 'Kamal Perera',
      status: 'Scheduled'
    });
    setIsModalOpen(true);
  };

  // Open Edit modal with existing schedule record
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

  // Handle form submit (Add or Edit)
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
      // Edit mode update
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

  // Handle delete schedule record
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

  // Status badge color helper
  const getStatusBadge = (status) => {
    switch (status) {
      case 'Completed':
        return { bg: '#dcfce7', color: '#15803d', border: '#86efac' };
      case 'In Progress':
        return { bg: '#dbeafe', color: '#1e40af', border: '#bfdbfe' };
      case 'Cancelled':
        return { bg: '#fee2e2', color: '#991b1b', border: '#fecaca' };
      case 'Scheduled':
      default:
        return { bg: '#ecfdf5', color: '#047857', border: '#a7f3d0' };
    }
  };

  // Waste type accent color helper
  const getWasteTypeBadge = (type) => {
    const match = WASTE_TYPES.find(w => w.label.toLowerCase() === (type || '').toLowerCase());
    return match ? match.color : '#10b981';
  };

  // Available collector names list
  const availableCollectors = collectorOptions.length > 0 ? collectorOptions : COLLECTORS;

  return (
    // Root scheduling container with Admin Dashboard palette and Poppins font
    <div
      className="ecomate-sched-wrap"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '1.35rem',
        fontFamily: "'Poppins', 'Inter', 'Plus Jakarta Sans', sans-serif",
        color: '#0f172a'
      }}
    >
      {/* Theme styles matching Admin Dashboard hero gradient, lime badges, green cards, and dark sync card */}
      <style>{`
        .ecomate-sched-wrap,
        .ecomate-sched-wrap button,
        .ecomate-sched-wrap input,
        .ecomate-sched-wrap select,
        .ecomate-sched-wrap span,
        .ecomate-sched-wrap p,
        .ecomate-sched-wrap label {
          font-family: 'Poppins', 'Inter', 'Plus Jakarta Sans', sans-serif;
        }
        .ecomate-sched-heading {
          font-family: 'Plus Jakarta Sans', 'Poppins', 'Inter', sans-serif;
        }
        .ecomate-sched-mono {
          font-family: 'JetBrains Mono', 'Poppins', 'Inter', monospace;
          font-variant-numeric: tabular-nums;
        }
        .ecomate-sched-hero {
          background: linear-gradient(125deg, #061309 0%, #0b2411 45%, #12481a 82%, #196b20 100%);
          border-radius: 22px;
          padding: 1.65rem 1.85rem;
          color: #ffffff;
          box-shadow: 0 12px 28px rgba(6, 19, 9, 0.14);
        }
        .ecomate-sched-lime-btn {
          background: #9ef01a;
          color: #07190a;
          border: none;
          border-radius: 10px;
          padding: 0.56rem 1rem;
          font-weight: 700;
          font-size: 0.84rem;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          transition: all 0.18s ease;
        }
        .ecomate-sched-lime-btn:hover {
          background: #8ce00d;
          transform: translateY(-1px);
        }
        .ecomate-sched-dark-pill-btn {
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
        .ecomate-sched-dark-pill-btn:hover {
          background: rgba(255, 255, 255, 0.15);
        }
        .ecomate-sched-card {
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 18px;
          box-shadow: 0 2px 8px rgba(15, 23, 42, 0.03);
        }
        .ecomate-sched-green-btn {
          background: #0d8a2a;
          color: #ffffff;
          border: none;
          border-radius: 10px;
          padding: 0.58rem 1.05rem;
          font-weight: 700;
          font-size: 0.84rem;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          transition: all 0.18s ease;
        }
        .ecomate-sched-green-btn:hover {
          background: #097021;
          transform: translateY(-1px);
        }
        .ecomate-sched-outline-btn {
          background: #ffffff;
          color: #0f172a;
          border: 1px solid #cbd5e1;
          border-radius: 10px;
          padding: 0.5rem 0.9rem;
          font-weight: 600;
          font-size: 0.83rem;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          transition: all 0.18s ease;
        }
        .ecomate-sched-outline-btn:hover {
          background: #f0fdf4;
          border-color: #16a34a;
          color: #15803d;
        }
        .ecomate-sched-select {
          height: 36px;
          padding: 0 0.75rem;
          border-radius: 10px;
          border: 1px solid #cbd5e1;
          background-color: #ffffff;
          color: #0f172a;
          font-size: 0.83rem;
          font-weight: 500;
          cursor: pointer;
          outline: none;
        }
        .ecomate-sched-select:focus {
          border-color: #0d8a2a;
        }
        .ecomate-sched-day-cell {
          min-height: 76px;
          padding: 7px;
          border-radius: 12px;
          cursor: pointer;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          transition: all 0.15s ease;
          box-sizing: border-box;
        }
        .ecomate-sched-day-cell:hover {
          border-color: #0d8a2a !important;
          transform: translateY(-1px);
        }
        .ecomate-sched-sync-box {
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
        @media (max-width: 960px) {
          .ecomate-sched-grid {
            grid-template-columns: 1fr !important;
          }
        }
      `}</style>

      {/* Dark forest-green hero header matching Admin Dashboard */}
      <div className="ecomate-sched-hero">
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
              <span>Gampaha Municipal Council • {t('schedules')}</span>
            </div>

            <h2 className="ecomate-sched-heading" style={{ margin: 0, fontSize: '1.75rem', fontWeight: 800, color: '#ffffff', letterSpacing: '-0.02em' }}>
              Collection Schedules
            </h2>
            <p style={{ margin: '5px 0 0', color: 'rgba(226, 232, 240, 0.82)', fontSize: '0.88rem' }}>
              Real-time municipal collection calendar, route dispatch planning, and live database sync
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
            {/* Lime primary action button matching dashboard header */}
            <button
              type="button"
              className="ecomate-sched-lime-btn"
              onClick={() => openCreateModal()}
            >
              <span>+</span>
              <span>{t('create_schedule')}</span>
            </button>

            {/* View mode buttons matching dark pill buttons */}
            <button
              type="button"
              className="ecomate-sched-dark-pill-btn"
              onClick={() => setViewMode('calendar')}
              style={viewMode === 'calendar' ? { backgroundColor: 'rgba(158, 240, 26, 0.16)', borderColor: '#9ef01a', color: '#d9f99d' } : undefined}
            >
              <span>📅</span>
              <span>{t('calendar_view')}</span>
            </button>

            <button
              type="button"
              className="ecomate-sched-dark-pill-btn"
              onClick={() => setViewMode('table')}
              style={viewMode === 'table' ? { backgroundColor: 'rgba(158, 240, 26, 0.16)', borderColor: '#9ef01a', color: '#d9f99d' } : undefined}
            >
              <span>📋</span>
              <span>{t('list_view')}</span>
            </button>

            <button
              type="button"
              className="ecomate-sched-dark-pill-btn"
              onClick={fetchSchedulesFromDb}
              disabled={isSyncing}
              title={t('sync_with_db')}
            >
              <span style={{ display: 'inline-block', transform: isSyncing ? 'rotate(360deg)' : 'none', transition: 'transform 0.5s ease' }}>🔄</span>
              <span>{isSyncing ? 'Syncing...' : 'Sync DB'}</span>
            </button>
            
            <ExportReportButton
              data={schedules}
              fileName="collection_schedules_report"
              label="Export Report"
              columns={[
                { key: 'date', label: 'Date' },
                { key: 'division', label: 'Division' },
                { key: 'time_slot', label: 'Time Slot' },
                { key: 'waste_type', label: 'Waste Type' },
                { key: 'truck', label: 'Truck' },
                { key: 'collector', label: 'Collector' },
                { key: 'status', label: 'Status' }
              ]}
            />

          </div>
        </div>
      </div>

      {/* Alert / feedback notification banner */}
      {alertBanner && (
        <div style={{
          padding: '0.75rem 1.05rem',
          borderRadius: '12px',
          backgroundColor: alertBanner.type === 'success' ? '#f0fdf4' : alertBanner.type === 'warning' ? '#fffbeb' : alertBanner.type === 'error' ? '#fef2f2' : '#eff6ff',
          border: `1px solid ${alertBanner.type === 'success' ? '#86efac' : alertBanner.type === 'warning' ? '#fde68a' : alertBanner.type === 'error' ? '#fecaca' : '#bfdbfe'}`,
          color: alertBanner.type === 'success' ? '#15803d' : alertBanner.type === 'warning' ? '#92400e' : alertBanner.type === 'error' ? '#991b1b' : '#1e40af',
          fontSize: '0.85rem',
          fontWeight: 600,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between'
        }}>
          <span>{alertBanner.text}</span>
          <button
            type="button"
            onClick={() => setAlertBanner(null)}
            style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.1rem', color: 'inherit' }}
          >
            ×
          </button>
        </div>
      )}

      {/* Filter bar card */}
      <div className="ecomate-sched-card" style={{ padding: '1rem 1.35rem' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.85rem', alignItems: 'center' }}>
          {/* Division filter */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontFamily: "'Inter', 'Poppins', sans-serif", fontSize: '0.8rem', fontWeight: 600, color: '#475569' }}>
              {t('division')}:
            </span>
            <select
              className="ecomate-sched-select"
              value={filterDivision}
              onChange={(e) => setFilterDivision(e.target.value)}
            >
              <option value="All">{t('all_divisions')}</option>
              {DIVISIONS.map(div => <option key={div} value={div}>{div}</option>)}
            </select>
          </div>

          {/* Waste type filter */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontFamily: "'Inter', 'Poppins', sans-serif", fontSize: '0.8rem', fontWeight: 600, color: '#475569' }}>
              {t('waste_type')}:
            </span>
            <select
              className="ecomate-sched-select"
              value={filterWasteType}
              onChange={(e) => setFilterWasteType(e.target.value)}
            >
              <option value="All">All Waste Types</option>
              {WASTE_TYPES.map(w => <option key={w.label} value={w.label}>{w.label}</option>)}
            </select>
          </div>

          {/* Status filter */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontFamily: "'Inter', 'Poppins', sans-serif", fontSize: '0.8rem', fontWeight: 600, color: '#475569' }}>
              {t('status')}:
            </span>
            <select
              className="ecomate-sched-select"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
            >
              <option value="All">All Statuses</option>
              {STATUSES.map(st => <option key={st} value={st}>{st}</option>)}
            </select>
          </div>

          {/* Today and All Dates quick actions */}
          <div style={{ marginLeft: 'auto', display: 'flex', gap: '0.5rem' }}>
            <button
              type="button"
              onClick={handleJumpToToday}
              className="ecomate-sched-outline-btn"
              style={{ padding: '0.38rem 0.85rem', fontSize: '0.8rem' }}
            >
              {t('today')}
            </button>
            {selectedDate && (
              <button
                type="button"
                onClick={() => setSelectedDate(null)}
                className="ecomate-sched-outline-btn"
                style={{ padding: '0.38rem 0.85rem', fontSize: '0.8rem' }}
              >
                {t('all_dates')}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main view: Monthly Calendar + Selected Date Panel, or Full Table View */}
      {viewMode === 'calendar' ? (
        <div
          className="ecomate-sched-grid"
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(340px, 1.35fr) minmax(300px, 1fr)',
            gap: '1.35rem',
            alignItems: 'start'
          }}
        >
          {/* Left card: Monthly calendar grid */}
          <div className="ecomate-sched-card" style={{ padding: '1.5rem' }}>
            {/* Month header and prev/next navigation */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.2rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem' }}>
                <div style={{
                  width: 34,
                  height: 34,
                  borderRadius: '10px',
                  backgroundColor: '#dcfce7',
                  color: '#0d8a2a',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '1rem',
                  fontWeight: 700
                }}>
                  📅
                </div>
                <h3 className="ecomate-sched-heading" style={{ margin: 0, fontSize: '1.22rem', fontWeight: 800, color: '#0f172a' }}>
                  {monthNames[currentMonth]} {currentYear}
                </h3>
                {todayStr.startsWith(`${currentYear}-${String(currentMonth + 1).padStart(2, '0')}`) && (
                  <span style={{
                    fontSize: '0.74rem',
                    padding: '0.2rem 0.65rem',
                    borderRadius: '999px',
                    backgroundColor: '#f0fdf4',
                    border: '1px solid #bbf7d0',
                    color: '#15803d',
                    fontWeight: 600
                  }}>
                    Current Month
                  </span>
                )}
              </div>

              <div style={{ display: 'flex', gap: '0.45rem' }}>
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  className="ecomate-sched-outline-btn"
                  style={{ padding: '0.38rem 0.7rem', fontSize: '0.85rem' }}
                  title="Previous Month"
                >
                  ◀
                </button>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  className="ecomate-sched-outline-btn"
                  style={{ padding: '0.38rem 0.7rem', fontSize: '0.85rem' }}
                  title="Next Month"
                >
                  ▶
                </button>
              </div>
            </div>

            {/* Weekday column headers */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(7, 1fr)',
              gap: '6px',
              textAlign: 'center',
              fontFamily: "'Inter', 'Poppins', sans-serif",
              fontWeight: 700,
              fontSize: '0.78rem',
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

            {/* Calendar day cells */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(7, 1fr)',
              gap: '6px'
            }}>
              {/* Empty cells before the 1st day of the month */}
              {Array.from({ length: startOffset }).map((_, i) => (
                <div
                  key={`empty-${i}`}
                  style={{
                    minHeight: '76px',
                    borderRadius: '12px',
                    backgroundColor: '#f8fafc',
                    border: '1px solid #f1f5f9'
                  }}
                />
              ))}

              {/* Active month day cells */}
              {Array.from({ length: daysInMonth }).map((_, i) => {
                const dayNum = i + 1;
                const dateKey = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
                const daySchedules = schedulesByDate[dateKey] || [];
                const isToday = dateKey === todayStr;
                const isSelected = dateKey === selectedDate;

                return (
                  <div
                    key={dateKey}
                    className="ecomate-sched-day-cell"
                    onClick={() => setSelectedDate(dateKey)}
                    style={{
                      border: isSelected
                        ? '2px solid #0d8a2a'
                        : isToday
                          ? '1.5px solid #16a34a'
                          : '1px solid #e2e8f0',
                      backgroundColor: isSelected
                        ? '#f0fdf4'
                        : isToday
                          ? '#f7fef9'
                          : '#ffffff',
                      boxShadow: isSelected ? '0 4px 12px rgba(13, 138, 42, 0.12)' : 'none'
                    }}
                  >
                    {/* Day number and schedule count badge */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span
                        className="ecomate-sched-mono"
                        style={{
                          fontSize: '0.84rem',
                          fontWeight: isSelected || isToday ? 800 : 600,
                          color: isSelected ? '#15803d' : isToday ? '#0d8a2a' : '#0f172a'
                        }}
                      >
                        {dayNum}
                      </span>
                      {daySchedules.length > 0 && (
                        <span
                          className="ecomate-sched-mono"
                          style={{
                            fontSize: '0.68rem',
                            fontWeight: 700,
                            padding: '1px 6px',
                            borderRadius: '8px',
                            backgroundColor: '#0d8a2a',
                            color: '#ffffff'
                          }}
                        >
                          {daySchedules.length}
                        </span>
                      )}
                    </div>

                    {/* Preview chips for schedules on this date */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', marginTop: '4px' }}>
                      {daySchedules.slice(0, 2).map((sch, idx) => (
                        <div
                          key={idx}
                          title={`${sch.division}: ${sch.waste_type} (${sch.time_slot})`}
                          style={{
                            fontSize: '0.66rem',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            padding: '2px 5px',
                            borderRadius: '4px',
                            backgroundColor: `${getWasteTypeBadge(sch.waste_type)}1a`,
                            color: getWasteTypeBadge(sch.waste_type),
                            fontWeight: 600
                          }}
                        >
                          • {sch.division}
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

            {/* Waste category legend at bottom of calendar */}
            <div style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '1rem',
              marginTop: '1.15rem',
              paddingTop: '0.9rem',
              borderTop: '1px solid #f1f5f9',
              fontSize: '0.78rem',
              color: '#475569'
            }}>
              {WASTE_TYPES.map(w => (
                <div key={w.label} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 500 }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: w.color, display: 'inline-block' }} />
                  <span>{w.label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Right card: Selected date trips list or empty state */}
          <div className="ecomate-sched-card" style={{ padding: '1.5rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem', marginBottom: '1.25rem' }}>
              <div>
                <h3 className="ecomate-sched-heading" style={{ margin: 0, fontSize: '1.12rem', fontWeight: 800, color: '#0f172a' }}>
                  {selectedDate ? `Selected Date: ${selectedDate}` : 'All Matching Schedules'}
                </h3>
                <p style={{ margin: '3px 0 0', fontSize: '0.82rem', color: '#64748b' }}>
                  {filteredSchedules.length} collection {filteredSchedules.length === 1 ? 'trip' : 'trips'} scheduled
                </p>
              </div>
              <button
                type="button"
                className="ecomate-sched-green-btn"
                onClick={() => openCreateModal(selectedDate)}
              >
                <span>+</span>
                <span>Add Trip</span>
              </button>
            </div>

            {filteredSchedules.length === 0 ? (
              <div style={{
                textAlign: 'center',
                padding: '2.75rem 1.25rem',
                borderRadius: '16px',
                border: '1px dashed #cbd5e1',
                backgroundColor: '#f8fafc'
              }}>
                <div style={{
                  width: 44,
                  height: 44,
                  margin: '0 auto 0.75rem',
                  borderRadius: '12px',
                  backgroundColor: '#dcfce7',
                  color: '#0d8a2a',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '1.25rem'
                }}>
                  📅
                </div>
                <h4 className="ecomate-sched-heading" style={{ margin: 0, fontSize: '1rem', fontWeight: 700, color: '#0f172a' }}>
                  No schedules found
                </h4>
                <p style={{ margin: '6px auto 1.2rem', maxWidth: '280px', fontSize: '0.83rem', color: '#64748b', lineHeight: 1.5 }}>
                  No waste collection trips currently planned for {selectedDate || 'the selected filters'}.
                </p>
                <button
                  type="button"
                  className="ecomate-sched-green-btn"
                  onClick={() => openCreateModal(selectedDate)}
                >
                  <span>+</span>
                  <span>Create Schedule for this Date</span>
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {filteredSchedules.map(sch => {
                  const badge = getStatusBadge(sch.status);
                  return (
                    <div
                      key={sch.id}
                      style={{
                        padding: '0.95rem 1rem',
                        borderRadius: '14px',
                        border: '1px solid #e2e8f0',
                        backgroundColor: '#f8fafc',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.5rem'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                        <span style={{ fontWeight: 700, fontSize: '0.92rem', color: '#0f172a' }}>
                          {sch.division}
                        </span>
                        <span style={{
                          padding: '0.2rem 0.65rem',
                          borderRadius: '999px',
                          fontSize: '0.73rem',
                          fontWeight: 700,
                          backgroundColor: badge.bg,
                          color: badge.color,
                          border: `1px solid ${badge.border}`
                        }}>
                          {sch.status}
                        </span>
                      </div>

                      <div className="ecomate-sched-mono" style={{ fontSize: '0.78rem', color: '#475569' }}>
                        {sch.date} • {sch.time_slot} • {sch.truck}
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.2rem' }}>
                        <span style={{ fontSize: '0.8rem', fontWeight: 600, color: getWasteTypeBadge(sch.waste_type) }}>
                          {sch.waste_type} • {sch.collector}
                        </span>
                        <div style={{ display: 'flex', gap: '0.45rem' }}>
                          <button
                            type="button"
                            className="ecomate-sched-outline-btn"
                            style={{ padding: '0.3rem 0.65rem', fontSize: '0.76rem' }}
                            onClick={() => openEditModal(sch)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteId(sch.id)}
                            style={{
                              padding: '0.3rem 0.65rem',
                              borderRadius: '8px',
                              border: '1px solid #fecaca',
                              backgroundColor: '#fef2f2',
                              color: '#dc2626',
                              fontSize: '0.76rem',
                              fontWeight: 600,
                              cursor: 'pointer'
                            }}
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* List / Table view card */
        <div className="ecomate-sched-card" style={{ padding: '1.5rem', overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #e2e8f0', textAlign: 'left', color: '#475569' }}>
                <th style={{ padding: '0.75rem' }}>Date</th>
                <th style={{ padding: '0.75rem' }}>Division</th>
                <th style={{ padding: '0.75rem' }}>Time Slot</th>
                <th style={{ padding: '0.75rem' }}>Waste Type</th>
                <th style={{ padding: '0.75rem' }}>Truck</th>
                <th style={{ padding: '0.75rem' }}>Collector</th>
                <th style={{ padding: '0.75rem' }}>Status</th>
                <th style={{ padding: '0.75rem', textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredSchedules.length === 0 ? (
                <tr>
                  <td colSpan="8" style={{ textAlign: 'center', padding: '2.5rem', color: '#64748b' }}>
                    No schedules available for the selected filters.
                  </td>
                </tr>
              ) : (
                filteredSchedules.map(sch => {
                  const badge = getStatusBadge(sch.status);
                  return (
                    <tr key={sch.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td className="ecomate-sched-mono" style={{ padding: '0.75rem', fontWeight: 600 }}>{sch.date}</td>
                      <td style={{ padding: '0.75rem', fontWeight: 600, color: '#0f172a' }}>{sch.division}</td>
                      <td style={{ padding: '0.75rem', color: '#475569' }}>{sch.time_slot}</td>
                      <td style={{ padding: '0.75rem', fontWeight: 600, color: getWasteTypeBadge(sch.waste_type) }}>{sch.waste_type}</td>
                      <td className="ecomate-sched-mono" style={{ padding: '0.75rem' }}>{sch.truck}</td>
                      <td style={{ padding: '0.75rem' }}>{sch.collector}</td>
                      <td style={{ padding: '0.75rem' }}>
                        <span style={{
                          padding: '0.2rem 0.65rem',
                          borderRadius: '999px',
                          fontSize: '0.74rem',
                          fontWeight: 700,
                          backgroundColor: badge.bg,
                          color: badge.color
                        }}>
                          {sch.status}
                        </span>
                      </td>
                      <td style={{ padding: '0.75rem', textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: '0.45rem' }}>
                          <button
                            type="button"
                            className="ecomate-sched-outline-btn"
                            style={{ padding: '0.3rem 0.65rem', fontSize: '0.76rem' }}
                            onClick={() => openEditModal(sch)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteId(sch.id)}
                            style={{
                              padding: '0.3rem 0.65rem',
                              borderRadius: '8px',
                              border: '1px solid #fecaca',
                              backgroundColor: '#fef2f2',
                              color: '#dc2626',
                              fontSize: '0.76rem',
                              fontWeight: 600,
                              cursor: 'pointer'
                            }}
                          >
                            Delete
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
      )}

      {/* Dark Supabase database sync footer card matching dashboard bottom card */}
      <div className="ecomate-sched-sync-box">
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
              {dbStatusMsg}
            </div>
            <div style={{ fontSize: '0.78rem', color: 'rgba(203, 213, 225, 0.8)' }}>
              Schedules and collection routes synchronize live with Supabase and the citizen app.
            </div>
          </div>
        </div>
        <div className="ecomate-sched-mono" style={{ fontSize: '0.78rem', color: '#a3e635' }}>
          Last Synced: {lastSyncedTime} • Total: {schedules.length}
        </div>
      </div>

      {/* Create / Edit schedule modal */}
      {isModalOpen && (
        <div style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: 'rgba(7, 25, 10, 0.52)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '1rem',
          zIndex: 50
        }}>
          <div className="ecomate-sched-card" style={{ width: '100%', maxWidth: '480px', padding: '1.5rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.15rem' }}>
              <h3 className="ecomate-sched-heading" style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: '#0f172a' }}>
                {modalMode === 'create' ? 'Create Collection Schedule' : 'Edit Collection Schedule'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                style={{ background: 'none', border: 'none', fontSize: '1.3rem', cursor: 'pointer', color: '#64748b' }}
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSubmitForm} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                  Division
                </label>
                <select
                  className="ecomate-sched-select"
                  style={{ width: '100%' }}
                  value={formData.division}
                  onChange={(e) => setFormData({ ...formData, division: e.target.value })}
                  required
                >
                  {DIVISIONS.map(div => <option key={div} value={div}>{div}</option>)}
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                    Date
                  </label>
                  <input
                    type="date"
                    className="ecomate-sched-select"
                    style={{ width: '100%', boxSizing: 'border-box' }}
                    value={formData.date}
                    onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                    Time Slot
                  </label>
                  <input
                    type="text"
                    className="ecomate-sched-select"
                    style={{ width: '100%', boxSizing: 'border-box' }}
                    value={formData.time_slot}
                    onChange={(e) => setFormData({ ...formData, time_slot: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                    Waste Type
                  </label>
                  <select
                    className="ecomate-sched-select"
                    style={{ width: '100%' }}
                    value={formData.waste_type}
                    onChange={(e) => setFormData({ ...formData, waste_type: e.target.value })}
                  >
                    {WASTE_TYPES.map(w => <option key={w.label} value={w.label}>{w.label}</option>)}
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                    Truck
                  </label>
                  <select
                    className="ecomate-sched-select"
                    style={{ width: '100%' }}
                    value={formData.truck}
                    onChange={(e) => setFormData({ ...formData, truck: e.target.value })}
                  >
                    {TRUCKS.map(trk => <option key={trk} value={trk}>{trk}</option>)}
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                    Collector
                  </label>
                  <select
                    className="ecomate-sched-select"
                    style={{ width: '100%' }}
                    value={formData.collector}
                    onChange={(e) => setFormData({ ...formData, collector: e.target.value })}
                  >
                    {availableCollectors.map(col => <option key={col} value={col}>{col}</option>)}
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                    Status
                  </label>
                  <select
                    className="ecomate-sched-select"
                    style={{ width: '100%' }}
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                  >
                    {STATUSES.map(st => <option key={st} value={st}>{st}</option>)}
                  </select>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem', marginTop: '0.6rem' }}>
                <button
                  type="button"
                  className="ecomate-sched-outline-btn"
                  onClick={() => setIsModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="ecomate-sched-green-btn">
                  {modalMode === 'create' ? 'Save Schedule' : 'Update Schedule'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete confirmation modal */}
      {deleteId && (
        <div style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: 'rgba(7, 25, 10, 0.52)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '1rem',
          zIndex: 50
        }}>
          <div className="ecomate-sched-card" style={{ width: '100%', maxWidth: '380px', padding: '1.4rem', textAlign: 'center' }}>
            <h4 className="ecomate-sched-heading" style={{ margin: '0 0 0.5rem', fontSize: '1.05rem', fontWeight: 800, color: '#0f172a' }}>
              Delete Schedule?
            </h4>
            <p style={{ margin: '0 0 1.2rem', fontSize: '0.85rem', color: '#64748b' }}>
              Are you sure you want to remove this collection schedule from the database?
            </p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: '0.6rem' }}>
              <button
                type="button"
                className="ecomate-sched-outline-btn"
                onClick={() => setDeleteId(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteSchedule}
                style={{
                  padding: '0.52rem 1rem',
                  borderRadius: '10px',
                  border: 'none',
                  backgroundColor: '#dc2626',
                  color: '#ffffff',
                  fontSize: '0.84rem',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Scheduling;
