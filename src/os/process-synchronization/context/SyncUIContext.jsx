import { createContext, useState, useEffect } from 'react';

export const SyncUIContext = createContext();

export function SyncUIProvider({ children }) {
  const [isConfigOpen, setIsConfigOpen] = useState(false);
  const [showAuditLog, setShowAuditLog] = useState(true);
  const [openDrawer, setOpenDrawer] = useState(null);
  const [showGuide, setShowGuide] = useState(() => {
    const saved = localStorage.getItem('system-zero-guide');
    if (saved !== null) {
      return saved === 'true';
    }
    return false;
  });
  const [hapticsEnabled, setHapticsEnabled] = useState(() => {
    const saved = localStorage.getItem('system-zero-haptics');
    if (saved !== null) {
      return saved === 'true';
    }
    return true;
  });

  useEffect(() => {
    localStorage.setItem('system-zero-guide', String(showGuide));
  }, [showGuide]);

  useEffect(() => {
    localStorage.setItem('system-zero-haptics', String(hapticsEnabled));
  }, [hapticsEnabled]);

  return (
    <SyncUIContext.Provider
      value={{
        isConfigOpen,
        setIsConfigOpen,
        showAuditLog,
        setShowAuditLog,
        showGuide, 
        setShowGuide,
        openDrawer,
        setOpenDrawer,
        hapticsEnabled,
        setHapticsEnabled,
      }}
    >
      {children}
    </SyncUIContext.Provider>
  );
}
