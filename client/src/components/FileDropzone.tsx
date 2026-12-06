import { useRef, useState } from 'react';
import { UploadCloud } from 'lucide-react';
import { formatBytes } from '../api/client';

interface FileDropzoneProps {
  onFileSelected: (file: File) => void | Promise<void>;
  selectedFile?: File | null;
  accept?: string;
  label?: string;
  disabled?: boolean;
  loading?: boolean;
}

export default function FileDropzone({
  onFileSelected,
  selectedFile,
  accept,
  label = 'Перетягніть файл сюди або натисніть для вибору',
  disabled = false,
  loading = false,
}: FileDropzoneProps) {
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const handleFiles = (files: FileList | null) => {
    const file = files?.[0];
    if (file && !disabled && !loading) {
      void onFileSelected(file);
    }
  };

  return (
    <div
      className={`dropzone ${dragging ? 'dragging' : ''}`}
      onClick={() => {
        if (!disabled && !loading) {
          inputRef.current?.click();
        }
      }}
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled && !loading) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        handleFiles(e.dataTransfer.files);
      }}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          inputRef.current?.click();
        }
      }}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        style={{ display: 'none' }}
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <div className="stack-sm" style={{ alignItems: 'center' }}>
        <UploadCloud size={22} color="var(--primary)" />
        <span style={{ fontWeight: 500 }}>
          {loading ? 'Завантаження файлу...' : label}
        </span>
        {selectedFile && (
          <span className="badge badge-primary">
            {selectedFile.name} ({formatBytes(selectedFile.size)})
          </span>
        )}
      </div>
    </div>
  );
}
