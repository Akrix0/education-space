import React, { useEffect, useState } from 'react';
import { Download, Send, X } from 'lucide-react';
import { api, formatBytes } from '../api/client';
import type { StudentMessage } from '../types';
import FileDropzone from './FileDropzone';

interface StudentMessageModalProps {
  isOpen: boolean;
  allowStudentMessages: boolean;
  onClose: () => void;
}

export default function StudentMessageModal({
  isOpen,
  allowStudentMessages,
  onClose,
}: StudentMessageModalProps) {
  const [textContent, setTextContent] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [sending, setSending] = useState(false);
  const [history, setHistory] = useState<StudentMessage[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setSuccessMsg(null);
    setLoadingHistory(true);
    api.messages
      .list()
      .then(setHistory)
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Не вдалося завантажити історію.');
      })
      .finally(() => setLoadingHistory(false));
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!textContent.trim() && !file) {
      setError('Введіть текст/код або виберіть файл.');
      return;
    }

    setSending(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const created = await api.messages.send({
        textContent: textContent.trim() || undefined,
        file,
      });
      setHistory((prev) => [created, ...prev]);
      setTextContent('');
      setFile(null);
      setSuccessMsg('Повідомлення надіслано викладачу.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не вдалося надіслати повідомлення.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel stack-md" onClick={(e) => e.stopPropagation()}>
        <div className="row-between">
          <h2 className="card-title">Надіслати викладачу</h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        {!allowStudentMessages ? (
          <div className="alert alert-warning">
            Викладач тимчасово вимкнув надсилання повідомлень і файлів для вашої групи.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="stack-sm">
            {error && <div className="alert alert-danger">{error}</div>}
            {successMsg && <div className="alert alert-info">{successMsg}</div>}

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Текст або код (видно лише викладачу)</label>
              <textarea
                className="textarea textarea-mono"
                rows={4}
                value={textContent}
                onChange={(e) => setTextContent(e.target.value)}
                placeholder="Вставте ваше рішення, запитання або код..."
              />
            </div>

            <FileDropzone
              label="Або прикріпіть файл / .zip архів"
              selectedFile={file}
              onFileSelected={(selected) => setFile(selected)}
              disabled={sending}
            />

            {file && (
              <div className="row-between">
                <span className="muted-text">
                  Обрано: <strong>{file.name}</strong> ({formatBytes(file.size)})
                </span>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setFile(null)}
                >
                  Прибрати файл
                </button>
              </div>
            )}

            <div className="row-wrap" style={{ justifyContent: 'flex-end' }}>
              <button type="submit" className="btn btn-primary" disabled={sending}>
                <Send size={16} />
                <span>{sending ? 'Надсилання...' : 'Надіслати викладачу'}</span>
              </button>
            </div>
          </form>
        )}

        <hr style={{ border: 'none', borderTop: '1px solid var(--border)', margin: '0.25rem 0' }} />

        <div className="stack-sm">
          <h3 style={{ margin: 0, fontSize: '0.95rem' }}>Мої надіслані повідомлення</h3>
          {loadingHistory ? (
            <p className="muted-text">Завантаження...</p>
          ) : history.length === 0 ? (
            <p className="muted-text">Ви ще нічого не надсилали викладачу.</p>
          ) : (
            history.map((msg) => (
              <div key={msg.id} className="card stack-sm" style={{ padding: '0.85rem' }}>
                <div className="row-between">
                  <span className="muted-text">
                    {new Date(msg.createdAt).toLocaleString('uk-UA')}
                  </span>
                  <span className={`badge ${msg.isRead ? 'badge-success' : 'badge-neutral'}`}>
                    {msg.isRead ? 'Переглянуто' : 'Надіслано'}
                  </span>
                </div>
                {msg.textContent && (
                  <pre
                    style={{
                      margin: 0,
                      whiteSpace: 'pre-wrap',
                      fontFamily: 'var(--font-mono)',
                      fontSize: '0.84rem',
                      background: 'var(--surface-muted)',
                      padding: '0.55rem',
                      borderRadius: '6px',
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
      </div>
    </div>
  );
}
