import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../supabaseClient';

// Default waste collection trucks for Gampaha Municipal Council
const defaultTrucks = [
  {
    id: 'TRK-002',
    division: 'Gampaha South',
    driver: 'Nimal Silva',
    status: 'Active • En Route',
    gpsActive: false,
    currentLocation: 'Miriswatta Junction',
    nextStop: 'Yakkala Road',
    speed: '24 km/h',
    binsCollected: '14 / 22',
    plateNo: 'WP-LH-4412',
    color: '#10b981'
  },
  {
    id: 'TRK-001',
    division: 'Gampaha North',
    driver: 'Kamal Perera',
    status: 'Active • Collecting',
    gpsActive: false,
    currentLocation: 'Asgiriya Main Road',
    nextStop: 'Hospital Road',
    speed: '18 km/h',
    binsCollected: '9 / 18',
    plateNo: 'WP-NB-8821',
    color: '#2563eb'
  }
];

// Default waste collection points across Gampaha divisions
const defaultCollectionPoints = [
  { id: 1, name: 'Gampaha Central Market & Bus Stand', division: 'Gampaha South', status: 'Collected', time: '07:30 AM', coords: '7.0917° N, 79.9997° E' },
  { id: 2, name: 'Bandarawatta Junction Waste Hub', division: 'Gampaha South', status: 'Collected', time: '08:15 AM', coords: '7.0850° N, 79.9910° E' },
  { id: 3, name: 'Miriswatta Commercial Bin Center', division: 'Gampaha South', status: 'In Progress', time: 'Next Stop (~10 min)', coords: '7.0810° N, 80.0150° E' },
  { id: 4, name: 'Yakkala Road Residential Point', division: 'Gampaha South', status: 'Pending', time: '09:30 AM', coords: '7.0890° N, 80.0350° E' },
  { id: 5, name: 'Asgiriya Community Center Bins', division: 'Gampaha North', status: 'In Progress', time: 'Current Stop', coords: '7.1080° N, 80.0020° E' },
  { id: 6, name: 'Gampaha General Hospital Zone', division: 'Gampaha North', status: 'Pending', time: '10:45 AM', coords: '7.0980° N, 80.0070° E' },
  { id: 7, name: 'Oruthota Road Green Waste Point', division: 'Gampaha North', status: 'Pending', time: '11:30 AM', coords: '7.1150° N, 80.0140° E' },
];

