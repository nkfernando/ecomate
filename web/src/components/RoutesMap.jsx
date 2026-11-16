import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../supabaseClient';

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

const defaultCollectionPoints = [
  { id: 1, name: 'Gampaha Central Market & Bus Stand', division: 'Gampaha South', status: 'Collected', time: '07:30 AM', coords: '7.0917° N, 79.9997° E' },
  { id: 2, name: 'Bandarawatta Junction Waste Hub', division: 'Gampaha South', status: 'Collected', time: '08:15 AM', coords: '7.0850° N, 79.9910° E' },
  { id: 3, name: 'Miriswatta Commercial Bin Center', division: 'Gampaha South', status: 'In Progress', time: 'Next Stop (~10 min)', coords: '7.0810° N, 80.0150° E' },
  { id: 4, name: 'Yakkala Road Residential Point', division: 'Gampaha South', status: 'Pending', time: '09:30 AM', coords: '7.0890° N, 80.0350° E' },
  { id: 5, name: 'Asgiriya Community Center Bins', division: 'Gampaha North', status: 'In Progress', time: 'Current Stop', coords: '7.1080° N, 80.0020° E' },
  { id: 6, name: 'Gampaha General Hospital Zone', division: 'Gampaha North', status: 'Pending', time: '10:45 AM', coords: '7.0980° N, 80.0070° E' },
  { id: 7, name: 'Oruthota Road Green Waste Point', division: 'Gampaha North', status: 'Pending', time: '11:30 AM', coords: '7.1150° N, 80.0140° E' },
];

