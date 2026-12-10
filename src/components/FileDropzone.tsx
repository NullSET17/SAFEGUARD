'use client';

import React, { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

const MAX_BYTES = 4 * 1024 * 1024;
const ALLOWED_MIME = new Set(['application/pdf', 'image/png', 'image/jpeg', 'text/plain']);
const ALLOWED_EXT = new Set(['.pdf', '.png', '.jpg', '.jpeg', '.txt']);

interface Props {
  files: File[];
  onFilesChange?: (files: File[]) => void;
  disabled?: boolean;
  maxFiles?: number;
  className?: string;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getExt(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx >= 0 ? name.slice(idx).toLowerCase() : '';
}

export function FileDropzone({
  files,
  onFilesChange,
  disabled = false,
  maxFiles = 5,
  className = '',
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const urlsRef = useRef<Map<string, string>>(new Map());
  const [dragActive, setDragActive] = useState(false);
  const [rejections, setRejections] = useState<string[]>([]);

  useEffect(() => {
    const map = urlsRef.current;
    return () => {
      map.forEach((url) => URL.revokeObjectURL(url));
      map.clear();
    };
  }, []);

  const fileKey = (f: File) => `${f.name}-${f.size}-${f.lastModified}`;

  const processFiles = (incoming: FileList | null) => {
    if (!incoming || disabled) return;
    const next = [...files];
    const errs: string[] = [];

    // Note: Client-side validation is for UX only; server must re-validate.
    // TODO: Backend: POST multipart to /api/incidents/:id/attachments, with server-side type and size re-validation, virus scan and encrypted storage.
    for (const file of Array.from(incoming)) {
      if (next.length >= maxFiles) {
        errs.push(`${file.name}: max ${maxFiles} files`);
        continue;
      }
      if (!ALLOWED_MIME.has(file.type) || !ALLOWED_EXT.has(getExt(file.name))) {
        errs.push(`${file.name}: unsupported type`);
        continue;
      }
      if (file.size > MAX_BYTES) {
        errs.push(`${file.name}: over 4 MB`);
        continue;
      }
      const key = fileKey(file);
      if (next.some((existing) => fileKey(existing) === key)) continue;
      if (file.type.startsWith('image/')) {
        urlsRef.current.set(key, URL.createObjectURL(file));
      }
      next.push(file);
    }

    setRejections(errs);
    if (errs.length > 0) toast.error(errs[0]);
    onFilesChange?.(next);
    if (inputRef.current) inputRef.current.value = '';
  };

  const removeFile = (target: File) => {
    const key = fileKey(target);
    const url = urlsRef.current.get(key);
    if (url) {
      URL.revokeObjectURL(url);
      urlsRef.current.delete(key);
    }
    onFilesChange?.(files.filter((f) => fileKey(f) !== key));
  };

  return (
    <div className={`flex flex-col gap-3 ${className}`}>
      <h3 className="text-[15px] font-bold">Case Attachments</h3>
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-disabled={disabled}
        onClick={() => !disabled && inputRef.current?.click()}
        onKeyDown={(e) => {
          if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragEnter={(e) => { e.preventDefault(); if (!disabled) setDragActive(true); }}
        onDragOver={(e) => { e.preventDefault(); if (!disabled) setDragActive(true); }}
        onDragLeave={(e) => { e.preventDefault(); setDragActive(false); }}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          processFiles(e.dataTransfer.files);
        }}
        className={`min-h-24 rounded-xl border-2 border-dashed p-4 flex flex-col items-center justify-center text-center gap-1 transition-colors focus:outline-none focus:ring-2 focus:ring-navy-primary ${
          disabled
            ? 'opacity-50 cursor-not-allowed border-command-border bg-command-bg'
            : dragActive
              ? 'border-blue-400 bg-navy-primary/30 cursor-pointer'
              : 'border-command-border bg-command-bg hover:border-blue-400/60 cursor-pointer'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".pdf,.png,.jpg,.jpeg,.txt"
          disabled={disabled}
          onChange={(e) => processFiles(e.target.files)}
          className="hidden"
        />
        <span className="text-[15px] font-semibold">
          {disabled ? 'Select an incident to attach files' : 'Drop files here or browse'}
        </span>
        <span className="text-xs text-slate-400">PDF, PNG, JPG, TXT, up to 4 MB each (max {maxFiles})</span>
      </div>

      <div aria-live="polite">
        {rejections.length > 0 && (
          <div className="rounded-xl border border-amber-outreach/60 bg-command-bg px-3 py-2 text-[14px] text-amber-soft">
            {rejections.join(' • ')}
          </div>
        )}
      </div>

      {files.length > 0 && (
        <ul className="flex flex-col gap-2">
          {files.map((file) => {
            const key = fileKey(file);
            const thumb = urlsRef.current.get(key);
            return (
              <li key={key} className="rounded-xl border border-command-border bg-command-bg px-3 py-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  {thumb ? (
                    <img src={thumb} alt={file.name} className="w-8 h-8 rounded object-cover shrink-0" />
                  ) : (
                    <span className="w-8 h-8 rounded bg-command-surface flex items-center justify-center text-xs font-mono shrink-0">
                      {getExt(file.name).replace('.', '').toUpperCase() || 'DOC'}
                    </span>
                  )}
                  <span className="text-[15px] truncate">{file.name}</span>
                  <span className="font-mono text-xs px-2 py-0.5 rounded bg-command-surface text-blue-200 shrink-0">
                    {formatBytes(file.size)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => removeFile(file)}
                  aria-label={`Remove ${file.name}`}
                  className="min-h-11 min-w-11 rounded-lg hover:bg-command-surface text-slate-300 font-bold flex items-center justify-center shrink-0"
                >
                  ✕
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