// Live GPS routes map and fleet monitoring component
const RoutesMap = () => {
  const { t } = useTranslation();
  const [selectedDivision, setSelectedDivision] = useState('All');
  const [selectedTruck, setSelectedTruck] = useState('TRK-002');
  const [lastSyncedTime, setLastSyncedTime] = useState(new Date().toLocaleTimeString());

  // Trucks state with localStorage persistence
  const [trucks, setTrucks] = useState(() => {
    try {
      const saved = localStorage.getItem('ecomate_trucks');
      return saved ? JSON.parse(saved) : defaultTrucks;
    } catch {
      return defaultTrucks;
    }
  });

  // Routes / divisions state with localStorage persistence
  const [divisions, setDivisions] = useState(() => {
    try {
      const saved = localStorage.getItem('ecomate_divisions');
      return saved ? JSON.parse(saved) : ['Gampaha South', 'Gampaha North'];
    } catch {
      return ['Gampaha South', 'Gampaha North'];
    }
  });

  // Collection points state with localStorage persistence
  const [collectionPoints, setCollectionPoints] = useState(() => {
    try {
      const saved = localStorage.getItem('ecomate_points');
      return saved ? JSON.parse(saved) : defaultCollectionPoints;
    } catch {
      return defaultCollectionPoints;
    }
  });

  // Modals state
  const [showAddTruckModal, setShowAddTruckModal] = useState(false);
  const [showAddRouteModal, setShowAddRouteModal] = useState(false);

  // New truck form state
  const [newTruck, setNewTruck] = useState({
    id: '',
    division: 'Gampaha South',
    driver: '',
    plateNo: '',
    speed: '20 km/h',
    color: '#10b981'
  });

  // New route form state
  const [newRoute, setNewRoute] = useState({
    name: '',
    division: '',
    wasteType: 'General Waste',
    assignedTruck: 'TRK-002',
    frequency: 'Daily 08:00 AM',
    stops: ''
  });

  // Persist trucks to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('ecomate_trucks', JSON.stringify(trucks));
    } catch (_) {}
  }, [trucks]);

  // Persist divisions to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('ecomate_divisions', JSON.stringify(divisions));
    } catch (_) {}
  }, [divisions]);

  // Persist collection points to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('ecomate_points', JSON.stringify(collectionPoints));
    } catch (_) {}
  }, [collectionPoints]);

  // Toggle GPS tracking state for a truck
  const toggleGps = (truckId) => {
    setTrucks(prev => prev.map(tr => {
      if (tr.id === truckId) {
        const nextGps = !tr.gpsActive;
        try {
          supabase.from('trucks').update({ gps_active: nextGps }).eq('id', truckId).then(() => {}).catch(() => {});
        } catch (_) {}
        setLastSyncedTime(new Date().toLocaleTimeString());
        return {
          ...tr,
          gpsActive: nextGps,
          status: nextGps ? 'Active • Live GPS' : 'Standby • GPS Off'
        };
      }
      return tr;
    }));
  };

  // Add new truck handler
  const handleAddTruckSubmit = (e) => {
    e.preventDefault();
    if (!newTruck.id.trim() || !newTruck.driver.trim()) return;

    const truckToAdd = {
      id: newTruck.id.trim().toUpperCase(),
      division: newTruck.division,
      driver: newTruck.driver.trim(),
      status: 'Standby • GPS Off',
      gpsActive: false,
      currentLocation: 'Municipal Yard / Depot',
      nextStop: 'First Stop Pending',
      speed: newTruck.speed || '0 km/h',
      binsCollected: '0 / 15',
      plateNo: newTruck.plateNo || 'WP-NA-0000',
      color: newTruck.color || '#10b981'
    };

    setTrucks(prev => [...prev, truckToAdd]);
    setSelectedTruck(truckToAdd.id);
    setLastSyncedTime(new Date().toLocaleTimeString());

    try {
      supabase.from('trucks').insert([truckToAdd]).then(() => {}).catch(() => {});
    } catch (_) {}

    setShowAddTruckModal(false);
    setNewTruck({
      id: '',
      division: divisions[0] || 'Gampaha South',
      driver: '',
      plateNo: '',
      speed: '20 km/h',
      color: '#10b981'
    });
  };

  // Add new route handler
  const handleAddRouteSubmit = (e) => {
    e.preventDefault();
    if (!newRoute.division.trim()) return;

    const divName = newRoute.division.trim();
    if (!divisions.includes(divName)) {
      setDivisions(prev => [...prev, divName]);
    }

    const newPoint = {
      id: collectionPoints.length + 1,
      name: newRoute.name.trim() || `${divName} Waste Hub`,
      division: divName,
      status: 'Pending',
      time: newRoute.frequency || '08:00 AM',
      coords: '7.0917° N, 79.9997° E'
    };
    setCollectionPoints(prev => [...prev, newPoint]);
    setLastSyncedTime(new Date().toLocaleTimeString());

    try {
      supabase.from('routes').insert([{
        id: 'RT-' + Date.now(),
        name: newRoute.name,
        division: divName,
        waste_type: newRoute.wasteType
      }]).then(() => {}).catch(() => {});
    } catch (_) {}

    setSelectedDivision(divName);
    setShowAddRouteModal(false);
    setNewRoute({
      name: '',
      division: '',
      wasteType: 'General Waste',
      assignedTruck: trucks[0]?.id || 'TRK-002',
      frequency: 'Daily 08:00 AM',
      stops: ''
    });
  };

  // Filter collection points by selected division
  const filteredPoints = selectedDivision === 'All'
    ? collectionPoints
    : collectionPoints.filter(p => p.division === selectedDivision);

  const activeGpsTrucks = trucks.filter(tr => tr.gpsActive);
  const anyGpsActive = activeGpsTrucks.length > 0;

  // Gampaha Municipal Council OpenStreetMap embed URL
  const mapEmbedUrl = "https://www.openstreetmap.org/export/embed?bbox=79.9500%2C7.0500%2C80.0500%2C7.1400&layer=mapnik&marker=7.0917%2C79.9997";

  return (
    // Root routes map container with Poppins primary font and pairing font families
    <div
      className="ecomate-routes-wrap"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '1.35rem',
        fontFamily: "'Poppins', 'Inter', 'Plus Jakarta Sans', sans-serif",
        color: '#0f172a'
      }}
    >
      {/* Theme styles matching Admin Dashboard hero gradient, lime buttons, green cards, and dark sync footer */}
      <style>{`
        .ecomate-routes-wrap,
        .ecomate-routes-wrap button,
        .ecomate-routes-wrap input,
        .ecomate-routes-wrap select,
        .ecomate-routes-wrap span,
        .ecomate-routes-wrap p,
        .ecomate-routes-wrap label {
          font-family: 'Poppins', 'Inter', 'Plus Jakarta Sans', sans-serif;
        }
        .ecomate-routes-heading {
          font-family: 'Plus Jakarta Sans', 'Poppins', 'Inter', sans-serif;
        }
        .ecomate-routes-mono {
          font-family: 'JetBrains Mono', 'Poppins', 'Inter', monospace;
          font-variant-numeric: tabular-nums;
        }
        .ecomate-routes-hero {
          background: linear-gradient(125deg, #061309 0%, #0b2411 45%, #12481a 82%, #196b20 100%);
          border-radius: 22px;
          padding: 1.65rem 1.85rem;
          color: #ffffff;
          box-shadow: 0 12px 28px rgba(6, 19, 9, 0.14);
        }
        .ecomate-routes-lime-btn {
          background: #9ef01a;
          color: #07190a;
          border: none;
          border-radius: 10px;
          padding: 0.52rem 0.95rem;
          font-weight: 700;
          font-size: 0.82rem;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          transition: all 0.18s ease;
        }
        .ecomate-routes-lime-btn:hover {
          background: #8ce00d;
          transform: translateY(-1px);
        }
        .ecomate-routes-dark-pill-btn {
          background: rgba(255, 255, 255, 0.08);
          color: #f8fafc;
          border: 1px solid rgba(255, 255, 255, 0.16);
          border-radius: 10px;
          padding: 0.52rem 0.9rem;
          font-weight: 600;
          font-size: 0.82rem;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          transition: all 0.18s ease;
        }
        .ecomate-routes-dark-pill-btn:hover {
          background: rgba(255, 255, 255, 0.15);
        }
        .ecomate-routes-card {
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 18px;
          box-shadow: 0 2px 8px rgba(15, 23, 42, 0.03);
        }
        .ecomate-routes-green-btn {
          background: #0d8a2a;
          color: #ffffff;
          border: none;
          border-radius: 10px;
          padding: 0.5rem 0.95rem;
          font-weight: 700;
          font-size: 0.82rem;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          transition: all 0.18s ease;
        }
        .ecomate-routes-green-btn:hover {
          background: #097021;
        }
        .ecomate-routes-outline-btn {
          background: #ffffff;
          color: #0f172a;
          border: 1px solid #cbd5e1;
          border-radius: 10px;
          padding: 0.48rem 0.85rem;
          font-weight: 600;
          font-size: 0.82rem;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          transition: all 0.18s ease;
        }
        .ecomate-routes-outline-btn:hover {
          background: #f0fdf4;
          border-color: #16a34a;
          color: #15803d;
        }
        .ecomate-routes-sync-box {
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
          .ecomate-routes-main-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>

      {/* Dark forest-green hero header matching Admin Dashboard */}
      <div className="ecomate-routes-hero">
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
              <span style={{ width: 7, height: 7, borderRadius: '50%', backgroundColor: '#9ef01a', display: 'inline-block' }} />
              <span>Gampaha Municipal Council • Live Fleet GPS</span>
            </div>

            <h2 className="ecomate-routes-heading" style={{ margin: 0, fontSize: '1.7rem', fontWeight: 800, color: '#ffffff', letterSpacing: '-0.02em' }}>
              {t('routes_title')}
            </h2>
            <p style={{ margin: '5px 0 0', color: 'rgba(226, 232, 240, 0.82)', fontSize: '0.88rem' }}>
              {t('routes_subtitle')}
            </p>
          </div>

          <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="ecomate-routes-dark-pill-btn"
              onClick={() => setShowAddTruckModal(true)}
            >
              <span>🚛</span>
              <span>{t('add_truck')}</span>
            </button>

            <button
              type="button"
              className="ecomate-routes-lime-btn"
              onClick={() => setShowAddRouteModal(true)}
            >
              <span>➕</span>
              <span>{t('add_route')}</span>
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginLeft: '4px' }}>
              <label style={{ fontSize: '0.8rem', fontWeight: 600, color: '#e2e8f0' }}>
                {t('division')}:
              </label>
              <select
                value={selectedDivision}
                onChange={(e) => setSelectedDivision(e.target.value)}
                style={{
                  height: '36px',
                  padding: '0 0.8rem',
                  borderRadius: '10px',
                  border: '1px solid rgba(255, 255, 255, 0.22)',
                  backgroundColor: '#0b2411',
                  color: '#ffffff',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                <option value="All">{t('all_divisions')} (Gampaha MC)</option>
                {divisions.map(div => (
                  <option key={div} value={div}>{div}</option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Main grid: OpenStreetMap live view + Active trucks & collection points */}
      <div
        className="ecomate-routes-main-grid"
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(320px, 2fr) minmax(280px, 1fr)',
          gap: '1.35rem',
          alignItems: 'stretch'
        }}
      >
        {/* Left: OpenStreetMap iframe container */}
        <div className="ecomate-routes-card" style={{ padding: '1.1rem', display: 'flex', flexDirection: 'column', minHeight: '540px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.8rem', padding: '0 0.35rem', gap: '0.5rem', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{
                display: 'inline-block',
                width: '10px',
                height: '10px',
                borderRadius: '50%',
                backgroundColor: anyGpsActive ? '#16a34a' : '#f59e0b'
              }} />
              <strong className="ecomate-routes-heading" style={{ fontSize: '0.95rem', fontWeight: 700, color: '#0f172a' }}>
                {t('live_osm')}
              </strong>
            </div>

            <a
              href="https://www.openstreetmap.org/#map=14/7.0917/79.9997"
              target="_blank"
              rel="noreferrer"
              style={{ fontSize: '0.8rem', color: '#0d8a2a', textDecoration: 'none', fontWeight: 700 }}
            >
              {t('fullscreen_map')} ↗
            </a>
          </div>

          <div style={{ position: 'relative', width: '100%', flex: 1, borderRadius: '14px', overflow: 'hidden', border: '1px solid #e2e8f0' }}>
            <iframe
              title="Gampaha Waste Collection Map"
              width="100%"
              height="100%"
              src={mapEmbedUrl}
              style={{ border: 0, minHeight: '470px', display: 'block' }}
            />

            {/* Floating GPS status overlay card */}
            <div style={{
              position: 'absolute',
              top: '12px',
              left: '12px',
              backgroundColor: 'rgba(255, 255, 255, 0.96)',
              backdropFilter: 'blur(8px)',
              padding: '12px 15px',
              borderRadius: '14px',
              boxShadow: '0 8px 20px rgba(15, 23, 42, 0.12)',
              fontSize: '0.82rem',
              maxWidth: '300px',
              border: '1px solid #e2e8f0'
            }}>
              {anyGpsActive ? (
                <>
                  <div style={{ fontWeight: 800, color: '#15803d', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#16a34a' }} />
                    <span>🚛 {t('active_route')}:</span>
                  </div>
                  {activeGpsTrucks.map(tr => (
                    <div key={tr.id} style={{ marginBottom: '6px', borderBottom: '1px solid #f1f5f9', paddingBottom: '4px' }}>
                      <strong className="ecomate-routes-mono">{tr.id}</strong> ({tr.division}) • <span style={{ color: '#0d8a2a', fontWeight: 700 }}>LIVE GPS</span>
                      <div style={{ color: '#64748b', fontSize: '0.76rem' }}>{t('next_stop')}: {tr.nextStop}</div>
                    </div>
                  ))}
                </>
              ) : (
                <>
                  <div style={{ fontWeight: 700, color: '#b45309', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#f59e0b' }} />
                    <span>🛰️ {t('gps_offline')}</span>
                  </div>
                  <div style={{ color: '#64748b', fontSize: '0.76rem', lineHeight: 1.45 }}>
                    {t('awaiting_gps_trucks')}
                  </div>
                  <div style={{ marginTop: '8px' }}>
                    <button
                      type="button"
                      className="ecomate-routes-outline-btn"
                      style={{ fontSize: '0.74rem', padding: '4px 9px', borderRadius: '8px' }}
                      onClick={() => toggleGps(trucks[0]?.id || 'TRK-002')}
                    >
                      <span>▶</span>
                      <span>{t('turn_on_gps')} ({trucks[0]?.id || 'TRK-002'})</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Right column: Active trucks & collection points */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
          {/* Active trucks card */}
          <div className="ecomate-routes-card" style={{ padding: '1.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <div style={{ width: 32, height: 32, borderRadius: '9px', backgroundColor: '#dcfce7', color: '#15803d', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.95rem' }}>🚛</div>
                <h3 className="ecomate-routes-heading" style={{ margin: 0, fontSize: '1.02rem', fontWeight: 800, color: '#0f172a' }}>
                  {t('active_trucks')} ({trucks.length})
                </h3>
              </div>

              <button
                type="button"
                className="ecomate-routes-outline-btn"
                style={{ fontSize: '0.74rem', padding: '4px 9px', borderRadius: '8px' }}
                onClick={() => setShowAddTruckModal(true)}
              >
                {t('add_truck')}
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem', maxHeight: '280px', overflowY: 'auto' }}>
              {trucks.map(truck => {
                const isSelected = selectedTruck === truck.id;
                return (
                  <div
                    key={truck.id}
                    onClick={() => setSelectedTruck(truck.id)}
                    style={{
                      padding: '0.85rem',
                      borderRadius: '12px',
                      border: `1.5px solid ${isSelected ? '#0d8a2a' : '#e2e8f0'}`,
                      backgroundColor: isSelected ? '#f0fdf4' : '#ffffff',
                      cursor: 'pointer',
                      transition: 'all 0.18s ease'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                      <span className="ecomate-routes-mono" style={{ fontWeight: 800, color: '#0d8a2a', fontSize: '0.95rem' }}>
                        {truck.id}
                      </span>
                      <span style={{
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        color: truck.gpsActive ? '#15803d' : '#475569',
                        backgroundColor: truck.gpsActive ? '#dcfce7' : '#f1f5f9',
                        padding: '2px 8px',
                        borderRadius: '999px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px'
                      }}>
                        <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: truck.gpsActive ? '#16a34a' : '#94a3b8' }} />
                        <span>{truck.gpsActive ? t('gps_live_active') : t('gps_offline')}</span>
                      </span>
                    </div>

                    <div style={{ fontSize: '0.84rem', marginTop: '6px', fontWeight: 700, color: '#0f172a' }}>
                      {t('driver')}: {truck.driver}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                      {t('route')}: {truck.division}
                    </div>

                    <div style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      fontSize: '0.76rem',
                      color: '#64748b',
                      marginTop: '8px',
                      borderTop: '1px solid #e2e8f0',
                      paddingTop: '7px',
                      gap: '6px',
                      flexWrap: 'wrap'
                    }}>
                      <span className="ecomate-routes-mono">{t('speed')}: {truck.speed}</span>
                      <span className="ecomate-routes-mono">{t('bins')}: {truck.binsCollected}</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleGps(truck.id);
                        }}
                        style={{
                          backgroundColor: truck.gpsActive ? '#fef2f2' : '#dcfce7',
                          color: truck.gpsActive ? '#dc2626' : '#15803d',
                          border: truck.gpsActive ? '1px solid #fecaca' : '1px solid #86efac',
                          padding: '3px 9px',
                          borderRadius: '7px',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          cursor: 'pointer'
                        }}
                      >
                        {truck.gpsActive ? t('turn_off_gps') : t('turn_on_gps')}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Collection points checklist card */}
          <div className="ecomate-routes-card" style={{ padding: '1.25rem', flex: 1, overflowY: 'auto', maxHeight: '250px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.8rem' }}>
              <div style={{ width: 32, height: 32, borderRadius: '9px', backgroundColor: '#dcfce7', color: '#15803d', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.95rem' }}>📍</div>
              <h3 className="ecomate-routes-heading" style={{ margin: 0, fontSize: '1.02rem', fontWeight: 800, color: '#0f172a' }}>
                {t('collection_points')} ({filteredPoints.length})
              </h3>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
              {filteredPoints.map(point => (
                <div
                  key={point.id}
                  style={{
                    padding: '0.65rem 0.8rem',
                    borderRadius: '10px',
                    backgroundColor: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    borderLeft: `4px solid ${point.status === 'Collected' ? '#16a34a' : point.status === 'In Progress' ? '#f59e0b' : '#94a3b8'}`
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                    <span style={{ fontWeight: 700, fontSize: '0.8rem', color: '#0f172a' }}>{point.name}</span>
                    <span style={{
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      padding: '2px 7px',
                      borderRadius: '999px',
                      whiteSpace: 'nowrap',
                      backgroundColor: point.status === 'Collected' ? '#dcfce7' : point.status === 'In Progress' ? '#fef3c7' : '#e2e8f0',
                      color: point.status === 'Collected' ? '#15803d' : point.status === 'In Progress' ? '#92400e' : '#334155'
                    }}>
                      {point.status === 'Collected' ? t('collected') : point.status === 'In Progress' ? t('in_progress') : t('pending')}
                    </span>
                  </div>
                  <div className="ecomate-routes-mono" style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '3px' }}>
                    {point.time} • {point.division}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Dark live telemetry sync footer card matching dashboard bottom card */}
      <div className="ecomate-routes-sync-box">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <span
            style={{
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
            }}
          >
            ✓
          </span>
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: '#ffffff' }}>
              OpenStreetMap & Fleet GPS Telemetry Active
            </div>
            <div style={{ fontSize: '0.78rem', color: 'rgba(203, 213, 225, 0.8)' }}>
              Truck positions, collection checkpoints, and divisions synced with local storage and Supabase.
            </div>
          </div>
        </div>
        <div className="ecomate-routes-mono" style={{ fontSize: '0.78rem', color: '#a3e635' }}>
          Last Synced: {lastSyncedTime} • GPS Active: {activeGpsTrucks.length}/{trucks.length}
        </div>
      </div>

      {/* Modal: Add new truck */}
      {showAddTruckModal && (
        <div style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: 'rgba(7, 25, 10, 0.52)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          zIndex: 9999,
          padding: '1rem'
        }}>
          <div className="ecomate-routes-card" style={{ width: '430px', maxWidth: '100%', padding: '1.75rem', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.14)' }}>
            <h3 className="ecomate-routes-heading" style={{ margin: '0 0 1.1rem', fontSize: '1.2rem', fontWeight: 800, color: '#0f172a' }}>
              {t('modal_add_truck_title')}
            </h3>
            <form onSubmit={handleAddTruckSubmit}>
              <div style={{ marginBottom: '0.9rem' }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>
                  {t('truck_id')} *
                </label>
                <input
                  type="text"
                  placeholder="e.g. TRK-003"
                  value={newTruck.id}
                  onChange={(e) => setNewTruck({ ...newTruck, id: e.target.value })}
                  required
                  style={{ width: '100%', boxSizing: 'border-box', height: '38px', padding: '0 0.85rem', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '0.85rem' }}
                />
              </div>

              <div style={{ marginBottom: '0.9rem' }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>
                  {t('driver_name')} *
                </label>
                <input
                  type="text"
                  placeholder="e.g. Sunil Shantha"
                  value={newTruck.driver}
                  onChange={(e) => setNewTruck({ ...newTruck, driver: e.target.value })}
                  required
                  style={{ width: '100%', boxSizing: 'border-box', height: '38px', padding: '0 0.85rem', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '0.85rem' }}
                />
              </div>

              <div style={{ marginBottom: '0.9rem' }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>
                  {t('assigned_division')}
                </label>
                <select
                  value={newTruck.division}
                  onChange={(e) => setNewTruck({ ...newTruck, division: e.target.value })}
                  style={{ width: '100%', height: '38px', padding: '0 0.75rem', borderRadius: '10px', border: '1px solid #cbd5e1', backgroundColor: '#ffffff', fontSize: '0.85rem' }}
                >
                  {divisions.map(div => (
                    <option key={div} value={div}>{div}</option>
                  ))}
                </select>
              </div>

              <div style={{ marginBottom: '1rem' }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>
                  {t('waste_capacity')}
                </label>
                <input
                  type="text"
                  placeholder="e.g. WP-LH-8822 • 4 Tons"
                  value={newTruck.plateNo}
                  onChange={(e) => setNewTruck({ ...newTruck, plateNo: e.target.value })}
                  style={{ width: '100%', boxSizing: 'border-box', height: '38px', padding: '0 0.85rem', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '0.85rem' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem', marginTop: '1.25rem' }}>
                <button
                  type="button"
                  className="ecomate-routes-outline-btn"
                  onClick={() => setShowAddTruckModal(false)}
                >
                  {t('cancel')}
                </button>
                <button type="submit" className="ecomate-routes-green-btn">
                  {t('save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Add new route */}
      {showAddRouteModal && (
        <div style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: 'rgba(7, 25, 10, 0.52)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          zIndex: 9999,
          padding: '1rem'
        }}>
          <div className="ecomate-routes-card" style={{ width: '430px', maxWidth: '100%', padding: '1.75rem', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.14)' }}>
            <h3 className="ecomate-routes-heading" style={{ margin: '0 0 1.1rem', fontSize: '1.2rem', fontWeight: 800, color: '#0f172a' }}>
              {t('modal_add_route_title')}
            </h3>
            <form onSubmit={handleAddRouteSubmit}>
              <div style={{ marginBottom: '0.9rem' }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>
                  {t('route_name')} *
                </label>
                <input
                  type="text"
                  placeholder="e.g. Gampaha East Bypass Route"
                  value={newRoute.name}
                  onChange={(e) => setNewRoute({ ...newRoute, name: e.target.value })}
                  required
                  style={{ width: '100%', boxSizing: 'border-box', height: '38px', padding: '0 0.85rem', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '0.85rem' }}
                />
              </div>

              <div style={{ marginBottom: '0.9rem' }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>
                  {t('division')} *
                </label>
                <input
                  type="text"
                  placeholder="e.g. Gampaha East"
                  value={newRoute.division}
                  onChange={(e) => setNewRoute({ ...newRoute, division: e.target.value })}
                  required
                  style={{ width: '100%', boxSizing: 'border-box', height: '38px', padding: '0 0.85rem', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '0.85rem' }}
                />
              </div>

              <div style={{ marginBottom: '0.9rem' }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>
                  {t('waste_type')}
                </label>
                <select
                  value={newRoute.wasteType}
                  onChange={(e) => setNewRoute({ ...newRoute, wasteType: e.target.value })}
                  style={{ width: '100%', height: '38px', padding: '0 0.75rem', borderRadius: '10px', border: '1px solid #cbd5e1', backgroundColor: '#ffffff', fontSize: '0.85rem' }}
                >
                  <option value="General Waste">General Waste</option>
                  <option value="Organic Waste">Organic Waste</option>
                  <option value="Recyclable Plastic & Paper">Recyclable Plastic & Paper</option>
                  <option value="Hazardous / Electronic">Hazardous / Electronic</option>
                </select>
              </div>

              <div style={{ marginBottom: '1rem' }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>
                  {t('frequency')}
                </label>
                <input
                  type="text"
                  placeholder="e.g. Every Tue & Fri • 08:30 AM"
                  value={newRoute.frequency}
                  onChange={(e) => setNewRoute({ ...newRoute, frequency: e.target.value })}
                  style={{ width: '100%', boxSizing: 'border-box', height: '38px', padding: '0 0.85rem', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '0.85rem' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem', marginTop: '1.25rem' }}>
                <button
                  type="button"
                  className="ecomate-routes-outline-btn"
                  onClick={() => setShowAddRouteModal(false)}
                >
                  {t('cancel')}
                </button>
                <button type="submit" className="ecomate-routes-green-btn">
                  {t('save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default RoutesMap;