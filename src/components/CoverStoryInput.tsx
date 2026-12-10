'use client';

import React, { useRef, useState } from 'react';
import { useShortcuts } from './useShortcuts';

interface Props {
  onSave: (story: string) => void;
}

export function CoverStoryInput({ onSave }: Props) {
  const [coverStory, setCoverStory] = useState('');
  const [saved, setSaved] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleSave = () => {
    const trimmed = coverStory.trim();
    if (!trimmed) return;
    onSave(trimmed);
    setSaved(true);
    document.getElementById('safevoice-chat-input')?.focus();
  };

  useShortcuts({
    onCtrlEnter: (target) => {
      if (target === inputRef.current) handleSave();
    },
  });

  return (
    <div className="rounded-xl border border-border-subtle bg-surface p-3 flex flex-col gap-2">
      <label className="text-[15px] font-semibold">
        Safe Cover Story / Callback Window (Optional)
      </label>
      <div className="flex gap-2">
        <input
          ref={inputRef}
          type="text"
          value={coverStory}
          onChange={(e) => {
            setCoverStory(e.target.value);
            setSaved(false);
          }}
          placeholder="e.g., Free health checkup, 4–6 PM"
          className="flex-1 min-h-12 rounded-lg border border-border-subtle px-3 text-base md:text-sm text-foreground"
        />
        <button
          type="button"
          onClick={handleSave}
          className="min-h-12 min-w-12 px-4 rounded-lg bg-navy-primary text-white text-[15px] font-bold"
        >
          {saved ? 'Saved' : 'Attach'}
        </button>
      </div>
    </div>
  );
}
