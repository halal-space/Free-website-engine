'use client';

import { Moon, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';

type ThemePreference = 'light' | 'dark' | 'system';

function resolveTheme(pref: ThemePreference): 'light' | 'dark' {
  if (pref === 'dark' || pref === 'light') return pref;
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

function applyTheme(resolved: 'light' | 'dark') {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('data-theme', resolved);
  document.documentElement.classList.toggle('dark', resolved === 'dark');
}

export function ThemeToggle({ storeId, className = '' }: { storeId: string; className?: string }) {
  const [resolved, setResolved] = useState<'light' | 'dark'>('light');
  const storageKey = `rooqx:theme:${storeId}`;

  useEffect(() => {
    const sync = () => {
      const saved = (localStorage.getItem(storageKey) as ThemePreference | null) || 'system';
      const next = resolveTheme(saved);
      setResolved(next);
      applyTheme(next);
    };
    sync();

    const mql = window.matchMedia?.('(prefers-color-scheme: dark)');
    const onSystemChange = () => {
      const saved = (localStorage.getItem(storageKey) as ThemePreference | null) || 'system';
      if (saved === 'system') sync();
    };
    const onThemeEvent = (e: Event) => {
      const detail = (e as CustomEvent<{ storeId: string; theme: 'light' | 'dark' }>).detail;
      if (detail?.storeId === storeId) setResolved(detail.theme);
    };

    mql?.addEventListener?.('change', onSystemChange);
    window.addEventListener('rooqx:theme-changed', onThemeEvent);
    return () => {
      mql?.removeEventListener?.('change', onSystemChange);
      window.removeEventListener('rooqx:theme-changed', onThemeEvent);
    };
  }, [storeId, storageKey]);

  function toggle() {
    const next: 'light' | 'dark' = resolved === 'dark' ? 'light' : 'dark';
    try {
      localStorage.setItem(storageKey, next);
    } catch {
      // ignore storage errors
    }
    setResolved(next);
    applyTheme(next);
    window.dispatchEvent(new CustomEvent('rooqx:theme-changed', { detail: { storeId, theme: next } }));
  }

  return (
    <button
      type="button"
      onClick={toggle}
      className={`sf-theme-toggle ${className}`.trim()}
      aria-label={resolved === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
      title={resolved === 'dark' ? 'Light mode' : 'Dark mode'}
    >
      {resolved === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}
