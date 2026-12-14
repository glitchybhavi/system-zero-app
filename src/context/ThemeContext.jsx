import { createContext, useState, useEffect, useLayoutEffect, useContext, useRef } from 'react';

const ThemeContext = createContext();

export const ThemeProvider = ({ children }) => {
  const [theme, setTheme] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('system-zero-theme') || 'dark';
    }
    return 'dark';
  });
  const isFirstMountRef = useRef(true);

  useLayoutEffect(() => {
    const root = window.document.documentElement;
    const isInitial = isFirstMountRef.current;
    isFirstMountRef.current = false;

    let raf1 = null;
    let raf2 = null;

    if (!isInitial) {
      root.classList.add('theme-switching');
    }

    if (theme === 'dark') {
      root.classList.add('dark');
      root.classList.remove('light');
    } else {
      root.classList.add('light');
      root.classList.remove('dark');
    }
    root.setAttribute('data-theme', theme);
    root.style.colorScheme = theme;

    try {
      localStorage.setItem('system-zero-theme', theme);
    } catch {
      // ignore storage quota errors
    }

    if (!isInitial) {
      // Flush subtree styles before removing theme-switching so all elements paint together in one frame
      void root.offsetHeight;
      if (typeof window.requestAnimationFrame === 'function') {
        raf1 = window.requestAnimationFrame(() => {
          raf2 = window.requestAnimationFrame(() => {
            root.classList.remove('theme-switching');
          });
        });
      } else {
        root.classList.remove('theme-switching');
      }
    }

    return () => {
      if (raf1 !== null && typeof window.cancelAnimationFrame === 'function') {
        window.cancelAnimationFrame(raf1);
      }
      if (raf2 !== null && typeof window.cancelAnimationFrame === 'function') {
        window.cancelAnimationFrame(raf2);
      }
      root.classList.remove('theme-switching');
    };
  }, [theme]);

  useEffect(() => {
    const handleStorage = (event) => {
      if (event.key === 'system-zero-theme' && (event.newValue === 'dark' || event.newValue === 'light')) {
        setTheme(event.newValue);
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useTheme = () => useContext(ThemeContext);
