'use client';

import { useCallback, useRef, useState } from 'react';
import type { ViewState } from '@/lib/mock-data';

export function useMockLoad(initialState: ViewState = 'populated') {
  const [viewState, setViewState] = useState<ViewState>(initialState);
  const [activeStep, setActiveStep] = useState(0);
  const failOnceRef = useRef(false);

  const triggerLoad = useCallback((onComplete?: () => void, simulateFailOnce = false) => {
    setViewState('loading');
    setActiveStep(0);

    setTimeout(() => setActiveStep(1), 350);
    setTimeout(() => setActiveStep(2), 700);
    setTimeout(() => {
      if (simulateFailOnce && !failOnceRef.current) {
        failOnceRef.current = true;
        setViewState('error');
        return;
      }
      failOnceRef.current = false;
      onComplete?.();
      setViewState('populated');
    }, 1050);
  }, []);

  return { viewState, setViewState, activeStep, triggerLoad };
}
