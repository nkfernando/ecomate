import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../supabaseClient';

const TAG_OPTIONS = [
  { label: 'Notice', color: '#10b981', bg: '#ecfdf5', border: '#a7f3d0' },
  { label: 'Event', color: '#3b82f6', bg: '#eff6ff', border: '#bfdbfe' },
  { label: 'Urgent', color: '#ef4444', bg: '#fef2f2', border: '#fecaca' },
  { label: 'Alert', color: '#f59e0b', bg: '#fffbeb', border: '#fde68a' },
  { label: 'Maintenance', color: '#8b5cf6', bg: '#f5f3ff', border: '#ddd6fe' },
];

const CATEGORIES = [
  'Municipal Council',
  'Waste Collection',
  'Public Health',
  'Recycling & Environment',
  'General',
];

const NewsManagement = () => {
  const { t } = useTranslation();

  const [newsList, setNewsList] = useState(() => {
    try {
      const saved = localStorage.getItem('ecomate_news');
      if (saved) return JSON.parse(saved);
    } catch (_) {}
    return [];
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState('All');
  const [isSyncing, setIsSyncing] = useState(false);
  const [dbStatusMsg, setDbStatusMsg] = useState('Connected to Supabase');
  const [lastSyncedTime, setLastSyncedTime] = useState(new Date().toLocaleTimeString());
  const [alertBanner, setAlertBanner] = useState(null);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState('create'); // 'create' | 'edit'
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    tag: 'Notice',
    category: 'Municipal Council',
    priority: 'Normal',
    author: 'Gampaha Municipal Council',
    date: new Date().toISOString().split('T')[0],
  });

  // Delete State
  const [deleteId, setDeleteId] = useState(null);

  // Persist to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('ecomate_news', JSON.stringify(newsList));
    } catch (_) {}
  }, [newsList]);

  // Fetch from Supabase
  const fetchNewsFromDb = async () => {
    setIsSyncing(true);
    try {
      const { data, error } = await supabase
        .from('news')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        setDbStatusMsg(`Local Mode (${error.message})`);
      } else if (data) {
        setNewsList(data);
        localStorage.setItem('ecomate_news', JSON.stringify(data));
        setDbStatusMsg('Supabase Synced (public.news)');
        setLastSyncedTime(new Date().toLocaleTimeString());
      }
    } catch (err) {
      setDbStatusMsg('Local Storage Mode');
    } finally {
      setIsSyncing(false);
    }
  };

  // Realtime subscription
  useEffect(() => {
    fetchNewsFromDb();

    let channel = null;
    try {
      channel = supabase
        .channel('public:news-web')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'news' }, (payload) => {
          setAlertBanner({
            type: 'info',
            text: `Real-time update: News ${payload.eventType} detected!`,
          });
          setTimeout(() => setAlertBanner(null), 3500);
          fetchNewsFromDb();
        })
        .subscribe();
    } catch (_) {}

    return () => {
      if (channel) {
        try {
          supabase.removeChannel(channel);
        } catch (_) {}
      }
    };
  }, []);

  // Filtered news
  const filteredNews = useMemo(() => {
    return newsList.filter((item) => {
      if (selectedTag !== 'All' && item.tag !== selectedTag) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesTitle = (item.title || '').toLowerCase().includes(q);
        const matchesDesc = (item.description || '').toLowerCase().includes(q);
        const matchesCat = (item.category || '').toLowerCase().includes(q);
        if (!matchesTitle && !matchesDesc && !matchesCat) return false;
      }
      return true;
    });
  }, [newsList, selectedTag, searchQuery]);

  // Open Create Modal
  const openCreateModal = () => {
    setModalMode('create');
    setEditingId(null);
    setFormData({
      title: '',
      description: '',
      tag: 'Notice',
      category: 'Municipal Council',
      priority: 'Normal',
      author: 'Gampaha Municipal Council',
      date: new Date().toISOString().split('T')[0],
    });
    setIsModalOpen(true);
  };

  // Open Edit Modal
  const openEditModal = (item) => {
    setModalMode('edit');
    setEditingId(item.id);
    setFormData({
      title: item.title,
      description: item.description,
      tag: item.tag || 'Notice',
      category: item.category || 'Municipal Council',
      priority: item.priority || 'Normal',
      author: item.author || 'Gampaha Municipal Council',
      date: item.date || new Date().toISOString().split('T')[0],
    });
    setIsModalOpen(true);
  };

  // Submit Handler
  const handleSubmitForm = async (e) => {
    e.preventDefault();
    if (!formData.title.trim() || !formData.description.trim()) return;

    if (modalMode === 'create') {
      const newId = 'news-' + Date.now();
      const newArticle = {
        id: newId,
        ...formData,
        created_at: new Date().toISOString(),
      };

      setNewsList((prev) => [newArticle, ...prev]);
      setAlertBanner({
        type: 'success',
        text: `News article published: "${formData.title}"`,
      });

      // Save to Supabase
      try {
        const { error } = await supabase.from('news').insert([
          {
            title: formData.title.trim(),
            description: formData.description.trim(),
            tag: formData.tag,
            category: formData.category,
            priority: formData.priority,
            author: formData.author,
            date: formData.date,
          },
        ]);

        // Also push notification for citizens
        await supabase.from('notifications').insert([
          {
            title: `[${formData.tag}] ${formData.title.trim()}`,
            message: formData.description.trim().slice(0, 140),
            type: 'news',
            is_read: false,
          },
        ]);

        if (!error) {
          setDbStatusMsg('Supabase Synced (Article Saved)');
          setLastSyncedTime(new Date().toLocaleTimeString());
        }
      } catch (_) {}
    } else {
      // Edit
      setNewsList((prev) =>
        prev.map((item) => (item.id === editingId ? { ...item, ...formData } : item))
      );
      setAlertBanner({
        type: 'success',
        text: `News article updated: "${formData.title}"`,
      });

      // Update in Supabase
      try {
        await supabase
          .from('news')
          .update({
            title: formData.title.trim(),
            description: formData.description.trim(),
            tag: formData.tag,
            category: formData.category,
            priority: formData.priority,
            author: formData.author,
            date: formData.date,
          })
          .eq('id', editingId);

        setDbStatusMsg('Supabase Synced (Article Updated)');
        setLastSyncedTime(new Date().toLocaleTimeString());
      } catch (_) {}
    }

    setIsModalOpen(false);
    setTimeout(() => setAlertBanner(null), 4000);
  };

  // Delete Handler
  const handleDeleteArticle = async () => {
    if (!deleteId) return;

    setNewsList((prev) => prev.filter((item) => item.id !== deleteId));
    setAlertBanner({
      type: 'warning',
      text: 'News article deleted.',
    });

    try {
      await supabase.from('news').delete().eq('id', deleteId);
      setDbStatusMsg('Supabase Synced (Article Deleted)');
      setLastSyncedTime(new Date().toLocaleTimeString());
    } catch (_) {}

    setDeleteId(null);
    setTimeout(() => setAlertBanner(null), 4000);
  };

  const getTagStyle = (tagName) => {
    const found = TAG_OPTIONS.find((t) => t.label.toLowerCase() === (tagName || '').toLowerCase());
    return found || TAG_OPTIONS[0];
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Top Header Card */}
      <div className="card glass" style={{ padding: '1.5rem' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '1rem',
            marginBottom: '1rem',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <h2
                style={{
                  margin: 0,
                  fontSize: '1.6rem',
                  color: '#0f172a',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <span>📰</span> {t('news_management')}
              </h2>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '0.2rem 0.65rem',
                  borderRadius: '999px',
                  backgroundColor: '#d1fae5',
                  color: '#065f46',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                }}
              >
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    backgroundColor: '#10b981',
                    display: 'inline-block',
                  }}
                ></span>
                Real-Time Sync Active
              </span>
            </div>
            <p style={{ margin: '4px 0 0', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              Publish municipal news, weather warnings, and schedule alerts that broadcast live to the citizen mobile app
            </p>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <button
              className="btn btn-outline"
              onClick={fetchNewsFromDb}
              disabled={isSyncing}
              style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.875rem' }}
            >
              <span
                style={{
                  display: 'inline-block',
                  transform: isSyncing ? 'rotate(360deg)' : 'none',
                  transition: 'transform 0.5s ease',
                }}
              >
                🔄
              </span>
              {isSyncing ? 'Syncing...' : 'Sync DB'}
            </button>

            <button
              className="btn btn-primary"
              onClick={openCreateModal}
              style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
            >
              <span>+</span> {t('add_news_article')}
            </button>
          </div>
        </div>

        {/* Database Status Bar */}
        <div
          style={{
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
            color: '#475569',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: '50%',
                backgroundColor: '#10b981',
                boxShadow: '0 0 0 2px rgba(16, 185, 129, 0.2)',
              }}
            ></span>
            <span>
              <strong>Status:</strong> {dbStatusMsg}
            </span>
          </div>
          <div>
            <span>
              <strong>Last Synced:</strong> {lastSyncedTime}
            </span>
            <span style={{ marginLeft: '14px' }}>
              <strong>Total Articles:</strong> {newsList.length}
            </span>
          </div>
        </div>

        {/* Alert Banner */}
        {alertBanner && (
          <div
            style={{
              marginTop: '0.75rem',
              padding: '0.75rem 1rem',
              borderRadius: '10px',
              backgroundColor: alertBanner.type === 'success' ? '#ecfdf5' : '#eff6ff',
              border: `1px solid ${alertBanner.type === 'success' ? '#a7f3d0' : '#bfdbfe'}`,
              color: alertBanner.type === 'success' ? '#065f46' : '#1e40af',
              fontSize: '0.875rem',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <span>{alertBanner.text}</span>
            <button
              onClick={() => setAlertBanner(null)}
              style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '1rem', color: 'inherit' }}
            >
              ×
            </button>
          </div>
        )}

        {/* Search & Tag Filter Row */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', marginTop: '1.25rem', alignItems: 'center' }}>
          <div style={{ flex: '1 1 240px' }}>
            <input
              type="text"
              className="input-field"
              placeholder="Search news by title or content..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ marginBottom: 0, padding: '0.5rem 0.85rem' }}
            />
          </div>

          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => setSelectedTag('All')}
              style={{
                padding: '0.35rem 0.85rem',
                borderRadius: '999px',
                border: 'none',
                cursor: 'pointer',
                fontSize: '0.8rem',
                fontWeight: 700,
                backgroundColor: selectedTag === 'All' ? '#0f172a' : '#e2e8f0',
                color: selectedTag === 'All' ? '#ffffff' : '#475569',
              }}
            >
              {t('all')}
            </button>
            {TAG_OPTIONS.map((tag) => (
              <button
                key={tag.label}
                type="button"
                onClick={() => setSelectedTag(tag.label)}
                style={{
                  padding: '0.35rem 0.85rem',
                  borderRadius: '999px',
                  border: `1px solid ${selectedTag === tag.label ? tag.color : tag.border}`,
                  cursor: 'pointer',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  backgroundColor: selectedTag === tag.label ? tag.color : tag.bg,
                  color: selectedTag === tag.label ? '#ffffff' : tag.color,
                  transition: 'all 0.15s ease',
                }}
              >
                {tag.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* News Articles Grid */}
      {filteredNews.length === 0 ? (
        <div
          className="card glass"
          style={{
            textAlign: 'center',
            padding: '3.5rem 1.5rem',
            backgroundColor: '#ffffff',
            borderRadius: '20px',
            border: '1px dashed #cbd5e1',
          }}
        >
          <div style={{ fontSize: '3rem', marginBottom: '0.75rem' }}>📢</div>
          <h3 style={{ margin: '0 0 0.5rem', color: '#1e293b' }}>{t('no_news')}</h3>
          <p style={{ margin: '0 0 1.5rem', color: '#64748b', fontSize: '0.9rem' }}>
            Publish your first municipal announcement, event notice, or weather update.
          </p>
          <button className="btn btn-primary" onClick={openCreateModal}>
            + Publish First News Article
          </button>
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))',
            gap: '1.25rem',
          }}
        >
          {filteredNews.map((item) => {
            const tagStyle = getTagStyle(item.tag);

            return (
              <div
                key={item.id}
                className="card glass"
                style={{
                  padding: '1.25rem',
                  backgroundColor: '#ffffff',
                  borderRadius: '18px',
                  border: '1px solid #e2e8f0',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  borderLeft: `5px solid ${tagStyle.color}`,
                }}
              >
                <div>
                  {/* Tag and Date */}
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: '0.75rem',
                    }}
                  >
                    <span
                      style={{
                        padding: '0.2rem 0.65rem',
                        borderRadius: '999px',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        backgroundColor: tagStyle.bg,
                        color: tagStyle.color,
                        border: `1px solid ${tagStyle.border}`,
                      }}
                    >
                      {item.tag}
                    </span>

                    <span style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 600 }}>
                      📅 {item.date}
                    </span>
                  </div>

                  {/* Title */}
                  <h3
                    style={{
                      margin: '0 0 0.5rem',
                      fontSize: '1.15rem',
                      fontWeight: 800,
                      color: '#0f172a',
                      lineHeight: 1.35,
                    }}
                  >
                    {item.title}
                  </h3>

                  {/* Category & Author */}
                  <div
                    style={{
                      fontSize: '0.75rem',
                      color: '#64748b',
                      marginBottom: '0.75rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    <span style={{ fontWeight: 600 }}>🏛️ {item.category}</span>
                    <span>•</span>
                    <span>{item.author}</span>
                  </div>

                  {/* Description */}
                  <p
                    style={{
                      margin: '0 0 1.25rem',
                      fontSize: '0.875rem',
                      color: '#475569',
                      lineHeight: 1.5,
                      display: '-webkit-box',
                      WebkitLineClamp: 4,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}
                  >
                    {item.description}
                  </p>
                </div>

                {/* Actions Footer */}
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    paddingTop: '0.75rem',
                    borderTop: '1px solid #f1f5f9',
                  }}
                >
                  <span
                    style={{
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      color: item.priority === 'Urgent' ? '#ef4444' : '#64748b',
                    }}
                  >
                    Priority: {item.priority || 'Normal'}
                  </span>

                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={() => openEditModal(item)}
                      style={{ padding: '0.25rem 0.65rem', fontSize: '0.8rem' }}
                    >
                      ✏️ {t('edit')}
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={() => setDeleteId(item.id)}
                      style={{
                        padding: '0.25rem 0.65rem',
                        fontSize: '0.8rem',
                        color: '#ef4444',
                        borderColor: '#fca5a5',
                      }}
                    >
                      🗑️ {t('delete')}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal: Add or Edit Article */}
      {isModalOpen && (
        <div
          style={{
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
            padding: '1rem',
          }}
        >
          <div
            className="card"
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '20px',
              maxWidth: '560px',
              width: '100%',
              padding: '2rem',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '1.25rem',
              }}
            >
              <h3 style={{ margin: 0, fontSize: '1.35rem', color: '#0f172a' }}>
                {modalMode === 'create' ? t('add_news_article') : t('edit_news_article')}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                style={{
                  background: 'none',
                  border: 'none',
                  fontSize: '1.5rem',
                  cursor: 'pointer',
                  color: '#64748b',
                }}
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSubmitForm}>
              {/* Title */}
              <div style={{ marginBottom: '1rem' }}>
                <label
                  style={{
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    color: 'var(--text-muted)',
                    display: 'block',
                    marginBottom: '4px',
                  }}
                >
                  {t('news_title')} *
                </label>
                <input
                  type="text"
                  className="input-field"
                  placeholder="e.g. Flood Alert: Waste Collection Rescheduled for Zone B"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  required
                />
              </div>

              {/* Tag, Category & Priority Row */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, 1fr)',
                  gap: '0.75rem',
                  marginBottom: '1rem',
                }}
              >
                <div>
                  <label
                    style={{
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      color: 'var(--text-muted)',
                      display: 'block',
                      marginBottom: '4px',
                    }}
                  >
                    {t('news_tag')}
                  </label>
                  <select
                    className="input-field"
                    value={formData.tag}
                    onChange={(e) => setFormData({ ...formData, tag: e.target.value })}
                  >
                    {TAG_OPTIONS.map((tag) => (
                      <option key={tag.label} value={tag.label}>
                        {tag.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    style={{
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      color: 'var(--text-muted)',
                      display: 'block',
                      marginBottom: '4px',
                    }}
                  >
                    {t('news_category')}
                  </label>
                  <select
                    className="input-field"
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    style={{
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      color: 'var(--text-muted)',
                      display: 'block',
                      marginBottom: '4px',
                    }}
                  >
                    {t('news_priority')}
                  </label>
                  <select
                    className="input-field"
                    value={formData.priority}
                    onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                  >
                    <option value="Normal">Normal</option>
                    <option value="High">High</option>
                    <option value="Urgent">Urgent</option>
                  </select>
                </div>
              </div>

              {/* Date & Author */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '0.75rem',
                  marginBottom: '1rem',
                }}
              >
                <div>
                  <label
                    style={{
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      color: 'var(--text-muted)',
                      display: 'block',
                      marginBottom: '4px',
                    }}
                  >
                    {t('published_date')}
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
                  <label
                    style={{
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      color: 'var(--text-muted)',
                      display: 'block',
                      marginBottom: '4px',
                    }}
                  >
                    {t('author')}
                  </label>
                  <input
                    type="text"
                    className="input-field"
                    value={formData.author}
                    onChange={(e) => setFormData({ ...formData, author: e.target.value })}
                  />
                </div>
              </div>

              {/* Description / Content */}
              <div style={{ marginBottom: '1.5rem' }}>
                <label
                  style={{
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    color: 'var(--text-muted)',
                    display: 'block',
                    marginBottom: '4px',
                  }}
                >
                  {t('news_description')} *
                </label>
                <textarea
                  className="input-field"
                  rows={4}
                  placeholder="Provide full announcement details for residents..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  required
                  style={{ resize: 'vertical' }}
                />
              </div>

              {/* Actions */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setIsModalOpen(false)}
                >
                  {t('cancel')}
                </button>
                <button type="submit" className="btn btn-primary">
                  {modalMode === 'create' ? 'Publish Article' : t('save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteId && (
        <div
          style={{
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
            padding: '1rem',
          }}
        >
          <div
            className="card"
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '20px',
              maxWidth: '440px',
              width: '100%',
              padding: '2rem',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
            }}
          >
            <h3 style={{ margin: '0 0 0.75rem', color: '#991b1b', fontSize: '1.25rem' }}>
              🗑️ Delete News Article
            </h3>
            <p style={{ margin: '0 0 1.5rem', color: '#475569', fontSize: '0.95rem' }}>
              {t('delete_news_confirm')}
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
              <button type="button" className="btn btn-outline" onClick={() => setDeleteId(null)}>
                {t('cancel')}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleDeleteArticle}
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

export default NewsManagement;
