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

  // Build calendar cells for current month
  const calendarCells = useMemo(() => {
    const cells = [];
    for (let i = 0; i < startOffset; i++) {
      cells.push({ type: 'empty', key: `empty-${i}` });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      cells.push({ type: 'day', day, dateStr, key: dateStr });
    }
    return cells;
  }, [startOffset, daysInMonth, currentYear, currentMonth]);

  return (
    // Root scheduling container with Admin Dashboard palette and Poppins font
    <div
      className="ecomate-sched-wrap"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '1.4rem', // [Tweak 1] Root vertical gap polish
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
          padding: 1.7rem 1.9rem; // [Tweak 2] Hero padding polish
          color: #ffffff;
          box-shadow: 0 14px 30px rgba(6, 19, 9, 0.16); // [Tweak 3] Hero shadow polish
        }
        .ecomate-sched-lime-btn {
          background: #9ef01a;
          color: #07190a;
          border: none;
          border-radius: 10px;
          padding: 0.58rem 1.04rem; // [Tweak 4] Primary lime CTA spacing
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
          box-shadow: 0 4px 12px rgba(158, 240, 26, 0.25); // [Tweak 5] Lime button hover glow
        }
        .ecomate-sched-dark-pill-btn {
          background: rgba(255, 255, 255, 0.08);
          color: #f8fafc;
          border: 1px solid rgba(255, 255, 255, 0.16);
          border-radius: 10px;
          padding: 0.54rem 0.96rem;
          font-weight: 600;
          font-size: 0.83rem;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          transition: all 0.18s ease;
        }
        .ecomate-sched-dark-pill-btn:hover:not(:disabled) {
          background: rgba(255, 255, 255, 0.15);
          border-color: rgba(158, 240, 26, 0.35); // [Tweak 6] Pill hover accent
        }
        .ecomate-sched-dark-pill-btn:disabled {
          opacity: 0.65;
          cursor: not-allowed;
        }
        .ecomate-sched-card {
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 18px;
          box-shadow: 0 2px 10px rgba(15, 23, 42, 0.035); // [Tweak 7] Card elevation polish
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
          padding: 0.5rem 0.92rem;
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
          padding: 0 0.78rem;
          border-radius: 10px;
          border: 1px solid #cbd5e1;
          background-color: #ffffff;
          color: #0f172a;
          font-size: 0.83rem;
          font-weight: 500;
          cursor: pointer;
          outline: none;
          transition: border-color 0.16s ease, box-shadow 0.16s ease; // [Tweak 8] Select transition
        }
        .ecomate-sched-select:focus {
          border-color: #0d8a2a;
          box-shadow: 0 0 0 3px rgba(13, 138, 42, 0.12); // [Tweak 9] Select focus ring
        }
        .ecomate-sched-day-cell {
          min-height: 78px; // [Tweak 10] Calendar cell height polish
          padding: 8px; // [Tweak 11] Calendar cell padding polish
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
          box-shadow: 0 4px 10px rgba(15, 23, 42, 0.05); // [Tweak 12] Day cell hover shadow
        }
        .ecomate-sched-item-row {
          border: 1px solid #e2e8f0;
          border-radius: 13px;
          padding: 0.9rem 1rem;
          background-color: #ffffff;
          transition: all 0.16s ease; // [Tweak 13] Schedule item hover transition
        }
        .ecomate-sched-item-row:hover {
          border-color: #cbd5e1;
          box-shadow: 0 4px 12px rgba(15, 23, 42, 0.045);
        }
        .ecomate-sched-table-row:hover {
          background-color: #f8fafc; // [Tweak 14] Table row hover highlight
        }
        .ecomate-sched-sync-box {
          background: #070b08;
          color: #ffffff;
          border-radius: 18px;
          padding: 1.18rem 1.38rem; // [Tweak 15] Footer sync bar padding polish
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
              padding: '0.28rem 0.8rem', // [Tweak 16] Hero badge horizontal padding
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
            <p style={{ margin: '6px 0 0', color: 'rgba(226, 232, 240, 0.84)', fontSize: '0.88rem' }}> {/* [Tweak 17] Hero subtitle spacing & contrast */}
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
              label={t('export_report')}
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
          padding: '0.78rem 1.08rem', // [Tweak 18] Alert banner padding polish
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
      <div className="ecomate-sched-card" style={{ padding: '1.05rem 1.38rem' }}>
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
            gap: '1.4rem', // [Tweak 19] Main two-column grid gap polish
            alignItems: 'start'
          }}
        >
          {/* Left card: Monthly calendar grid */}
          <div className="ecomate-sched-card" style={{ padding: '1.52rem' }}>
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
                    padding: '0.22rem 0.68rem', // [Tweak 20] Current month pill padding polish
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
                  style={{ padding: '0.35rem 0.65rem' }}
                  aria-label="Previous month"
                >
                  ‹
                </button>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  className="ecomate-sched-outline-btn"
                  style={{ padding: '0.35rem 0.65rem' }}
                  aria-label="Next month"
                >
                  ›
                </button>
              </div>
            </div>

            {/* Weekday headers (Mon - Sun) */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(7, 1fr)',
              gap: '0.45rem',
              marginBottom: '0.55rem',
              textAlign: 'center'
            }}>
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(dayName => (
                <div
                  key={dayName}
                  style={{
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    color: '#64748b',
                    padding: '0.25rem 0'
                  }}
                >
                  {dayName}
                </div>
              ))}
            </div>

            {/* Calendar days grid */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(7, 1fr)',
              gap: '0.45rem'
            }}>
              {calendarCells.map(cell => {
                if (cell.type === 'empty') {
                  return <div key={cell.key} style={{ minHeight: 78 }} />;
                }

                const daySchedules = (schedulesByDate[cell.dateStr] || []).filter(item => {
                  if (filterDivision !== 'All' && item.division !== filterDivision) return false;
                  if (filterWasteType !== 'All' && item.waste_type !== filterWasteType) return false;
                  if (filterStatus !== 'All' && item.status !== filterStatus) return false;
                  return true;
                });

                const isSelected = selectedDate === cell.dateStr;
                const isToday = todayStr === cell.dateStr;

                return (
                  <div
                    key={cell.key}
                    className="ecomate-sched-day-cell"
                    onClick={() => setSelectedDate(cell.dateStr)}
                    style={{
                      border: isSelected
                        ? '2px solid #0d8a2a'
                        : isToday
                          ? '1.5px solid #16a34a'
                          : '1px solid #e2e8f0',
                      backgroundColor: isSelected
                        ? '#f0fdf4'
                        : isToday
                          ? '#fafffc'
                          : '#ffffff'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span
                        className="ecomate-sched-mono"
                        style={{
                          fontSize: '0.82rem',
                          fontWeight: isSelected || isToday ? 800 : 600,
                          color: isSelected ? '#15803d' : '#0f172a'
                        }}
                      >
                        {cell.day}
                      </span>
                      {isToday && (
                        <span style={{
                          fontSize: '0.62rem',
                          fontWeight: 700,
                          padding: '1px 5px',
                          borderRadius: '999px',
                          backgroundColor: '#dcfce7',
                          color: '#15803d'
                        }}>
                          Today
                        </span>
                      )}
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', marginTop: '4px' }}>
                      {daySchedules.slice(0, 2).map(sch => (
                        <div
                          key={sch.id}
                          style={{
                            fontSize: '0.66rem',
                            fontWeight: 600,
                            padding: '2px 5px',
                            borderRadius: '6px',
                            backgroundColor: '#f1f5f9',
                            borderLeft: `3px solid ${getWasteTypeBadge(sch.waste_type)}`,
                            color: '#1e293b',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis'
                          }}
                        >
                          {sch.division}
                        </div>
                      ))}
                      {daySchedules.length > 2 && (
                        <span className="ecomate-sched-mono" style={{ fontSize: '0.65rem', fontWeight: 700, color: '#0d8a2a' }}>
                          +{daySchedules.length - 2} more
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right card: Selected date or filtered schedules list */}
          <div className="ecomate-sched-card" style={{ padding: '1.5rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.1rem', gap: '0.5rem', flexWrap: 'wrap' }}>
              <div>
                <h3 className="ecomate-sched-heading" style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#0f172a' }}>
                  {selectedDate ? `Schedules on ${selectedDate}` : 'All Matching Schedules'}
                </h3>
                <p className="ecomate-sched-mono" style={{ margin: '3px 0 0', fontSize: '0.76rem', color: '#64748b' }}>
                  {filteredSchedules.length} {filteredSchedules.length === 1 ? 'schedule' : 'schedules'} found
                </p>
              </div>

              <button
                type="button"
                className="ecomate-sched-green-btn"
                onClick={() => openCreateModal(selectedDate || todayStr)}
              >
                <span>+</span>
                <span>Add</span>
              </button>
            </div>

            {filteredSchedules.length === 0 ? (
              <div style={{
                textAlign: 'center',
                padding: '2.25rem 1rem',
                borderRadius: '14px',
                border: '1px dashed #cbd5e1',
                backgroundColor: '#f8fafc',
                color: '#64748b'
              }}>
                <div style={{ fontSize: '1.5rem', marginBottom: '6px' }}>🗓️</div>
                <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.92rem', marginBottom: '4px' }}>
                  No Collection Schedules
                </div>
                <div style={{ fontSize: '0.8rem', marginBottom: '0.9rem' }}>
                  No schedules match the current date or filter criteria.
                </div>
                <button
                  type="button"
                  className="ecomate-sched-outline-btn"
                  onClick={() => openCreateModal(selectedDate || todayStr)}
                >
                  + Create Schedule for Date
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {filteredSchedules.map(item => {
                  const badge = getStatusBadge(item.status);
                  return (
                    <div key={item.id} className="ecomate-sched-item-row">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                            <span
                              style={{
                                width: 9,
                                height: 9,
                                borderRadius: '50%',
                                backgroundColor: getWasteTypeBadge(item.waste_type),
                                display: 'inline-block'
                              }}
                            />
                            <strong className="ecomate-sched-heading" style={{ fontSize: '0.95rem', color: '#0f172a' }}>
                              {item.division}
                            </strong>
                          </div>
                          <div className="ecomate-sched-mono" style={{ fontSize: '0.76rem', color: '#475569', marginTop: '4px' }}>
                            {item.date} • {item.time_slot}
                          </div>
                        </div>

                        <span
                          style={{
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            padding: '0.2rem 0.65rem',
                            borderRadius: '999px',
                            backgroundColor: badge.bg,
                            color: badge.color,
                            border: `1px solid ${badge.border}`
                          }}
                        >
                          {item.status}
                        </span>
                      </div>

                      <div style={{ fontSize: '0.8rem', color: '#334155', marginTop: '0.55rem', display: 'flex', flexWrap: 'wrap', gap: '0.65rem' }}>
                        <span>♻️ <strong>{item.waste_type}</strong></span>
                        <span className="ecomate-sched-mono">🚛 {item.truck}</span>
                        <span>👷 {item.collector}</span>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.45rem', marginTop: '0.7rem' }}>
                        <button
                          type="button"
                          className="ecomate-sched-outline-btn"
                          style={{ padding: '0.3rem 0.7rem', fontSize: '0.76rem' }}
                          onClick={() => openEditModal(item)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="ecomate-sched-outline-btn"
                          style={{ padding: '0.3rem 0.7rem', fontSize: '0.76rem', color: '#b91c1c', borderColor: '#fecaca' }}
                          onClick={() => setDeleteId(item.id)}
                        >
                          Delete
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
        <div className="ecomate-sched-card" style={{ padding: '1.35rem', overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #e2e8f0', textAlign: 'left', color: '#475569' }}>
                <th style={{ padding: '0.65rem 0.75rem' }}>Date</th>
                <th style={{ padding: '0.65rem 0.75rem' }}>Division</th>
                <th style={{ padding: '0.65rem 0.75rem' }}>Time Slot</th>
                <th style={{ padding: '0.65rem 0.75rem' }}>Waste Type</th>
                <th style={{ padding: '0.65rem 0.75rem' }}>Truck</th>
                <th style={{ padding: '0.65rem 0.75rem' }}>Collector</th>
                <th style={{ padding: '0.65rem 0.75rem' }}>Status</th>
                <th style={{ padding: '0.65rem 0.75rem', textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredSchedules.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                    No schedules found for the selected filters.
                  </td>
                </tr>
              ) : (
                filteredSchedules.map(item => {
                  const badge = getStatusBadge(item.status);
                  return (
                    <tr key={item.id} className="ecomate-sched-table-row" style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td className="ecomate-sched-mono" style={{ padding: '0.7rem 0.75rem', fontWeight: 600 }}>{item.date}</td>
                      <td style={{ padding: '0.7rem 0.75rem', fontWeight: 700 }}>{item.division}</td>
                      <td className="ecomate-sched-mono" style={{ padding: '0.7rem 0.75rem', color: '#475569' }}>{item.time_slot}</td>
                      <td style={{ padding: '0.7rem 0.75rem' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                          <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: getWasteTypeBadge(item.waste_type) }} />
                          {item.waste_type}
                        </span>
                      </td>
                      <td className="ecomate-sched-mono" style={{ padding: '0.7rem 0.75rem' }}>{item.truck}</td>
                      <td style={{ padding: '0.7rem 0.75rem' }}>{item.collector}</td>
                      <td style={{ padding: '0.7rem 0.75rem' }}>
                        <span
                          style={{
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            padding: '0.2rem 0.65rem',
                            borderRadius: '999px',
                            backgroundColor: badge.bg,
                            color: badge.color,
                            border: `1px solid ${badge.border}`
                          }}
                        >
                          {item.status}
                        </span>
                      </td>
                      <td style={{ padding: '0.7rem 0.75rem', textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <button
                          type="button"
                          className="ecomate-sched-outline-btn"
                          style={{ padding: '0.28rem 0.65rem', fontSize: '0.75rem', marginRight: '0.4rem' }}
                          onClick={() => openEditModal(item)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="ecomate-sched-outline-btn"
                          style={{ padding: '0.28rem 0.65rem', fontSize: '0.75rem', color: '#b91c1c', borderColor: '#fecaca' }}
                          onClick={() => setDeleteId(item.id)}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Database sync status footer */}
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
              Last synced: <span className="ecomate-sched-mono">{lastSyncedTime}</span> • Total schedules: <span className="ecomate-sched-mono">{schedules.length}</span>
            </div>
          </div>
        </div>
        <div className="ecomate-sched-mono" style={{ fontSize: '0.78rem', color: '#a3e635' }}>
          Locale: {i18n.language || 'en'}
        </div>
      </div>

      {/* Create / Edit Schedule Modal */}
      {isModalOpen && (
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
          <div className="ecomate-sched-card" style={{
            maxWidth: '520px',
            width: '100%',
            padding: '1.6rem',
            maxHeight: '90vh',
            overflowY: 'auto'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.15rem' }}>
              <h3 className="ecomate-sched-heading" style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800 }}>
                {modalMode === 'create' ? 'Create Collection Schedule' : 'Edit Collection Schedule'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                style={{ background: 'none', border: 'none', fontSize: '1.2rem', cursor: 'pointer', color: '#64748b' }}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmitForm} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '4px' }}>Division</label>
                <select
                  className="ecomate-sched-select"
                  style={{ width: '100%' }}
                  value={formData.division}
                  onChange={(e) => setFormData(prev => ({ ...prev, division: e.target.value }))}
                  required
                >
                  {DIVISIONS.map(div => <option key={div} value={div}>{div}</option>)}
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '4px' }}>Date</label>
                  <input
                    type="date"
                    className="ecomate-sched-select"
                    style={{ width: '100%', boxSizing: 'border-box' }}
                    value={formData.date}
                    onChange={(e) => setFormData(prev => ({ ...prev, date: e.target.value }))}
                    required
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '4px' }}>Time Slot</label>
                  <input
                    type="text"
                    className="ecomate-sched-select"
                    style={{ width: '100%', boxSizing: 'border-box' }}
                    value={formData.time_slot}
                    onChange={(e) => setFormData(prev => ({ ...prev, time_slot: e.target.value }))}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '4px' }}>Waste Type</label>
                  <select
                    className="ecomate-sched-select"
                    style={{ width: '100%' }}
                    value={formData.waste_type}
                    onChange={(e) => setFormData(prev => ({ ...prev, waste_type: e.target.value }))}
                  >
                    {WASTE_TYPES.map(w => <option key={w.label} value={w.label}>{w.label}</option>)}
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '4px' }}>Truck</label>
                  <select
                    className="ecomate-sched-select"
                    style={{ width: '100%' }}
                    value={formData.truck}
                    onChange={(e) => setFormData(prev => ({ ...prev, truck: e.target.value }))}
                  >
                    {TRUCKS.map(trk => <option key={trk} value={trk}>{trk}</option>)}
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '4px' }}>Collector</label>
                  <select
                    className="ecomate-sched-select"
                    style={{ width: '100%' }}
                    value={formData.collector}
                    onChange={(e) => setFormData(prev => ({ ...prev, collector: e.target.value }))}
                  >
                    {availableCollectors.map(col => <option key={col} value={col}>{col}</option>)}
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '4px' }}>Status</label>
                  <select
                    className="ecomate-sched-select"
                    style={{ width: '100%' }}
                    value={formData.status}
                    onChange={(e) => setFormData(prev => ({ ...prev, status: e.target.value }))}
                  >
                    {STATUSES.map(st => <option key={st} value={st}>{st}</option>)}
                  </select>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem', marginTop: '0.5rem' }}>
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

      {/* Delete Confirmation Modal */}
      {deleteId && (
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
          <div className="ecomate-sched-card" style={{ maxWidth: '400px', width: '100%', padding: '1.5rem' }}>
            <h3 className="ecomate-sched-heading" style={{ margin: '0 0 0.5rem', fontSize: '1.1rem', fontWeight: 800 }}>
              Delete Schedule?
            </h3>
            <p style={{ margin: '0 0 1.25rem', fontSize: '0.85rem', color: '#475569' }}>
              Are you sure you want to remove this collection schedule from the database?
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
              <button
                type="button"
                className="ecomate-sched-outline-btn"
                onClick={() => setDeleteId(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="ecomate-sched-green-btn"
                style={{ backgroundColor: '#dc2626' }}
                onClick={handleDeleteSchedule}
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