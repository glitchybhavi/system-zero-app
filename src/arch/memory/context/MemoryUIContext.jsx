/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, useRef, useEffect, useCallback } from 'react';

const MemoryUIContext = createContext(null);

export function MemoryUIProvider({ children }) {
  const [activeSection, setActiveSection] = useState('hierarchy');
  const [displayRadix, setDisplayRadix] = useState('hex'); // 'hex' | 'dec'
  const [stepSpeed, setStepSpeed] = useState(1200); // 1200ms | 600ms
  const [l2Enabled, setL2Enabled] = useState(true);
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showMemoryToast = useCallback((message, type = 'success') => {
    const id = Date.now();
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ id, message, type });
    toastTimerRef.current = setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 2800);
  }, []);

  const dismissMemoryToast = useCallback(() => {
    setToast(null);
  }, []);

  const toggleDisplayRadix = () => {
    setDisplayRadix((prev) => (prev === 'hex' ? 'dec' : 'hex'));
  };

  const toggleStepSpeed = () => {
    setStepSpeed((prev) => (prev === 1200 ? 600 : 1200));
  };

  const toggleL2Enabled = () => {
    setL2Enabled((prev) => !prev);
  };

  const formatRadix = useCallback(
    (val, pad = 4) => {
      if (val === undefined || val === null) return '';
      const num = Number(val);
      if (Number.isNaN(num)) return String(val);
      if (displayRadix === 'dec') return num.toString(10);
      return `0x${num.toString(16).toUpperCase().padStart(pad, '0')}`;
    },
    [displayRadix]
  );

  const value = {
    activeSection,
    setActiveSection,
    displayRadix,
    toggleDisplayRadix,
    stepSpeed,
    toggleStepSpeed,
    l2Enabled,
    toggleL2Enabled,
    formatRadix,
    toast,
    showMemoryToast,
    dismissMemoryToast,
  };

  return <MemoryUIContext.Provider value={value}>{children}</MemoryUIContext.Provider>;
}

export function useMemoryUI() {
  const ctx = useContext(MemoryUIContext);
  if (!ctx) {
    throw new Error('useMemoryUI must be used within a MemoryUIProvider');
  }
  return ctx;
}
