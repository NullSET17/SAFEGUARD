'use client';

import React, { useState } from 'react';
import { toast } from 'sonner';

interface Props {
  value: string;
  label?: string;
}

export function CopyButton({ value, label = 'Copy' }: Props) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(value);
      }
      setCopied(true);
      toast.success('Copied');
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error('Copy failed');
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="min-h-11 min-w-11 px-3 rounded-lg border border-command-border bg-command-bg text-blue-100 text-xs font-bold hover:bg-navy-primary transition-colors"
    >
      {copied ? 'Copied' : label}
    </button>
  );
}
