import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Edit3, FileText, Lock, RefreshCw, Search } from 'lucide-react';
import { ApiError, api } from '../api/client';
import Layout from '../components/Layout';
import MarkdownEditor from '../components/MarkdownEditor';
import MarkdownViewer from '../components/MarkdownViewer';
import { useAuth } from '../context/AuthContext';
import type { Group, Lesson } from '../types';

export default function NotesPage() {
  const { groupId = '' } = useParams();
  const { user, refreshUser } = useAuth();
  const isAdmin = user?.role === 'ADMIN';

  const [group, setGroup] = useState<Group | null>(null);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [search, setSearch] = useState('');
  const [editingLessonId, setEditingLessonId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [locked, setLocked] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadNotes = useCallback(async () => {
    if (!groupId) return;
    setLoading(true);
    setError(null);
    setLocked(false);

    try {
      const groupData = await api.groups.get(groupId);
      setGroup(groupData);

      if (!isAdmin && !groupData.allowMaterialsView) {
        setLocked(true);
        setLessons([]);
        return;
      }

      const lessonsData = await api.lessons.listByGroup(groupId);
      setLessons(lessonsData);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'MATERIALS_DISABLED') {
        setLocked(true);
        setLessons([]);
      } else {
        setError(err instanceof Error ? err.message : 'Не вдалося завантажити конспекти.');
      }
    } finally {
      setLoading(false);
    }
  }, [groupId, isAdmin]);

  useEffect(() => {
    void loadNotes();
  }, [loadNotes]);

  const filteredLessons = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return lessons;
    return lessons.filter(
      (l) =>
        l.title.toLowerCase().includes(q) || l.theoryMarkdown.toLowerCase().includes(q),
    );
  }, [lessons, search]);

  const handleSaveMarkdown = async (lessonId: string, theoryMarkdown: string) => {
    const updated = await api.lessons.update(lessonId, { theoryMarkdown });
    setLessons((prev) => prev.map((l) => (l.id === lessonId ? updated : l)));
    setEditingLessonId(null);
  };

  const handleUploadMarkdown = async (lessonId: string, file: File) => {
    const updated = await api.lessons.uploadMarkdown(lessonId, file);
    setLessons((prev) => prev.map((l) => (l.id === lessonId ? updated : l)));
    setEditingLessonId(null);
  };

  const handleRefresh = async () => {
    await refreshUser();
    await loadNotes();
  };

  return (
    <Layout activeGroupId={groupId}>
      <div className="stack-lg">
        <div className="card row-between">
          <div className="row-wrap">
            <FileText size={22} color="var(--primary)" />
            <div>
              <h1 style={{ margin: 0, fontSize: '1.3rem' }}>
                Конспекти: {group?.name || 'Група'}
              </h1>
              <span className="muted-text">Усі конспекти групи в одному місці</span>
            </div>
          </div>

          <div className="row-wrap">
            <Link to={`/group/${groupId}`} className="btn btn-secondary btn-sm">
              <ArrowLeft size={15} />
              <span>До уроків і завдань</span>
            </Link>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => void handleRefresh()}
            >
              <RefreshCw size={15} />
            </button>
          </div>
        </div>

        {error && <div className="alert alert-danger">{error}</div>}

        {loading ? (
          <div className="card">Завантаження конспектів...</div>
        ) : locked ? (
          <div className="card stack-md" style={{ textAlign: 'center', padding: '2.5rem 1.5rem' }}>
            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <Lock size={38} color="var(--warning)" />
            </div>
            <h2 style={{ margin: 0 }}>Доступ до конспектів тимчасово закрито</h2>
            <p className="muted-text" style={{ margin: 0 }}>
              Викладач закрив перегляд конспектів і матеріалів для цієї групи.
            </p>
            <div>
              <button type="button" className="btn btn-secondary" onClick={() => void handleRefresh()}>
                <RefreshCw size={15} />
                <span>Перевірити знову</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="workspace-grid">
            <aside className="card stack-sm" style={{ position: 'sticky', top: '4.75rem' }}>
              <div style={{ position: 'relative' }}>
                <Search
                  size={15}
                  style={{
                    position: 'absolute',
                    left: '0.7rem',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: 'var(--text-light)',
                  }}
                />
                <input
                  className="input"
                  style={{ paddingLeft: '2.1rem' }}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Пошук по конспектах..."
                />
              </div>

              <div className="lesson-list">
                {filteredLessons.length === 0 ? (
                  <p className="muted-text">Нічого не знайдено.</p>
                ) : (
                  filteredLessons.map((lesson) => (
                    <a
                      key={lesson.id}
                      href={`#note-${lesson.id}`}
                      className="lesson-item"
                      style={{ textDecoration: 'none' }}
                    >
                      <span>{lesson.title}</span>
                    </a>
                  ))
                )}
              </div>
            </aside>

            <section className="stack-lg">
              {filteredLessons.length === 0 ? (
                <div className="card">
                  <p className="muted-text" style={{ margin: 0 }}>
                    Конспекти відсутні.
                  </p>
                </div>
              ) : (
                filteredLessons.map((lesson) => (
                  <article key={lesson.id} id={`note-${lesson.id}`} className="card stack-md">
                    <div className="row-between">
                      <h2 style={{ margin: 0, fontSize: '1.15rem' }}>{lesson.title}</h2>
                      {isAdmin && (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() =>
                            setEditingLessonId((prev) => (prev === lesson.id ? null : lesson.id))
                          }
                        >
                          <Edit3 size={14} />
                          <span>{editingLessonId === lesson.id ? 'Закрити' : 'Редагувати'}</span>
                        </button>
                      )}
                    </div>

                    {editingLessonId === lesson.id ? (
                      <MarkdownEditor
                        initialValue={lesson.theoryMarkdown}
                        onSave={(val) => handleSaveMarkdown(lesson.id, val)}
                        onUploadFile={(file) => handleUploadMarkdown(lesson.id, file)}
                        onCancel={() => setEditingLessonId(null)}
                      />
                    ) : (
                      <MarkdownViewer content={lesson.theoryMarkdown} />
                    )}
                  </article>
                ))
              )}
            </section>
          </div>
        )}
      </div>
    </Layout>
  );
}
