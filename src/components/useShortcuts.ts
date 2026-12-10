'use client';

import { useEffect } from 'react';

interface ShortcutOptions {
  onCtrlEnter?: (target: HTMLElement | null) => void;
  enabled?: boolean;
}

export function useShortcuts({ onCtrlEnter, enabled = true }: ShortcutOptions) {
  useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      const isMac =
        typeof navigator !== 'undefined' && /Mac|iPod|iPhone|iPad/i.test(navigator.platform);
      const mod = isMac ? event.metaKey : event.ctrlKey;

      if (mod && event.key === 'Enter' && onCtrlEnter) {
        const target = event.target as HTMLElement | null;
        event.preventDefault();
        onCtrlEnter(target);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onCtrlEnter, enabled]);
}
