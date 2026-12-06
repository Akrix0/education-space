import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  Check,
  Download,
  Edit3,
  FileText,
  Inbox,
  Plus,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { api, formatBytes } from '../api/client';
import GroupToggles from '../components/GroupToggles';
import Layout from '../components/Layout';
import type { Group, StudentMessage, User } from '../types';

type AdminTab = 'groups' | 'students' | 'messages';

export default function AdminPage() {
  const [tab, setTab] = useState<AdminTab>('groups');
  const [groups, setGroups] = useState<Group[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [messages, setMessages] = useState<StudentMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Groups tab state
  const [newGroupName, setNewGroupName] = useState('');
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [editingGroupName, setEditingGroupName] = useState('');

  // Students tab state
  const [studentGroupFilter, setStudentGroupFilter] = useState<string>('');
  const [newStudentName, setNewStudentName] = useState('');
  const [newStudentUsername, setNewStudentUsername] = useState('');
  const [newStudentPassword, setNewStudentPassword] = useState('');
  const [newStudentGroupId, setNewStudentGroupId] = useState('');
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editUserDisplayName, setEditUserDisplayName] = useState('');
  const [editUserUsername, setEditUserUsername] = useState('');
  const [editUserGroupId, setEditUserGroupId] = useState('');
  const [editUserPassword, setEditUserPassword] = useState('');

  // Messages tab state
  const [messageGroupFilter, setMessageGroupFilter] = useState<string>('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [groupsData, usersData, messagesData] = await Promise.all([
        api.groups.list(),
        api.users.list(),
        api.messages.list(),
      ]);
      setGroups(groupsData);
      setUsers(usersData);
      setMessages(messagesData);
      if (groupsData.length > 0 && !newStudentGroupId) {
        setNewStudentGroupId(groupsData[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не вдалося завантажити дані адмін-панелі.');
    } finally {
      setLoading(false);
    }
  }, [newStudentGroupId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const students = useMemo(
    () =>
      users
        .filter((u) => u.role === 'STUDENT')
        .filter((u) => !studentGroupFilter || u.groupId === studentGroupFilter),
    [users, studentGroupFilter],
  );

  const filteredMessages = useMemo(
    () =>
      messages.filter((m) => !messageGroupFilter || m.groupId === messageGroupFilter),
    [messages, messageGroupFilter],
  );

  const unreadCount = useMemo(
    () => messages.filter((m) => !m.isRead).length,
    [messages],
  );

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGroupName.trim()) return;
    setError(null);
    try {
      const created = await api.groups.create({ name: newGroupName.trim() });
      setGroups((prev) => [...prev, created]);
      setNewGroupName('');
      if (!newStudentGroupId) {
        setNewStudentGroupId(created.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не вдалося створити групу.');
    }
  };

  const handleRenameGroup = async (groupId: string) => {
    if (!editingGroupName.trim()) return;
    setError(null);
    try {
      const updated = await api.groups.update(groupId, { name: editingGroupName.trim() });
      setGroups((prev) => prev.map((g) => (g.id === groupId ? updated : g)));
      setEditingGroupId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не вдалося перейменувати групу.');
    }
  };

  const handleDeleteGroup = async (group: Group) => {
    if (
      !window.confirm(
        `Видалити групу "${group.name}" разом з усіма її уроками, завданнями, файлами та повідомленнями?`,
      )
    ) {
      return;
    }
    setError(null);
    try {
      await api.groups.delete(group.id);
      setGroups((prev) => prev.filter((g) => g.id !== group.id));
      setMessages((prev) => prev.filter((m) => m.groupId !== group.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не вдалося видалити групу.');
    }
  };

  const handleCreateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStudentName.trim() || !newStudentUsername.trim() || !newStudentPassword) return;
    setError(null);
    try {
      const created = await api.users.create({
        displayName: newStudentName.trim(),
        username: newStudentUsername.trim(),
        password: newStudentPassword,
        role: 'STUDENT',
        groupId: newStudentGroupId || null,
      });
      setUsers((prev) => [...prev, created]);
      setNewStudentName('');
      setNewStudentUsername('');
      setNewStudentPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не вдалося створити акаунт учня.');
    }
  };

  const startEditUser = (u: User) => {
    setEditingUserId(u.id);
    setEditUserDisplayName(u.displayName);
    setEditUserUsername(u.username);
    setEditUserGroupId(u.groupId || '');
    setEditUserPassword('');
  };

  const handleSaveUser = async (userId: string) => {
    setError(null);
    try {
      const updated = await api.users.update(userId, {
        displayName: editUserDisplayName.trim(),
        username: editUserUsername.trim(),
        groupId: editUserGroupId || null,
        ...(editUserPassword ? { password: editUserPassword } : {}),
      });
      setUsers((prev) => prev.map((u) => (u.id === userId ? updated : u)));
      setEditingUserId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не вдалося оновити дані учня.');
    }
  };

  const handleDeleteUser = async (u: User) => {
    if (!window.confirm(`Видалити акаунт учня "${u.displayName}" (@${u.username})?`)) return;
    setError(null);
    try {
      await api.users.delete(u.id);
      setUsers((prev) => prev.filter((x) => x.id !== u.id));
      setMessages((prev) => prev.filter((m) => m.studentId !== u.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не вдалося видалити учня.');
    }
  };

  const handleToggleMessageRead = async (msg: StudentMessage) => {
    try {
      const updated = await api.messages.toggleRead(msg.id, !msg.isRead);
      setMessages((prev) => prev.map((m) => (m.id === msg.id ? updated : m)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не вдалося змінити статус.');
    }
  };

  const handleDeleteMessage = async (msg: StudentMessage) => {
    if (!window.confirm('Видалити це повідомлення?')) return;
    try {
      await api.messages.delete(msg.id);
      setMessages((prev) => prev.filter((m) => m.id !== msg.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не вдалося видалити повідомлення.');
    }
  };

  return (
    <Layout>
      <div className="stack-lg">
        <div className="card row-between">
          <div>
            <h1 style={{ margin: 0, fontSize: '1.35rem' }}>Панель викладача</h1>
            <p className="muted-text" style={{ margin: '0.2rem 0 0' }}>
              Керування навчальними групами, акаунтами учнів та вхідними файлами
            </p>
          </div>

          <div className="tab-group">
            <button
              type="button"
              className={`tab-btn ${tab === 'groups' ? 'active' : ''}`}
              onClick={() => setTab('groups')}
            >
              Групи ({groups.length})
            </button>
            <button
              type="button"
              className={`tab-btn ${tab === 'students' ? 'active' : ''}`}
              onClick={() => setTab('students')}
            >
              Учні ({users.filter((u) => u.role === 'STUDENT').length})
            </button>
            <button
              type="button"
              className={`tab-btn ${tab === 'messages' ? 'active' : ''}`}
              onClick={() => setTab('messages')}
            >
              Вхідні від учнів {unreadCount > 0 ? `(${unreadCount} нових)` : ''}
            </button>
          </div>
        </div>

        {error && <div className="alert alert-danger">{error}</div>}

        {loading ? (
          <div className="card">Завантаження...</div>
        ) : (
          <>
            {/* GROUPS TAB */}
            {tab === 'groups' && (
              <div className="stack-md">
                <form onSubmit={handleCreateGroup} className="card row-wrap">
                  <input
                    className="input"
                    style={{ maxWidth: '340px' }}
                    value={newGroupName}
                    onChange={(e) => setNewGroupName(e.target.value)}
                    placeholder="Назва групи, напр. JavaScript(12:00)"
                    required
                  />
                  <button type="submit" className="btn btn-primary">
                    <Plus size={16} />
                    <span>Створити групу</span>
                  </button>
                </form>

                {groups.length === 0 ? (
                  <div className="card">
                    <p className="muted-text" style={{ margin: 0 }}>
                      Груп поки що немає. Створіть першу групу вище.
                    </p>
                  </div>
                ) : (
                  groups.map((group) => (
                    <div key={group.id} className="card stack-md">
                      <div className="row-between">
                        {editingGroupId === group.id ? (
                          <div className="row-wrap">
                            <input
                              className="input"
                              style={{ width: '260px' }}
                              value={editingGroupName}
                              onChange={(e) => setEditingGroupName(e.target.value)}
                            />
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => void handleRenameGroup(group.id)}
                            >
                              Зберегти
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => setEditingGroupId(null)}
                            >
                              Скасувати
                            </button>
                          </div>
                        ) : (
                          <div className="row-wrap">
                            <h2 style={{ margin: 0, fontSize: '1.15rem' }}>{group.name}</h2>
                            <span className="badge badge-neutral">
                              <Users size={13} />
                              <span>{group._count?.users ?? 0} учнів</span>
                            </span>
                            <span className="badge badge-neutral">
                              <BookOpen size={13} />
                              <span>{group._count?.lessons ?? 0} уроків</span>
                            </span>
                          </div>
                        )}

                        <div className="row-wrap">
                          <Link to={`/group/${group.id}`} className="btn btn-primary btn-sm">
                            <BookOpen size={14} />
                            <span>Відкрити уроки</span>
                          </Link>
                          <Link to={`/group/${group.id}/notes`} className="btn btn-secondary btn-sm">
                            <FileText size={14} />
                            <span>Конспекти</span>
                          </Link>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => {
                              setEditingGroupId(group.id);
                              setEditingGroupName(group.name);
                            }}
                          >
                            <Edit3 size={14} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => void handleDeleteGroup(group)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>

                      <GroupToggles
                        group={group}
                        onUpdated={(updated) =>
                          setGroups((prev) => prev.map((g) => (g.id === updated.id ? updated : g)))
                        }
                      />
                    </div>
                  ))
                )}
              </div>
            )}

            {/* STUDENTS TAB */}
            {tab === 'students' && (
              <div className="stack-md">
                <form onSubmit={handleCreateStudent} className="card stack-sm">
                  <h2 className="card-title">Створити акаунт учня</h2>
                  <div className="row-wrap">
                    <div className="form-group" style={{ flex: 1, minWidth: '180px', marginBottom: 0 }}>
                      <label className="form-label">Ім'я учня *</label>
                      <input
                        className="input"
                        value={newStudentName}
                        onChange={(e) => setNewStudentName(e.target.value)}
                        placeholder="Іван Петренко"
                        required
                      />
                    </div>
                    <div className="form-group" style={{ flex: 1, minWidth: '160px', marginBottom: 0 }}>
                      <label className="form-label">Логін *</label>
                      <input
                        className="input"
                        value={newStudentUsername}
                        onChange={(e) => setNewStudentUsername(e.target.value)}
                        placeholder="ivan_js12"
                        required
                      />
                    </div>
                    <div className="form-group" style={{ flex: 1, minWidth: '150px', marginBottom: 0 }}>
                      <label className="form-label">Пароль *</label>
                      <input
                        className="input"
                        value={newStudentPassword}
                        onChange={(e) => setNewStudentPassword(e.target.value)}
                        placeholder="Мінімум 4 символи"
                        required
                      />
                    </div>
                    <div className="form-group" style={{ flex: 1, minWidth: '180px', marginBottom: 0 }}>
                      <label className="form-label">Група</label>
                      <select
                        className="select"
                        value={newStudentGroupId}
                        onChange={(e) => setNewStudentGroupId(e.target.value)}
                      >
                        <option value="">Без групи</option>
                        {groups.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div style={{ alignSelf: 'flex-end' }}>
                      <button type="submit" className="btn btn-primary">
                        <UserPlus size={16} />
                        <span>Додати учня</span>
                      </button>
                    </div>
                  </div>
                </form>

                <div className="card stack-md">
                  <div className="row-between">
                    <h2 className="card-title">Список учнів</h2>
                    <select
                      className="select"
                      style={{ width: 'auto', minWidth: '200px' }}
                      value={studentGroupFilter}
                      onChange={(e) => setStudentGroupFilter(e.target.value)}
                    >
                      <option value="">Усі групи</option>
                      {groups.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {students.length === 0 ? (
                    <p className="muted-text" style={{ margin: 0 }}>
                      Учнів поки що немає.
                    </p>
                  ) : (
                    <div className="table-wrap">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Ім'я</th>
                            <th>Логін</th>
                            <th>Група</th>
                            <th>Новий пароль</th>
                            <th style={{ textAlign: 'right' }}>Дії</th>
                          </tr>
                        </thead>
                        <tbody>
                          {students.map((u) => {
                            const isEditing = editingUserId === u.id;
                            return (
                              <tr key={u.id}>
                                <td>
                                  {isEditing ? (
                                    <input
                                      className="input"
                                      value={editUserDisplayName}
                                      onChange={(e) => setEditUserDisplayName(e.target.value)}
                                    />
                                  ) : (
                                    <strong>{u.displayName}</strong>
                                  )}
                                </td>
                                <td>
                                  {isEditing ? (
                                    <input
                                      className="input"
                                      value={editUserUsername}
                                      onChange={(e) => setEditUserUsername(e.target.value)}
                                    />
                                  ) : (
                                    <code>@{u.username}</code>
                                  )}
                                </td>
                                <td>
                                  {isEditing ? (
                                    <select
                                      className="select"
                                      value={editUserGroupId}
                                      onChange={(e) => setEditUserGroupId(e.target.value)}
                                    >
                                      <option value="">Без групи</option>
                                      {groups.map((g) => (
                                        <option key={g.id} value={g.id}>
                                          {g.name}
                                        </option>
                                      ))}
                                    </select>
                                  ) : (
                                    <span className="badge badge-neutral">
                                      {u.group?.name || 'Без групи'}
                                    </span>
                                  )}
                                </td>
                                <td>
                                  {isEditing ? (
                                    <input
                                      className="input"
                                      value={editUserPassword}
                                      onChange={(e) => setEditUserPassword(e.target.value)}
                                      placeholder="Залиште порожнім, щоб не змінювати"
                                    />
                                  ) : (
                                    <span className="muted-text">••••••••</span>
                                  )}
                                </td>
                                <td style={{ textAlign: 'right' }}>
                                  {isEditing ? (
                                    <div className="row-wrap" style={{ justifyContent: 'flex-end' }}>
                                      <button
                                        type="button"
                                        className="btn btn-primary btn-sm"
                                        onClick={() => void handleSaveUser(u.id)}
                                      >
                                        Зберегти
                                      </button>
                                      <button
                                        type="button"
                                        className="btn btn-ghost btn-sm"
                                        onClick={() => setEditingUserId(null)}
                                      >
                                        Скасувати
                                      </button>
                                    </div>
                                  ) : (
                                    <div className="row-wrap" style={{ justifyContent: 'flex-end' }}>
                                      <button
                                        type="button"
                                        className="btn btn-secondary btn-sm"
                                        onClick={() => startEditUser(u)}
                                      >
                                        <Edit3 size={14} />
                                      </button>
                                      <button
                                        type="button"
                                        className="btn btn-danger btn-sm"
                                        onClick={() => void handleDeleteUser(u)}
                                      >
                                        <Trash2 size={14} />
                                      </button>
                                    </div>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* MESSAGES TAB */}
            {tab === 'messages' && (
              <div className="stack-md">
                <div className="card row-between">
                  <div className="row-wrap">
                    <Inbox size={20} color="var(--primary)" />
                    <h2 className="card-title">Вхідні повідомлення та файли від учнів</h2>
                  </div>

                  <select
                    className="select"
                    style={{ width: 'auto', minWidth: '200px' }}
                    value={messageGroupFilter}
                    onChange={(e) => setMessageGroupFilter(e.target.value)}
                  >
                    <option value="">Усі групи</option>
                    {groups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </div>

                {filteredMessages.length === 0 ? (
                  <div className="card">
                    <p className="muted-text" style={{ margin: 0 }}>
                      Повідомлень від учнів поки що немає.
                    </p>
                  </div>
                ) : (
                  filteredMessages.map((msg) => (
                    <div
                      key={msg.id}
                      className="card stack-sm"
                      style={{
                        borderLeft: msg.isRead
                          ? '4px solid var(--border-strong)'
                          : '4px solid var(--primary)',
                      }}
                    >
                      <div className="row-between">
                        <div className="row-wrap">
                          <strong>{msg.student.displayName}</strong>
                          <span className="muted-text">@{msg.student.username}</span>
                          <span className="badge badge-primary">{msg.group.name}</span>
                          <span className="muted-text">
                            {new Date(msg.createdAt).toLocaleString('uk-UA')}
                          </span>
                        </div>

                        <div className="row-wrap">
                          <button
                            type="button"
                            className={`btn btn-sm ${msg.isRead ? 'btn-secondary' : 'btn-success'}`}
                            onClick={() => void handleToggleMessageRead(msg)}
                          >
                            <Check size={14} />
                            <span>{msg.isRead ? 'Прочитано' : 'Позначити прочитаним'}</span>
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => void handleDeleteMessage(msg)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>

                      {msg.textContent && (
                        <pre
                          style={{
                            margin: 0,
                            whiteSpace: 'pre-wrap',
                            fontFamily: 'var(--font-mono)',
                            fontSize: '0.86rem',
                            background: 'var(--surface-muted)',
                            padding: '0.75rem',
                            borderRadius: '8px',
                          }}
                        >
                          {msg.textContent}
                        </pre>
                      )}

                      {msg.fileName && (
                        <div>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => void api.messages.download(msg)}
                          >
                            <Download size={14} />
                            <span>
                              {msg.fileName} ({formatBytes(msg.fileSize)})
                            </span>
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}
          </>
        )}
      </div>
    </Layout>
  );
}
