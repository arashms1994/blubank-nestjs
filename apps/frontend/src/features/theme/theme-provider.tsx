'use client';

import { createContext, type ReactNode,useContext, useEffect, useMemo, useRef, useState } from 'react';

export type Theme = 'light' | 'dark' | 'system';
type ResolvedTheme = 'light' | 'dark';

interface ThemeContextValue {
  theme: Theme;
  resolvedTheme: ResolvedTheme;
  setTheme: (theme: Theme) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function readSystemTheme(): ResolvedTheme {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function applyTheme(theme: Theme, resolvedTheme: ResolvedTheme) {
  const nextTheme = theme === 'system' ? resolvedTheme : theme;
  document.documentElement.classList.toggle('dark', nextTheme === 'dark');
  document.documentElement.style.colorScheme = nextTheme;
}

export function ThemeProvider({
  children,
  storageKey = 'theme',
}: {
  children: ReactNode;
  storageKey?: string;
}) {
  const [theme, setThemeState] = useState<Theme>('system');
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>('light');
  const themeRef = useRef<Theme>('system');

  useEffect(() => {
    const storedTheme = window.localStorage.getItem(storageKey);
    const initialTheme: Theme =
      storedTheme === 'light' || storedTheme === 'dark' || storedTheme === 'system'
        ? storedTheme
        : 'system';
    const systemTheme = readSystemTheme();
    setThemeState(initialTheme);
    themeRef.current = initialTheme;
    setResolvedTheme(systemTheme);
    applyTheme(initialTheme, systemTheme);

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const onSystemThemeChange = () => {
      const nextResolvedTheme = readSystemTheme();
      setResolvedTheme(nextResolvedTheme);
      if (themeRef.current === 'system') {
        applyTheme('system', nextResolvedTheme);
      }
    };
    mediaQuery.addEventListener('change', onSystemThemeChange);
    return () => mediaQuery.removeEventListener('change', onSystemThemeChange);
  }, [storageKey]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      resolvedTheme,
      setTheme: (nextTheme) => {
        themeRef.current = nextTheme;
        setThemeState(nextTheme);
        window.localStorage.setItem(storageKey, nextTheme);
        applyTheme(nextTheme, resolvedTheme);
      },
    }),
    [resolvedTheme, storageKey, theme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used inside ThemeProvider');
  }
  return context;
}
