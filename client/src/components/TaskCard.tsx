import { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Edit3,
  Paperclip,
  Trash2,
} from 'lucide-react';
import { api, formatBytes } from '../api/client';
import type { Attachment, Task } from '../types';
import FileDropzone from './FileDropzone';

interface TaskCardProps {
  task: Task;
  isAdmin: boolean;
  onTaskUpdated: (updated: Task) => void;
  onTaskDeleted: (taskId: string) => void;
}

export default function TaskCard({
  task,
  isAdmin,
  onTaskUpdated,
  onTaskDeleted,
}: TaskCardProps) {
  const [editing, setEditing] = useState(false);
  const [numberLabel, setNumberLabel] = useState(task.numberLabel);
  const [title, setTitle] = useState(task.title || '');
  const [description, setDescription] = useState(task.description || '');
  const [codeSnippet, setCodeSnippet] = useState(task.codeSnippet || '');
  const [teacherNotes, setTeacherNotes] = useState(task.teacherNotes || '');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleToggleCompleted = async () => {
    setSaving(true);
    setError(null);
    try {
      const updated = await api.tasks.update(task.id, {
        isCompleted: !task.isCompleted,
      });
      onTaskUpdated(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Помилка оновлення статусу.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!numberLabel.trim()) {
      setError('Вкажіть номер завдання.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const updated = await api.tasks.update(task.id, {
        numberLabel: numberLabel.trim(),
        title: title.trim() || null,
        description: description.trim() || null,
        codeSnippet: codeSnippet.trim() || null,
        teacherNotes: teacherNotes.trim() || null,
      });
      onTaskUpdated(updated);
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не вдалося зберегти завдання.');
    } finally {
      setSaving(false);
    }
  };

  const handleUploadAttachment = async (file: File) => {
    setUploading(true);
    setError(null);
    try {
      const attachment = await api.attachments.upload({ taskId: task.id }, file);
      onTaskUpdated({
        ...task,
        attachments: [...task.attachments, attachment],
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не вдалося завантажити файл.');
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteAttachment = async (attId: string) => {
    setError(null);
    try {
      await api.attachments.delete(attId);
      onTaskUpdated({
        ...task,
        attachments: task.attachments.filter((a) => a.id !== attId),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не вдалося видалити файл.');
    }
  };

  const handleDownload = async (att: Attachment) => {
    try {
      await api.attachments.download(att);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Помилка завантаження файлу.');
    }
  };

  const handleDeleteTask = async () => {
    if (!window.confirm(`Видалити завдання ${task.numberLabel}?`)) return;
    setSaving(true);
    try {
      await api.tasks.delete(task.id);
      onTaskDeleted(task.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не вдалося видалити завдання.');
      setSaving(false);
    }
  };

  const handleCopyCode = async () => {
    if (!task.codeSnippet) return;
    await navigator.clipboard.writeText(task.codeSnippet);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="card stack-sm" style={{ borderLeft: task.isCompleted ? '4px solid var(--success)' : '4px solid var(--border-strong)' }}>
      {error && <div className="alert alert-danger">{error}</div>}

      <div className="row-between">
        <div className="row-wrap">
          <span className="badge badge-primary">Завдання {task.numberLabel}</span>
          {task.title && <strong style={{ fontSize: '1.02rem' }}>{task.title}</strong>}
          {task.isCompleted ? (
            <span className="badge badge-success">
              <CheckCircle2 size={14} />
              <span>Пройдено на уроці</span>
            </span>
          ) : (
            <span className="badge badge-warning">
              <Clock size={14} />
              <span>В роботі</span>
            </span>
          )}
        </div>

        {isAdmin && (
          <div className="row-wrap">
            <button
              type="button"
              className={`btn btn-sm ${task.isCompleted ? 'btn-secondary' : 'btn-success'}`}
              disabled={saving}
              onClick={() => void handleToggleCompleted()}
            >
              <CheckCircle2 size={14} />
              <span>{task.isCompleted ? 'Зняти відмітку' : 'Пройдено на уроці'}</span>
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setNumberLabel(task.numberLabel);
                setTitle(task.title || '');
                setDescription(task.description || '');
                setCodeSnippet(task.codeSnippet || '');
                setTeacherNotes(task.teacherNotes || '');
                setEditing((prev) => !prev);
              }}
            >
              <Edit3 size={14} />
              <span>Редагувати</span>
            </button>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              disabled={saving}
              onClick={() => void handleDeleteTask()}
            >
              <Trash2 size={14} />
            </button>
          </div>
        )}
      </div>

      {editing ? (
        <div className="stack-sm" style={{ marginTop: '0.5rem' }}>
          <div className="row-wrap">
            <div className="form-group" style={{ width: '140px', marginBottom: 0 }}>
              <label className="form-label">Номер</label>
              <input
                className="input"
                value={numberLabel}
                onChange={(e) => setNumberLabel(e.target.value)}
                placeholder="1.1"
              />
            </div>
            <div className="form-group" style={{ flex: 1, minWidth: '220px', marginBottom: 0 }}>
              <label className="form-label">Назва (необов'язково)</label>
              <input
                className="input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Наприклад: Робота з масивами"
              />
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Опис завдання</label>
            <textarea
              className="textarea"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Текст коду (опціонально)</label>
            <textarea
              className="textarea textarea-mono"
              rows={6}
              value={codeSnippet}
              onChange={(e) => setCodeSnippet(e.target.value)}
            />
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Нотатки викладача (опціонально)</label>
            <textarea
              className="textarea"
              rows={2}
              value={teacherNotes}
              onChange={(e) => setTeacherNotes(e.target.value)}
              placeholder="Наприклад: Звернути увагу на крайні випадки..."
            />
          </div>

          <div className="row-wrap">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={saving}
              onClick={() => void handleSaveEdit()}
            >
              {saving ? 'Збереження...' : 'Зберегти зміни'}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setEditing(false)}
              disabled={saving}
            >
              Скасувати
            </button>
          </div>
        </div>
      ) : (
        <>
          {task.description && (
            <p style={{ margin: '0.25rem 0', whiteSpace: 'pre-wrap' }}>{task.description}</p>
          )}

          {task.codeSnippet && (
            <div className="code-block-wrap">
              <div className="code-block-header">
                <span>Код завдання</span>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ color: '#e2e8f0', padding: '0.2rem 0.5rem' }}
                  onClick={() => void handleCopyCode()}
                >
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copied ? 'Скопійовано' : 'Копіювати'}</span>
                </button>
              </div>
              <pre className="code-block-pre">
                <code>{task.codeSnippet}</code>
              </pre>
            </div>
          )}

          {task.teacherNotes && (
            <div className="alert alert-info" style={{ marginTop: '0.35rem' }}>
              <div>
                <strong>Нотатка викладача:</strong>{' '}
                <span style={{ whiteSpace: 'pre-wrap' }}>{task.teacherNotes}</span>
              </div>
            </div>
          )}
        </>
      )}

      {(task.attachments.length > 0 || isAdmin) && (
        <div className="stack-sm" style={{ marginTop: '0.35rem' }}>
          {task.attachments.length > 0 && (
            <div className="attachment-list">
              {task.attachments.map((att) => (
                <div key={att.id} className="attachment-chip">
                  <Paperclip size={14} />
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    style={{ padding: '0.1rem 0.25rem' }}
                    onClick={() => void handleDownload(att)}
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
                      title="Видалити файл"
                      onClick={() => void handleDeleteAttachment(att.id)}
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {isAdmin && (
            <FileDropzone
              label="Прикріпити файл або .zip до завдання"
              onFileSelected={handleUploadAttachment}
              loading={uploading}
            />
          )}
        </div>
      )}
    </div>
  );
}