const RoutesMap = () => {
  const { t } = useTranslation();
  const [selectedDivision, setSelectedDivision] = useState('All');
  const [selectedTruck, setSelectedTruck] = useState('TRK-002');

  // Trucks state with local storage persistence
  const [trucks, setTrucks] = useState(() => {
    try {
      const saved = localStorage.getItem('ecomate_trucks');
      return saved ? JSON.parse(saved) : defaultTrucks;
    } catch {
      return defaultTrucks;
    }
  });

  // Routes / Divisions state
  const [divisions, setDivisions] = useState(() => {
    try {
      const saved = localStorage.getItem('ecomate_divisions');
      return saved ? JSON.parse(saved) : ['Gampaha South', 'Gampaha North'];
    } catch {
      return ['Gampaha South', 'Gampaha North'];
    }
  });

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

  // New Truck Form
  const [newTruck, setNewTruck] = useState({
    id: '',
    division: 'Gampaha South',
    driver: '',
    plateNo: '',
    speed: '20 km/h',
    color: '#10b981'
  });

  // New Route Form
  const [newRoute, setNewRoute] = useState({
    name: '',
    division: '',
    wasteType: 'General Waste',
    assignedTruck: 'TRK-002',
    frequency: 'Daily 08:00 AM',
    stops: ''
  });

  // Persist trucks
  useEffect(() => {
    try {
      localStorage.setItem('ecomate_trucks', JSON.stringify(trucks));
    } catch (_) {}
  }, [trucks]);

  // Persist divisions
  useEffect(() => {
    try {
      localStorage.setItem('ecomate_divisions', JSON.stringify(divisions));
    } catch (_) {}
  }, [divisions]);

  // Persist points
  useEffect(() => {
    try {
      localStorage.setItem('ecomate_points', JSON.stringify(collectionPoints));
    } catch (_) {}
  }, [collectionPoints]);

  // Toggle GPS for a truck
  const toggleGps = (truckId) => {
    setTrucks(prev => prev.map(tr => {
      if (tr.id === truckId) {
        const nextGps = !tr.gpsActive;
        // Optionally update Supabase if online
        try {
          supabase.from('trucks').update({ gps_active: nextGps }).eq('id', truckId).then(() => {}).catch(() => {});
        } catch (_) {}
        return {
          ...tr,
          gpsActive: nextGps,
          status: nextGps ? 'Active • Live GPS' : 'Standby • GPS Off'
        };
      }
      return tr;
    }));
  };

  // Add Truck Handler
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

    // Attempt save to Supabase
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

  // Add Route Handler
  const handleAddRouteSubmit = (e) => {
    e.preventDefault();
    if (!newRoute.division.trim()) return;

    const divName = newRoute.division.trim();
    if (!divisions.includes(divName)) {
      setDivisions(prev => [...prev, divName]);
    }

    // Add default collection points for new route
    const newPoint = {
      id: collectionPoints.length + 1,
      name: newRoute.name.trim() || `${divName} Waste Hub`,
      division: divName,
      status: 'Pending',
      time: newRoute.frequency || '08:00 AM',
      coords: '7.0917° N, 79.9997° E'
    };
    setCollectionPoints(prev => [...prev, newPoint]);

    // Attempt save to Supabase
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

  const filteredPoints = selectedDivision === 'All' 
    ? collectionPoints 
    : collectionPoints.filter(p => p.division === selectedDivision);

  const activeGpsTrucks = trucks.filter(tr => tr.gpsActive);
  const anyGpsActive = activeGpsTrucks.length > 0;

  // Gampaha Municipal Council coordinates
  const mapEmbedUrl = "https://www.openstreetmap.org/export/embed?bbox=79.9500%2C7.0500%2C80.0500%2C7.1400&layer=mapnik&marker=7.0917%2C79.9997";

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Header bar */}
      <div className="card glass" style={{ padding: '1.25rem 1.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text)' }}>
            {t('routes_title')}
          </h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: '4px' }}>
            {t('routes_subtitle')}
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
          {/* Action buttons to Add Route and Add Truck */}
          <button 
            className="btn btn-outline" 
            style={{ padding: '0.5rem 0.9rem', fontSize: '0.85rem', fontWeight: 700 }}
            onClick={() => setShowAddTruckModal(true)}
          >
            {t('add_truck')}
          </button>
          <button 
            className="btn btn-primary" 
            style={{ padding: '0.5rem 0.9rem', fontSize: '0.85rem', fontWeight: 700 }}
            onClick={() => setShowAddRouteModal(true)}
          >
            {t('add_route')}
          </button>

          <label style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-muted)', marginLeft: '6px' }}>
            {t('division')}:
          </label>
          <select 
            className="input-field" 
            style={{ width: 'auto', marginBottom: 0, padding: '0.5rem 1rem' }}
            value={selectedDivision}
            onChange={(e) => setSelectedDivision(e.target.value)}
          >
            <option value="All">{t('all_divisions')} (Gampaha MC)</option>
            {divisions.map(div => (
              <option key={div} value={div}>{div}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Grid: Map & Live Tracking */}
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '1.5rem' }}>
        {/* Left: OpenStreetMap iframe container */}
        <div className="card glass" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', minHeight: '540px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', padding: '0 0.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ 
                display: 'inline-block', 
                width: '10px', 
                height: '10px', 
                borderRadius: '50%', 
                backgroundColor: anyGpsActive ? '#10b981' : '#f59e0b', 
                animation: anyGpsActive ? 'pulse 1.5s infinite' : 'none' 
              }}></span>
              <strong style={{ fontSize: '0.95rem' }}>{t('live_osm')}</strong>
            </div>
            <a 
              href="https://www.openstreetmap.org/#map=14/7.0917/79.9997" 
              target="_blank" 
              rel="noreferrer"
              style={{ fontSize: '0.8rem', color: 'var(--primary-dark)', textDecoration: 'none', fontWeight: 600 }}
            >
              {t('fullscreen_map')}
            </a>
          </div>

          <div style={{ position: 'relative', width: '100%', flex: 1, borderRadius: '12px', overflow: 'hidden', border: '1px solid var(--border)' }}>
            <iframe 
              title="Gampaha Waste Collection Map"
              width="100%" 
              height="100%" 
              src={mapEmbedUrl} 
              style={{ border: 0, minHeight: '460px' }}
            />

            {/* Floating Live Overlay Card: Only shows active GPS trucks! */}
            <div style={{
              position: 'absolute',
              top: '12px',
              left: '12px',
              backgroundColor: 'rgba(255, 255, 255, 0.94)',
              backdropFilter: 'blur(10px)',
              padding: '12px 16px',
              borderRadius: '12px',
              boxShadow: '0 4px 16px rgba(0,0,0,0.12)',
              fontSize: '0.825rem',
              maxWidth: '300px',
              border: '1px solid rgba(0,0,0,0.08)'
            }}>
              {anyGpsActive ? (
                <>
                  <div style={{ fontWeight: 800, color: '#065f46', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#10b981' }}></span>
                    🚛 {t('active_route')}:
                  </div>
                  {activeGpsTrucks.map(tr => (
                    <div key={tr.id} style={{ marginBottom: '6px', borderBottom: '1px solid #f1f5f9', paddingBottom: '4px' }}>
                      <strong>{tr.id}</strong> ({tr.division}) • <span style={{ color: '#059669', fontWeight: 700 }}>LIVE GPS</span>
                      <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>{t('next_stop')}: {tr.nextStop}</div>
                    </div>
                  ))}
                </>
              ) : (
                <>
                  <div style={{ fontWeight: 700, color: '#b45309', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#f59e0b' }}></span>
                    🛰️ {t('gps_offline')}
                  </div>
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.775rem', lineHeight: 1.4 }}>
                    {t('awaiting_gps_trucks')}
                  </div>
                  <div style={{ marginTop: '8px' }}>
                    <button 
                      className="btn btn-outline" 
                      style={{ fontSize: '0.75rem', padding: '3px 8px', borderRadius: '6px' }}
                      onClick={() => toggleGps(trucks[0]?.id || 'TRK-002')}
                    >
                      ▶ {t('turn_on_gps')} ({trucks[0]?.id || 'TRK-002'})
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Right: Truck & Collection Status */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {/* Active Trucks */}
          <div className="card glass" style={{ padding: '1.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem' }}>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>
                {t('active_trucks')} ({trucks.length})
              </h3>
              <button 
                className="btn btn-outline" 
                style={{ fontSize: '0.75rem', padding: '3px 8px' }}
                onClick={() => setShowAddTruckModal(true)}
              >
                {t('add_truck')}
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', maxHeight: '280px', overflowY: 'auto' }}>
              {trucks.map(truck => (
                <div 
                  key={truck.id}
                  onClick={() => setSelectedTruck(truck.id)}
                  style={{
                    padding: '0.875rem',
                    borderRadius: '10px',
                    border: `2px solid ${selectedTruck === truck.id ? truck.color : 'transparent'}`,
                    backgroundColor: selectedTruck === truck.id ? '#f0fdf4' : 'var(--background)',
                    cursor: 'pointer',
                    transition: 'all 0.2s'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: 800, color: truck.color, fontSize: '1rem' }}>{truck.id}</span>
                    <span style={{ 
                      fontSize: '0.725rem', 
                      fontWeight: 700, 
                      color: truck.gpsActive ? '#065f46' : '#64748b', 
                      backgroundColor: truck.gpsActive ? '#d1fae5' : '#f1f5f9', 
                      padding: '2px 8px', 
                      borderRadius: '999px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px'
                    }}>
                      <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: truck.gpsActive ? '#10b981' : '#94a3b8' }}></span>
                      {truck.gpsActive ? t('gps_live_active') : t('gps_offline')}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.85rem', marginTop: '6px', fontWeight: 600 }}>{t('driver')}: {truck.driver}</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{t('route')}: {truck.division}</div>
                  
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.775rem', color: 'var(--text-muted)', marginTop: '6px', borderTop: '1px solid var(--border)', paddingTop: '6px' }}>
                    <span>{t('speed')}: {truck.speed}</span>
                    <span>{t('bins')}: {truck.binsCollected}</span>
                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleGps(truck.id);
                      }}
                      style={{
                        background: truck.gpsActive ? '#fee2e2' : '#d1fae5',
                        color: truck.gpsActive ? '#dc2626' : '#059669',
                        border: 'none',
                        padding: '3px 8px',
                        borderRadius: '6px',
                        fontSize: '0.725rem',
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      {truck.gpsActive ? t('turn_off_gps') : t('turn_on_gps')}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Collection Points Checklist */}
          <div className="card glass" style={{ padding: '1.25rem', flex: 1, overflowY: 'auto', maxHeight: '250px' }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '0.75rem' }}>
              {t('collection_points')} ({filteredPoints.length})
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {filteredPoints.map(point => (
                <div 
                  key={point.id} 
                  style={{ 
                    padding: '0.6rem 0.75rem', 
                    borderRadius: '8px', 
                    backgroundColor: 'var(--background)',
                    borderLeft: `4px solid ${point.status === 'Collected' ? '#10b981' : point.status === 'In Progress' ? '#f59e0b' : '#94a3b8'}`
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <span style={{ fontWeight: 600, fontSize: '0.825rem' }}>{point.name}</span>
                    <span style={{
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      padding: '2px 6px',
                      borderRadius: '4px',
                      backgroundColor: point.status === 'Collected' ? '#d1fae5' : point.status === 'In Progress' ? '#fef3c7' : '#f1f5f9',
                      color: point.status === 'Collected' ? '#065f46' : point.status === 'In Progress' ? '#92400e' : '#475569'
                    }}>
                      {point.status === 'Collected' ? t('collected') : point.status === 'In Progress' ? t('in_progress') : t('pending')}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                    {point.time} • {point.division}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Modal: Add New Truck */}
      {showAddTruckModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.5)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          zIndex: 9999
        }}>
          <div className="card glass" style={{ width: '420px', maxWidth: '90%', padding: '1.75rem', backgroundColor: '#fff' }}>
            <h3 style={{ fontSize: '1.25rem', fontWeight: 800, marginBottom: '1rem' }}>
              {t('modal_add_truck_title')}
            </h3>
            <form onSubmit={handleAddTruckSubmit}>
              <div style={{ marginBottom: '1rem' }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                  {t('truck_id')} *
                </label>
                <input 
                  type="text" 
                  className="input-field" 
                  placeholder="e.g. TRK-003" 
                  value={newTruck.id}
                  onChange={(e) => setNewTruck({ ...newTruck, id: e.target.value })}
                  required
                />
              </div>

              <div style={{ marginBottom: '1rem' }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                  {t('driver_name')} *
                </label>
                <input 
                  type="text" 
                  className="input-field" 
                  placeholder="e.g. Sunil Shantha" 
                  value={newTruck.driver}
                  onChange={(e) => setNewTruck({ ...newTruck, driver: e.target.value })}
                  required
                />
              </div>

              <div style={{ marginBottom: '1rem' }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                  {t('assigned_division')}
                </label>
                <select 
                  className="input-field"
                  value={newTruck.division}
                  onChange={(e) => setNewTruck({ ...newTruck, division: e.target.value })}
                >
                  {divisions.map(div => (
                    <option key={div} value={div}>{div}</option>
                  ))}
                </select>
              </div>

              <div style={{ marginBottom: '1rem' }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                  {t('waste_capacity')}
                </label>
                <input 
                  type="text" 
                  className="input-field" 
                  placeholder="e.g. WP-LH-8822 • 4 Tons" 
                  value={newTruck.plateNo}
                  onChange={(e) => setNewTruck({ ...newTruck, plateNo: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.5rem' }}>
                <button 
                  type="button" 
                  className="btn btn-outline" 
                  onClick={() => setShowAddTruckModal(false)}
                >
                  {t('cancel')}
                </button>
                <button type="submit" className="btn btn-primary">
                  {t('save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Add New Route */}
      {showAddRouteModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.5)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          zIndex: 9999
        }}>
          <div className="card glass" style={{ width: '420px', maxWidth: '90%', padding: '1.75rem', backgroundColor: '#fff' }}>
            <h3 style={{ fontSize: '1.25rem', fontWeight: 800, marginBottom: '1rem' }}>
              {t('modal_add_route_title')}
            </h3>
            <form onSubmit={handleAddRouteSubmit}>
              <div style={{ marginBottom: '1rem' }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                  {t('route_name')} *
                </label>
                <input 
                  type="text" 
                  className="input-field" 
                  placeholder="e.g. Gampaha East Bypass Route" 
                  value={newRoute.name}
                  onChange={(e) => setNewRoute({ ...newRoute, name: e.target.value })}
                  required
                />
              </div>

              <div style={{ marginBottom: '1rem' }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                  {t('division')} *
                </label>
                <input 
                  type="text" 
                  className="input-field" 
                  placeholder="e.g. Gampaha East" 
                  value={newRoute.division}
                  onChange={(e) => setNewRoute({ ...newRoute, division: e.target.value })}
                  required
                />
              </div>

              <div style={{ marginBottom: '1rem' }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                  {t('waste_type')}
                </label>
                <select 
                  className="input-field"
                  value={newRoute.wasteType}
                  onChange={(e) => setNewRoute({ ...newRoute, wasteType: e.target.value })}
                >
                  <option value="General Waste">General Waste</option>
                  <option value="Organic Waste">Organic Waste</option>
                  <option value="Recyclable Plastic & Paper">Recyclable Plastic & Paper</option>
                  <option value="Hazardous / Electronic">Hazardous / Electronic</option>
                </select>
              </div>

              <div style={{ marginBottom: '1rem' }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                  {t('frequency')}
                </label>
                <input 
                  type="text" 
                  className="input-field" 
                  placeholder="e.g. Every Tue & Fri • 08:30 AM" 
                  value={newRoute.frequency}
                  onChange={(e) => setNewRoute({ ...newRoute, frequency: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.5rem' }}>
                <button 
                  type="button" 
                  className="btn btn-outline" 
                  onClick={() => setShowAddRouteModal(false)}
                >
                  {t('cancel')}
                </button>
                <button type="submit" className="btn btn-primary">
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
