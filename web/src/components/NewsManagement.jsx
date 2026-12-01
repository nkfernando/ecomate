import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../supabaseClient';

// Tag options and color tokens for news and notices
const TAG_OPTIONS = [
  { label: 'Notice', color: '#10b981', bg: '#ecfdf5', border: '#a7f3d0' },
  { label: 'Event', color: '#3b82f6', bg: '#eff6ff', border: '#bfdbfe' },
  { label: 'Urgent', color: '#ef4444', bg: '#fef2f2', border: '#fecaca' },
  { label: 'Alert', color: '#f59e0b', bg: '#fffbeb', border: '#fde68a' },
  { label: 'Maintenance', color: '#8b5cf6', bg: '#f5f3ff', border: '#ddd6fe' },
];

// Municipal announcement categories
const CATEGORIES = [
  'Municipal Council',
  'Waste Collection',
  'Public Health',
  'Recycling & Environment',
  'General',
];

// Admin component for publishing and managing municipal news and notices
const NewsManagement = () => {
  const { t } = useTranslation();

  // Articles state with localStorage fallback
  const [newsList, setNewsList] = useState(() => {
    try {
      const saved = localStorage.getItem('ecomate_news');
      if (saved) return JSON.parse(saved);
    } catch (_) {}
    return [];
  });

  // Search, filter, and database sync state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState('All');
  const [isSyncing, setIsSyncing] = useState(false);
  const [dbStatusMsg, setDbStatusMsg] = useState('Connected to Supabase');
  const [lastSyncedTime, setLastSyncedTime] = useState(new Date().toLocaleTimeString());
  const [alertBanner, setAlertBanner] = useState(null);

  // Create/Edit modal state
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

  // Delete confirmation modal state
  const [deleteId, setDeleteId] = useState(null);

  // Persist articles to localStorage whenever state updates
  useEffect(() => {
    try {
      localStorage.setItem('ecomate_news', JSON.stringify(newsList));
    } catch (_) {}
  }, [newsList]);

  // Fetch news articles from Supabase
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

  // Initial fetch and realtime subscription on news table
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

  // Filter articles by tag and search input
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

  // Open modal in create mode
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

  // Open modal in edit mode with selected article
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

  // Handle create or edit article submission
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

      // Insert into Supabase and broadcast citizen notification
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

        // Push notification for citizens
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
      // Update existing article in state and Supabase
      setNewsList((prev) =>
        prev.map((item) => (item.id === editingId ? { ...item, ...formData } : item))
      );
      setAlertBanner({
        type: 'success',
        text: `News article updated: "${formData.title}"`,
      });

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

  // Delete article from state and Supabase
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

  // Badge style lookup for article tag
  const getTagStyle = (tagName) => {
    const found = TAG_OPTIONS.find((t) => t.label.toLowerCase() === (tagName || '').toLowerCase());
    return found || TAG_OPTIONS[0];
  };

  return (
    // Root news container with Poppins primary font and pairing font families
    <div
      className="ecomate-news-wrap"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '1.35rem',
        fontFamily: "'Poppins', 'Inter', 'Plus Jakarta Sans', sans-serif",
        color: '#0f172a',
      }}
    >
      {/* Theme styles matching Admin Dashboard hero gradient, lime badges, green cards, and dark sync card */}
      <style>{`
        .ecomate-news-wrap,
        .ecomate-news-wrap button,
        .ecomate-news-wrap input,
        .ecomate-news-wrap select,
        .ecomate-news-wrap textarea,
        .ecomate-news-wrap span,
        .ecomate-news-wrap p,
        .ecomate-news-wrap label {
          font-family: 'Poppins', 'Inter', 'Plus Jakarta Sans', sans-serif;
        }
        .ecomate-news-heading {
          font-family: 'Plus Jakarta Sans', 'Poppins', 'Inter', sans-serif;
        }
        .ecomate-news-mono {
          font-family: 'JetBrains Mono', 'Poppins', 'Inter', monospace;
          font-variant-numeric: tabular-nums;
        }
        .ecomate-news-hero {
          background: linear-gradient(125deg, #061309 0%, #0b2411 45%, #12481a 82%, #196b20 100%);
          border-radius: 22px;
          padding: 1.65rem 1.85rem;
          color: #ffffff;
          box-shadow: 0 12px 28px rgba(6, 19, 9, 0.14);
        }
        .ecomate-news-lime-btn {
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
        .ecomate-news-lime-btn:hover {
          background: #8ce00d;
          transform: translateY(-1px);
        }
        .ecomate-news-dark-pill-btn {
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
        .ecomate-news-dark-pill-btn:hover {
          background: rgba(255, 255, 255, 0.15);
        }
        .ecomate-news-card {
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 18px;
          box-shadow: 0 2px 8px rgba(15, 23, 42, 0.03);
        }
        .ecomate-news-green-btn {
          background: #0d8a2a;
          color: #ffffff;
          border: none;
          border-radius: 10px;
          padding: 0.54rem 1.05rem;
          font-weight: 700;
          font-size: 0.84rem;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          transition: all 0.18s ease;
        }
        .ecomate-news-green-btn:hover {
          background: #097021;
          transform: translateY(-1px);
        }
        .ecomate-news-outline-btn {
          background: #ffffff;
          color: #0f172a;
          border: 1px solid #cbd5e1;
          border-radius: 10px;
          padding: 0.46rem 0.85rem;
          font-weight: 600;
          font-size: 0.82rem;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          transition: all 0.18s ease;
        }
        .ecomate-news-outline-btn:hover {
          background: #f0fdf4;
          border-color: #16a34a;
          color: #15803d;
        }
        .ecomate-news-sync-box {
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

      {/* Dark forest-green hero header matching Admin Dashboard */}
      <div className="ecomate-news-hero">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '1rem',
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
                marginBottom: '0.65rem',
              }}
            >
              <span style={{ width: 7, height: 7, borderRadius: '50%', backgroundColor: '#9ef01a', display: 'inline-block' }} />
              <span>Gampaha Municipal Council • Real-Time Sync Active</span>
            </div>

            <h2 className="ecomate-news-heading" style={{ margin: 0, fontSize: '1.7rem', fontWeight: 800, color: '#ffffff', letterSpacing: '-0.02em' }}>
              {t('news_management')}
            </h2>
            <p style={{ margin: '5px 0 0', color: 'rgba(226, 232, 240, 0.82)', fontSize: '0.88rem' }}>
              Publish municipal news, weather warnings, and schedule alerts that broadcast live to the citizen mobile app
            </p>
          </div>

          <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <button
              type="button"
              className="ecomate-news-lime-btn"
              onClick={openCreateModal}
            >
              <span>+</span>
              <span>{t('add_news_article')}</span>
            </button>

            <button
              type="button"
              className="ecomate-news-dark-pill-btn"
              onClick={fetchNewsFromDb}
              disabled={isSyncing}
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
              <span>{isSyncing ? 'Syncing...' : 'Sync DB'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Alert feedback banner */}
      {alertBanner && (
        <div
          style={{
            padding: '0.75rem 1.05rem',
            borderRadius: '12px',
            backgroundColor: alertBanner.type === 'success' ? '#f0fdf4' : alertBanner.type === 'warning' ? '#fffbeb' : '#eff6ff',
            border: `1px solid ${alertBanner.type === 'success' ? '#86efac' : alertBanner.type === 'warning' ? '#fde68a' : '#bfdbfe'}`,
            color: alertBanner.type === 'success' ? '#15803d' : alertBanner.type === 'warning' ? '#92400e' : '#1e40af',
            fontSize: '0.85rem',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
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

      {/* Search and tag filter bar card */}
      <div className="ecomate-news-card" style={{ padding: '1rem 1.25rem' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
          <div style={{ flex: '1 1 240px', position: 'relative' }}>
            <input
              type="text"
              placeholder="Search news by title or content..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                width: '100%',
                boxSizing: 'border-box',
                height: '38px',
                paddingLeft: '2.1rem',
                paddingRight: '0.85rem',
                borderRadius: '10px',
                border: '1px solid #cbd5e1',
                backgroundColor: '#ffffff',
                color: '#0f172a',
                fontSize: '0.84rem',
                outline: 'none',
              }}
            />
            <span style={{ position: 'absolute', left: '11px', top: '50%', transform: 'translateY(-50%)', opacity: 0.55, fontSize: '0.85rem' }}>🔍</span>
          </div>

          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => setSelectedTag('All')}
              style={{
                padding: '0.38rem 0.9rem',
                borderRadius: '999px',
                border: selectedTag === 'All' ? '1px solid #0d8a2a' : '1px solid #cbd5e1',
                cursor: 'pointer',
                fontSize: '0.8rem',
                fontWeight: 700,
                backgroundColor: selectedTag === 'All' ? '#0d8a2a' : '#ffffff',
                color: selectedTag === 'All' ? '#ffffff' : '#334155',
                transition: 'all 0.15s ease',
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
                  padding: '0.38rem 0.9rem',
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

      {/* Articles grid or empty state card */}
      {filteredNews.length === 0 ? (
        <div
          className="ecomate-news-card"
          style={{
            textAlign: 'center',
            padding: '3.25rem 1.5rem',
            border: '1px dashed #cbd5e1',
            backgroundColor: '#fafafa',
          }}
        >
          <div
            style={{
              width: 50,
              height: 50,
              margin: '0 auto 0.85rem',
              borderRadius: '14px',
              backgroundColor: '#dcfce7',
              color: '#0d8a2a',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.45rem',
            }}
          >
            📢
          </div>
          <h3 className="ecomate-news-heading" style={{ margin: '0 0 0.45rem', color: '#0f172a', fontSize: '1.1rem', fontWeight: 700 }}>
            {t('no_news')}
          </h3>
          <p style={{ margin: '0 0 1.4rem', color: '#64748b', fontSize: '0.86rem' }}>
            Publish your first municipal announcement, event notice, or weather update.
          </p>
          <button type="button" className="ecomate-news-green-btn" onClick={openCreateModal}>
            <span>+</span>
            <span>Publish First News Article</span>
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
                className="ecomate-news-card"
                style={{
                  padding: '1.25rem',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  borderLeft: `5px solid ${tagStyle.color}`,
                }}
              >
                <div>
                  {/* Article tag badge and publish date */}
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
                        fontSize: '0.74rem',
                        fontWeight: 700,
                        backgroundColor: tagStyle.bg,
                        color: tagStyle.color,
                        border: `1px solid ${tagStyle.border}`,
                      }}
                    >
                      {item.tag}
                    </span>

                    <span className="ecomate-news-mono" style={{ fontSize: '0.74rem', color: '#64748b', fontWeight: 600 }}>
                      📅 {item.date}
                    </span>
                  </div>

                  {/* Article title */}
                  <h3
                    className="ecomate-news-heading"
                    style={{
                      margin: '0 0 0.5rem',
                      fontSize: '1.12rem',
                      fontWeight: 800,
                      color: '#0f172a',
                      lineHeight: 1.35,
                    }}
                  >
                    {item.title}
                  </h3>

                  {/* Category and author metadata */}
                  <div
                    style={{
                      fontSize: '0.76rem',
                      color: '#64748b',
                      marginBottom: '0.75rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      flexWrap: 'wrap',
                    }}
                  >
                    <span style={{ fontWeight: 600 }}>🏛️ {item.category}</span>
                    <span>•</span>
                    <span>{item.author}</span>
                  </div>

                  {/* Article body preview */}
                  <p
                    style={{
                      margin: '0 0 1.2rem',
                      fontSize: '0.86rem',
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

                {/* Priority label and Edit/Delete actions */}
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
                      color: item.priority === 'Urgent' ? '#dc2626' : '#64748b',
                    }}
                  >
                    Priority: {item.priority || 'Normal'}
                  </span>

                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button
                      type="button"
                      className="ecomate-news-outline-btn"
                      onClick={() => openEditModal(item)}
                      style={{ padding: '0.28rem 0.65rem', fontSize: '0.78rem' }}
                    >
                      ✏️ {t('edit')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteId(item.id)}
                      style={{
                        padding: '0.28rem 0.65rem',
                        borderRadius: '8px',
                        border: '1px solid #fecaca',
                        backgroundColor: '#fef2f2',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        color: '#dc2626',
                        cursor: 'pointer',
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

      {/* Dark Supabase live sync footer card matching dashboard bottom card */}
      <div className="ecomate-news-sync-box">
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
              fontSize: '0.85rem',
            }}
          >
            ✓
          </span>
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: '#ffffff' }}>
              {dbStatusMsg}
            </div>
            <div style={{ fontSize: '0.78rem', color: 'rgba(203, 213, 225, 0.8)' }}>
              Announcements and alerts broadcast live to Supabase and citizen mobile devices.
            </div>
          </div>
        </div>
        <div className="ecomate-news-mono" style={{ fontSize: '0.78rem', color: '#a3e635' }}>
          Last Synced: {lastSyncedTime} • Total: {newsList.length}
        </div>
      </div>

      {/* Create or Edit article modal */}
      {isModalOpen && (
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
            padding: '1rem',
          }}
        >
          <div
            className="ecomate-news-card"
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '20px',
              maxWidth: '560px',
              width: '100%',
              padding: '1.85rem',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.12)',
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
              <h3 className="ecomate-news-heading" style={{ margin: 0, fontSize: '1.3rem', fontWeight: 800, color: '#0f172a' }}>
                {modalMode === 'create' ? t('add_news_article') : t('edit_news_article')}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                style={{
                  background: 'none',
                  border: 'none',
                  fontSize: '1.4rem',
                  cursor: 'pointer',
                  color: '#64748b',
                }}
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSubmitForm}>
              {/* Article title input */}
              <div style={{ marginBottom: '1rem' }}>
                <label
                  style={{
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    color: '#334155',
                    display: 'block',
                    marginBottom: '4px',
                  }}
                >
                  {t('news_title')} *
                </label>
                <input
                  type="text"
                  placeholder="e.g. Flood Alert: Waste Collection Rescheduled for Zone B"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  required
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    height: '38px',
                    padding: '0 0.85rem',
                    borderRadius: '10px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.85rem',
                    color: '#0f172a',
                    outline: 'none',
                  }}
                />
              </div>

              {/* Tag, category, and priority selectors */}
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
                      color: '#334155',
                      display: 'block',
                      marginBottom: '4px',
                    }}
                  >
                    {t('news_tag')}
                  </label>
                  <select
                    value={formData.tag}
                    onChange={(e) => setFormData({ ...formData, tag: e.target.value })}
                    style={{
                      width: '100%',
                      height: '38px',
                      padding: '0 0.7rem',
                      borderRadius: '10px',
                      border: '1px solid #cbd5e1',
                      backgroundColor: '#ffffff',
                      fontSize: '0.84rem',
                      color: '#0f172a',
                    }}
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
                      color: '#334155',
                      display: 'block',
                      marginBottom: '4px',
                    }}
                  >
                    {t('news_category')}
                  </label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    style={{
                      width: '100%',
                      height: '38px',
                      padding: '0 0.7rem',
                      borderRadius: '10px',
                      border: '1px solid #cbd5e1',
                      backgroundColor: '#ffffff',
                      fontSize: '0.84rem',
                      color: '#0f172a',
                    }}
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
                      color: '#334155',
                      display: 'block',
                      marginBottom: '4px',
                    }}
                  >
                    {t('news_priority')}
                  </label>
                  <select
                    value={formData.priority}
                    onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                    style={{
                      width: '100%',
                      height: '38px',
                      padding: '0 0.7rem',
                      borderRadius: '10px',
                      border: '1px solid #cbd5e1',
                      backgroundColor: '#ffffff',
                      fontSize: '0.84rem',
                      color: '#0f172a',
                    }}
                  >
                    <option value="Normal">Normal</option>
                    <option value="High">High</option>
                    <option value="Urgent">Urgent</option>
                  </select>
                </div>
              </div>

              {/* Publish date and author inputs */}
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
                      color: '#334155',
                      display: 'block',
                      marginBottom: '4px',
                    }}
                  >
                    {t('published_date')}
                  </label>
                  <input
                    type="date"
                    value={formData.date}
                    onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                    required
                    style={{
                      width: '100%',
                      boxSizing: 'border-box',
                      height: '38px',
                      padding: '0 0.75rem',
                      borderRadius: '10px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.84rem',
                      color: '#0f172a',
                    }}
                  />
                </div>
                <div>
                  <label
                    style={{
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      color: '#334155',
                      display: 'block',
                      marginBottom: '4px',
                    }}
                  >
                    {t('author')}
                  </label>
                  <input
                    type="text"
                    value={formData.author}
                    onChange={(e) => setFormData({ ...formData, author: e.target.value })}
                    style={{
                      width: '100%',
                      boxSizing: 'border-box',
                      height: '38px',
                      padding: '0 0.8rem',
                      borderRadius: '10px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.84rem',
                      color: '#0f172a',
                    }}
                  />
                </div>
              </div>

              {/* Article content textarea */}
              <div style={{ marginBottom: '1.4rem' }}>
                <label
                  style={{
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    color: '#334155',
                    display: 'block',
                    marginBottom: '4px',
                  }}
                >
                  {t('news_description')} *
                </label>
                <textarea
                  rows={4}
                  placeholder="Provide full announcement details for residents..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  required
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    padding: '0.75rem 0.9rem',
                    borderRadius: '10px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.86rem',
                    color: '#0f172a',
                    resize: 'vertical',
                    outline: 'none',
                  }}
                />
              </div>

              {/* Modal cancel and publish/save actions */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                <button
                  type="button"
                  className="ecomate-news-outline-btn"
                  onClick={() => setIsModalOpen(false)}
                >
                  {t('cancel')}
                </button>
                <button type="submit" className="ecomate-news-green-btn">
                  {modalMode === 'create' ? 'Publish Article' : t('save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete article confirmation modal */}
      {deleteId && (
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
            padding: '1rem',
          }}
        >
          <div
            className="ecomate-news-card"
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '20px',
              maxWidth: '440px',
              width: '100%',
              padding: '1.85rem',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.12)',
            }}
          >
            <h3 className="ecomate-news-heading" style={{ margin: '0 0 0.75rem', color: '#dc2626', fontSize: '1.2rem', fontWeight: 800 }}>
              🗑️ Delete News Article
            </h3>
            <p style={{ margin: '0 0 1.4rem', color: '#475569', fontSize: '0.9rem' }}>
              {t('delete_news_confirm')}
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
              <button type="button" className="ecomate-news-outline-btn" onClick={() => setDeleteId(null)}>
                {t('cancel')}
              </button>
              <button
                type="button"
                onClick={handleDeleteArticle}
                style={{
                  padding: '0.52rem 1rem',
                  borderRadius: '10px',
                  border: 'none',
                  fontWeight: 700,
                  fontSize: '0.84rem',
                  backgroundColor: '#dc2626',
                  color: '#ffffff',
                  cursor: 'pointer',
                }}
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