import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  BookOpen,
  CheckCircle2,
  Circle,
  Download,
  Edit3,
  FileText,
  Lock,
  PanelLeftClose,
  PanelLeftOpen,
  Paperclip,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  Trash2,
} from 'lucide-react';
import { ApiError, api, formatBytes } from '../api/client';
import FileDropzone from '../components/FileDropzone';
import GroupToggles from '../components/GroupToggles';
import Layout from '../components/Layout';
import MarkdownEditor from '../components/MarkdownEditor';
import MarkdownViewer from '../components/MarkdownViewer';
import StudentMessageModal from '../components/StudentMessageModal';
import TaskCard from '../components/TaskCard';
import { useAuth } from '../context/AuthContext';
import type { Group, Lesson, LessonStatus, Task } from '../types';

export default function GroupPage() {
  const { groupId = '' } = useParams();
  const { user, refreshUser } = useAuth();
  const navigate = useNavigate();
  const isAdmin = user?.role === 'ADMIN';

  const [group, setGroup] = useState<Group | null>(null);
  const [allGroups, setAllGroups] = useState<Group[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [selectedLessonId, setSelectedLessonId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [materialsLocked, setMaterialsLocked] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
  );
  const [error, setError] = useState<string | null>(null);

  // Admin lesson creation/editing states
  const [showNewLessonForm, setShowNewLessonForm] = useState(false);
  const [newLessonTitle, setNewLessonTitle] = useState('');
  const [editingLessonTitle, setEditingLessonTitle] = useState(false);
  const [lessonTitleDraft, setLessonTitleDraft] = useState('');
  const [editingMarkdown, setEditingMarkdown] = useState(false);
  const [uploadingLessonFile, setUploadingLessonFile] = useState(false);

  // Admin new task form states
  const [showNewTaskForm, setShowNewTaskForm] = useState(false);
  const [taskNumber, setTaskNumber] = useState('');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskCode, setTaskCode] = useState('');
  const [taskNotes, setTaskNotes] = useState('');
  const [creatingTask, setCreatingTask] = useState(false);

  // Student message modal
  const [messageModalOpen, setMessageModalOpen] = useState(false);

  const loadData = useCallback(async () => {
    if (!groupId) return;
    setLoading(true);
    setError(null);
    setMaterialsLocked(false);

    try {
      const [groupData, groupsList] = await Promise.all([
        api.groups.get(groupId),
        isAdmin ? api.groups.list() : Promise.resolve([]),
      ]);
      setGroup(groupData);
      if (isAdmin) {
        setAllGroups(groupsList);
      }

      if (!isAdmin && !groupData.allowMaterialsView) {
        setLessons([]);
        setMaterialsLocked(true);
        return;
      }

      const lessonsData = await api.lessons.listByGroup(groupId);
      setLessons(lessonsData);
      setSelectedLessonId((prev) => {
        if (prev && lessonsData.some((l) => l.id === prev)) return prev;
        return lessonsData[0]?.id || '';
      });
    } catch (err) {
      if (err instanceof ApiError && err.code === 'MATERIALS_DISABLED') {
        setMaterialsLocked(true);
        setLessons([]);
      } else {
        setError(err instanceof Error ? err.message : 'Не вдалося завантажити дані групи.');
      }
    } finally {
      setLoading(false);
    }
  }, [groupId, isAdmin]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const selectedLesson = useMemo(
    () => lessons.find((l) => l.id === selectedLessonId) || null,
    [lessons, selectedLessonId],
  );

  const updateLessonInState = (updated: Lesson) => {
    setLessons((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
  };

  const handleCreateLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLessonTitle.trim()) return;
    try {
      const created = await api.lessons.create(groupId, {
        title: newLessonTitle.trim(),
      });
      setLessons((prev) => [...prev, created]);
      setSelectedLessonId(created.id);
      setNewLessonTitle('');
      setShowNewLessonForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не вдалося створити урок.');
    }
  };

  const handleChangeLessonStatus = async (lessonId: string, status: LessonStatus) => {
    try {
      const updated = await api.lessons.update(lessonId, { status });
      updateLessonInState(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не вдалося оновити статус уроку.');
    }
  };

  const handleRenameLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLesson || !lessonTitleDraft.trim()) return;
    try {
      const updated = await api.lessons.update(selectedLesson.id, {
        title: lessonTitleDraft.trim(),
      });
      updateLessonInState(updated);
      setEditingLessonTitle(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не вдалося перейменувати урок.');
    }
  };

  const handleDeleteLesson = async (lesson: Lesson) => {
    if (!window.confirm(`Видалити урок "${lesson.title}" разом з усіма завданнями та файлами?`)) {
      return;
    }
    try {
      await api.lessons.delete(lesson.id);
      setLessons((prev) => {
        const next = prev.filter((l) => l.id !== lesson.id);
        if (selectedLessonId === lesson.id) {
          setSelectedLessonId(next[0]?.id || '');
        }
        return next;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не вдалося видалити урок.');
    }
  };

  const handleSaveMarkdown = async (theoryMarkdown: string) => {
    if (!selectedLesson) return;
    const updated = await api.lessons.update(selectedLesson.id, { theoryMarkdown });
    updateLessonInState(updated);
    setEditingMarkdown(false);
  };

  const handleUploadMarkdownFile = async (file: File) => {
    if (!selectedLesson) return;
    const updated = await api.lessons.uploadMarkdown(selectedLesson.id, file);
    updateLessonInState(updated);
    setEditingMarkdown(false);
  };

  const handleUploadLessonAttachment = async (file: File) => {
    if (!selectedLesson) return;
    setUploadingLessonFile(true);
    setError(null);
    try {
      const attachment = await api.attachments.upload({ lessonId: selectedLesson.id }, file);
      updateLessonInState({
        ...selectedLesson,
        attachments: [...selectedLesson.attachments, attachment],
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не вдалося завантажити файл.');
    } finally {
      setUploadingLessonFile(false);
    }
  };

  const handleDeleteLessonAttachment = async (attId: string) => {
    if (!selectedLesson) return;
    try {
      await api.attachments.delete(attId);
      updateLessonInState({
        ...selectedLesson,
        attachments: selectedLesson.attachments.filter((a) => a.id !== attId),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не вдалося видалити файл.');
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLesson || !taskNumber.trim()) return;
    setCreatingTask(true);
    setError(null);
    try {
      const created = await api.tasks.create(selectedLesson.id, {
        numberLabel: taskNumber.trim(),
        title: taskTitle.trim() || null,
        description: taskDesc.trim() || null,
        codeSnippet: taskCode.trim() || null,
        teacherNotes: taskNotes.trim() || null,
      });
      updateLessonInState({
        ...selectedLesson,
        tasks: [...selectedLesson.tasks, created],
      });
      setTaskNumber('');
      setTaskTitle('');
      setTaskDesc('');
      setTaskCode('');
      setTaskNotes('');
      setShowNewTaskForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не вдалося створити завдання.');
    } finally {
      setCreatingTask(false);
    }
  };

  const handleTaskUpdated = (updatedTask: Task) => {
    if (!selectedLesson) return;
    updateLessonInState({
      ...selectedLesson,
      tasks: selectedLesson.tasks.map((t) => (t.id === updatedTask.id ? updatedTask : t)),
    });
  };

  const handleTaskDeleted = (taskId: string) => {
    if (!selectedLesson) return;
    updateLessonInState({
      ...selectedLesson,
      tasks: selectedLesson.tasks.filter((t) => t.id !== taskId),
    });
  };

  const handleRefreshAll = async () => {
    await refreshUser();
    await loadData();
  };

  return (
    <Layout activeGroupId={groupId}>
      <div className="stack-lg">
        {/* Group Header */}
        <div className="card stack-md">
          <div className="row-between">
            <div className="row-wrap">
              <h1 style={{ margin: 0, fontSize: '1.35rem' }}>{group?.name || 'Група'}</h1>
              {isAdmin && allGroups.length > 1 && (
                <select
                  className="select"
                  style={{ width: 'auto', minWidth: '180px' }}
                  value={groupId}
                  onChange={(e) => navigate(`/group/${e.target.value}`)}
                >
                  {allGroups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="row-wrap">
              {!materialsLocked && !loading && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setSidebarOpen((prev) => !prev)}
                >
                  {sidebarOpen ? <PanelLeftClose size={15} /> : <PanelLeftOpen size={15} />}
                  <span>{sidebarOpen ? 'Сховати уроки' : 'Показати уроки'}</span>
                </button>
              )}
              <Link to={`/group/${groupId}/notes`} className="btn btn-secondary btn-sm">
                <FileText size={15} />
                <span>Всі конспекти</span>
              </Link>

              {!isAdmin && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => setMessageModalOpen(true)}
                >
                  <Send size={15} />
                  <span>Надіслати викладачу</span>
                </button>
              )}

              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => void handleRefreshAll()}
                title="Оновити дані"
              >
                <RefreshCw size={15} />
              </button>
            </div>
          </div>

          {isAdmin && group && (
            <GroupToggles group={group} onUpdated={(updated) => setGroup(updated)} />
          )}
        </div>

        {error && <div className="alert alert-danger">{error}</div>}

        {loading ? (
          <div className="card">Завантаження матеріалів групи...</div>
        ) : materialsLocked ? (
          <div className="card stack-md" style={{ textAlign: 'center', padding: '2.5rem 1.5rem' }}>
            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <Lock size={38} color="var(--warning)" />
            </div>
            <h2 style={{ margin: 0 }}>Доступ до конспектів і матеріалів тимчасово закрито</h2>
            <p className="muted-text" style={{ margin: 0 }}>
              Викладач обмежив перегляд матеріалів для вашої групи (наприклад, на час перевірки знань).
            </p>
            <div className="row-wrap" style={{ justifyContent: 'center' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => void handleRefreshAll()}
              >
                <RefreshCw size={15} />
                <span>Перевірити знову</span>
              </button>
              {group?.allowStudentMessages && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setMessageModalOpen(true)}
                >
                  <Send size={15} />
                  <span>Надіслати роботу викладачу</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className={`workspace-grid ${sidebarOpen ? '' : 'sidebar-hidden'}`}>
            {/* Lessons Sidebar */}
            {sidebarOpen && (
            <aside className="card stack-sm sidebar-sticky">
              <div className="row-between">
                <h2 className="card-title">Уроки / Теми</h2>
                {isAdmin && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => setShowNewLessonForm((prev) => !prev)}
                  >
                    <Plus size={14} />
                    <span>Урок</span>
                  </button>
                )}
              </div>

              {isAdmin && showNewLessonForm && (
                <form onSubmit={handleCreateLesson} className="stack-sm" style={{ marginTop: '0.35rem' }}>
                  <input
                    className="input"
                    value={newLessonTitle}
                    onChange={(e) => setNewLessonTitle(e.target.value)}
                    placeholder="Наприклад: Урок 1: Основи JS"
                    required
                  />
                  <div className="row-wrap">
                    <button type="submit" className="btn btn-primary btn-sm">
                      Створити
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setShowNewLessonForm(false)}
                    >
                      Скасувати
                    </button>
                  </div>
                </form>
              )}

              {lessons.length === 0 ? (
                <p className="muted-text">Уроків поки що немає.</p>
              ) : (
                <div className="lesson-list">
                  {lessons.map((lesson) => {
                    const statusClass =
                      lesson.status === 'COMPLETED'
                        ? 'lesson-item--completed'
                        : lesson.status === 'REPEAT'
                          ? 'lesson-item--repeat'
                          : '';
                    return (
                      <button
                        key={lesson.id}
                        type="button"
                        className={`lesson-item ${statusClass} ${lesson.id === selectedLessonId ? 'active' : ''}`}
                        onClick={() => {
                          setSelectedLessonId(lesson.id);
                          setEditingMarkdown(false);
                          setEditingLessonTitle(false);
                        }}
                      >
                        <span
                          className="row-wrap"
                          style={{ gap: '0.45rem', flexWrap: 'nowrap', minWidth: 0, flex: 1 }}
                        >
                          {lesson.status === 'COMPLETED' ? (
                            <CheckCircle2 size={14} color="var(--success)" style={{ flexShrink: 0 }} />
                          ) : lesson.status === 'REPEAT' ? (
                            <RotateCcw size={14} color="var(--warning)" style={{ flexShrink: 0 }} />
                          ) : (
                            <Circle size={14} color="var(--text-light)" style={{ flexShrink: 0 }} />
                          )}
                          <span
                            style={{
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {lesson.title}
                          </span>
                        </span>
                        <span className="badge badge-neutral" style={{ flexShrink: 0 }}>
                          {lesson.tasks.length}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </aside>
            )}

            {/* Selected Lesson Content */}
            <section className="stack-lg">
              {!selectedLesson ? (
                <div className="card">
                  <p className="muted-text" style={{ margin: 0 }}>
                    {isAdmin
                      ? 'Створіть перший урок зліва, щоб додати конспект, файли та завдання.'
                      : 'Виберіть урок у списку зліва.'}
                  </p>
                </div>
              ) : (
                <>
                  {/* Lesson Title & Theory Markdown */}
                  <div className="card stack-md">
                    <div className="row-between">
                      {editingLessonTitle ? (
                        <form onSubmit={handleRenameLesson} className="row-wrap" style={{ flex: 1 }}>
                          <input
                            className="input"
                            style={{ maxWidth: '420px' }}
                            value={lessonTitleDraft}
                            onChange={(e) => setLessonTitleDraft(e.target.value)}
                            required
                          />
                          <button type="submit" className="btn btn-primary btn-sm">
                            Зберегти
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => setEditingLessonTitle(false)}
                          >
                            Скасувати
                          </button>
                        </form>
                      ) : (
                        <div className="row-wrap">
                          <BookOpen size={20} color="var(--primary)" />
                          <h2 style={{ margin: 0, fontSize: '1.2rem' }}>{selectedLesson.title}</h2>
                          {selectedLesson.status === 'COMPLETED' && (
                            <span className="badge badge-success">
                              <CheckCircle2 size={13} />
                              <span>Пройдено</span>
                            </span>
                          )}
                          {selectedLesson.status === 'REPEAT' && (
                            <span className="badge badge-warning">
                              <RotateCcw size={13} />
                              <span>Повторно</span>
                            </span>
                          )}
                        </div>
                      )}

                      {isAdmin && (
                        <div className="row-wrap">
                          <div className="status-pills" role="group" aria-label="Статус уроку">
                            <button
                              type="button"
                              className={`status-pill-btn ${selectedLesson.status === 'NOT_COMPLETED' ? 'active-not-completed' : ''}`}
                              onClick={() => void handleChangeLessonStatus(selectedLesson.id, 'NOT_COMPLETED')}
                            >
                              <Circle size={13} />
                              <span>Не пройдено</span>
                            </button>
                            <button
                              type="button"
                              className={`status-pill-btn ${selectedLesson.status === 'COMPLETED' ? 'active-completed' : ''}`}
                              onClick={() => void handleChangeLessonStatus(selectedLesson.id, 'COMPLETED')}
                            >
                              <CheckCircle2 size={13} />
                              <span>Пройдено</span>
                            </button>
                            <button
                              type="button"
                              className={`status-pill-btn ${selectedLesson.status === 'REPEAT' ? 'active-repeat' : ''}`}
                              onClick={() => void handleChangeLessonStatus(selectedLesson.id, 'REPEAT')}
                            >
                              <RotateCcw size={13} />
                              <span>Повторно</span>
                            </button>
                          </div>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => {
                              setLessonTitleDraft(selectedLesson.title);
                              setEditingLessonTitle((prev) => !prev);
                            }}
                          >
                            Перейменувати
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => setEditingMarkdown((prev) => !prev)}
                          >
                            <Edit3 size={14} />
                            <span>{editingMarkdown ? 'Закрити редактор' : 'Редагувати конспект'}</span>
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => void handleDeleteLesson(selectedLesson)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      )}
                    </div>

                    {editingMarkdown ? (
                      <MarkdownEditor
                        initialValue={selectedLesson.theoryMarkdown}
                        onSave={handleSaveMarkdown}
                        onUploadFile={handleUploadMarkdownFile}
                        onCancel={() => setEditingMarkdown(false)}
                      />
                    ) : (
                      <MarkdownViewer content={selectedLesson.theoryMarkdown} />
                    )}
                  </div>

                  {/* Lesson Attachments */}
                  {(selectedLesson.attachments.length > 0 || isAdmin) && (
                    <div className="card stack-md">
                      <div className="row-between">
                        <h3 className="card-title">Файли уроку</h3>
                      </div>

                      {selectedLesson.attachments.length > 0 ? (
                        <div className="attachment-list">
                          {selectedLesson.attachments.map((att) => (
                            <div key={att.id} className="attachment-chip">
                              <Paperclip size={14} />
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                style={{ padding: '0.1rem 0.25rem' }}
                                onClick={() => void api.attachments.download(att)}
                              >
                                <Download size={14} />
                                <span>
                                  {att.fileName} ({formatBytes(att.fileSize)})
                                </span>
                              </button>
                              {isAdmin && (
                                <button
                                  type="button"
                                  className="btn btn-ghost btn-sm"
                                  style={{ padding: '0.1rem 0.25rem', color: 'var(--danger)' }}
                                  onClick={() => void handleDeleteLessonAttachment(att.id)}
                                >
                                  <Trash2 size={13} />
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="muted-text" style={{ margin: 0 }}>
                          Додаткові файли до уроку ще не прикріплені.
                        </p>
                      )}

                      {isAdmin && (
                        <FileDropzone
                          label="Прикріпити архів, код або матеріал до уроку"
                          onFileSelected={handleUploadLessonAttachment}
                          loading={uploadingLessonFile}
                        />
                      )}
                    </div>
                  )}

                  {/* Lesson Tasks */}
                  <div className="stack-md">
                    <div className="row-between">
                      <h3 style={{ margin: 0, fontSize: '1.1rem' }}>
                        Завдання ({selectedLesson.tasks.length})
                      </h3>
                      {isAdmin && (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => setShowNewTaskForm((prev) => !prev)}
                        >
                          <Plus size={15} />
                          <span>Додати завдання</span>
                        </button>
                      )}
                    </div>

                    {isAdmin && showNewTaskForm && (
                      <form onSubmit={handleCreateTask} className="card stack-sm">
                        <h4 style={{ margin: 0 }}>Нове завдання</h4>
                        <div className="row-wrap">
                          <div className="form-group" style={{ width: '150px', marginBottom: 0 }}>
                            <label className="form-label">Номер *</label>
                            <input
                              className="input"
                              value={taskNumber}
                              onChange={(e) => setTaskNumber(e.target.value)}
                              placeholder="1.1 або 1"
                              required
                            />
                          </div>
                          <div className="form-group" style={{ flex: 1, minWidth: '220px', marginBottom: 0 }}>
                            <label className="form-label">Назва (необов'язково)</label>
                            <input
                              className="input"
                              value={taskTitle}
                              onChange={(e) => setTaskTitle(e.target.value)}
                              placeholder="Наприклад: Калькулятор функцій"
                            />
                          </div>
                        </div>

                        <div className="form-group" style={{ marginBottom: 0 }}>
                          <label className="form-label">Опис</label>
                          <textarea
                            className="textarea"
                            rows={3}
                            value={taskDesc}
                            onChange={(e) => setTaskDesc(e.target.value)}
                            placeholder="Умова завдання..."
                          />
                        </div>

                        <div className="form-group" style={{ marginBottom: 0 }}>
                          <label className="form-label">Початковий код (необов'язково)</label>
                          <textarea
                            className="textarea textarea-mono"
                            rows={5}
                            value={taskCode}
                            onChange={(e) => setTaskCode(e.target.value)}
                            placeholder="// Вставте шаблон або приклад коду..."
                          />
                        </div>

                        <div className="form-group" style={{ marginBottom: 0 }}>
                          <label className="form-label">Нотатка викладача (необов'язково)</label>
                          <input
                            className="input"
                            value={taskNotes}
                            onChange={(e) => setTaskNotes(e.target.value)}
                            placeholder="Коментар для групи..."
                          />
                        </div>

                        <div className="row-wrap">
                          <button type="submit" className="btn btn-primary btn-sm" disabled={creatingTask}>
                            {creatingTask ? 'Створення...' : 'Створити завдання'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => setShowNewTaskForm(false)}
                          >
                            Скасувати
                          </button>
                        </div>
                      </form>
                    )}

                    {selectedLesson.tasks.length === 0 ? (
                      <div className="card">
                        <p className="muted-text" style={{ margin: 0 }}>
                          Завдань у цьому уроці поки що немає.
                        </p>
                      </div>
                    ) : (
                      selectedLesson.tasks.map((task) => (
                        <TaskCard
                          key={task.id}
                          task={task}
                          isAdmin={isAdmin}
                          onTaskUpdated={handleTaskUpdated}
                          onTaskDeleted={handleTaskDeleted}
                        />
                      ))
                    )}
                  </div>
                </>
              )}
            </section>
          </div>
        )}
      </div>

      {!isAdmin && (
        <StudentMessageModal
          isOpen={messageModalOpen}
          allowStudentMessages={group?.allowStudentMessages ?? true}
          onClose={() => setMessageModalOpen(false)}
        />
      )}
    </Layout>
  );
}
