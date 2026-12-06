import React, { useRef, useState } from 'react';
import { Save, Upload, X } from 'lucide-react';
import MarkdownViewer from './MarkdownViewer';

interface MarkdownEditorProps {
  initialValue: string;
  onSave: (value: string) => Promise<void>;
  onUploadFile?: (file: File) => Promise<void>;
  onCancel: () => void;
}

type EditorMode = 'write' | 'preview' | 'split';

export default function MarkdownEditor({
  initialValue,
  onSave,
  onUploadFile,
  onCancel,
}: MarkdownEditorProps) {
  const [value, setValue] = useState(initialValue);
  const [mode, setMode] = useState<EditorMode>('split');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      await onSave(value);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не вдалося зберегти конспект.');
    } finally {
      setSaving(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);

    if (onUploadFile) {
      setSaving(true);
      try {
        await onUploadFile(file);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Не вдалося завантажити .md файл.');
      } finally {
        setSaving(false);
        e.target.value = '';
      }
      return;
    }

    const text = await file.text();
    setValue(text);
    e.target.value = '';
  };

  return (
    <div className="stack-md">
      {error && <div className="alert alert-danger">{error}</div>}

      <div className="editor-tabs">
        <div className="tab-group">
          <button
            type="button"
            className={`tab-btn ${mode === 'write' ? 'active' : ''}`}
            onClick={() => setMode('write')}
          >
            Редактор
          </button>
          <button
            type="button"
            className={`tab-btn ${mode === 'split' ? 'active' : ''}`}
            onClick={() => setMode('split')}
          >
            Поруч
          </button>
          <button
            type="button"
            className={`tab-btn ${mode === 'preview' ? 'active' : ''}`}
            onClick={() => setMode('preview')}
          >
            Перегляд
          </button>
        </div>

        <div className="row-wrap">
          <input
            ref={fileInputRef}
            type="file"
            accept=".md,.markdown,.txt"
            style={{ display: 'none' }}
            onChange={handleFileChange}
          />
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => fileInputRef.current?.click()}
            disabled={saving}
          >
            <Upload size={15} />
            <span>Завантажити .md файл</span>
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel} disabled={saving}>
            <X size={15} />
            <span>Скасувати</span>
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={handleSave} disabled={saving}>
            <Save size={15} />
            <span>{saving ? 'Збереження...' : 'Зберегти'}</span>
          </button>
        </div>
      </div>

      {mode === 'write' && (
        <textarea
          className="textarea textarea-mono"
          rows={14}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="# Тема уроку&#10;&#10;Напишіть конспект у форматі Markdown..."
        />
      )}

      {mode === 'preview' && (
        <div className="editor-preview-box">
          <MarkdownViewer content={value} />
        </div>
      )}

      {mode === 'split' && (
        <div className="editor-split">
          <textarea
            className="textarea textarea-mono"
            rows={14}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="# Тема уроку&#10;&#10;Напишіть конспект у форматі Markdown..."
          />
          <div className="editor-preview-box">
            <MarkdownViewer content={value} />
          </div>
        </div>
      )}
    </div>
  );
}
