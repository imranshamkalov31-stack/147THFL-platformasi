import React from 'react';

const CHUNK_RELOAD_KEY = 'thfl147_chunk_reload_ts';

export function lazyWithRetry<T extends React.ComponentType<any>>(
  factory: () => Promise<{ default: T }>
): React.LazyExoticComponent<T> {
  return React.lazy(async () => {
    try {
      const mod = await factory();
      try {
        sessionStorage.removeItem(CHUNK_RELOAD_KEY);
      } catch {
        // ignore
      }
      return mod;
    } catch (firstErr) {
      try {
        await new Promise((r) => setTimeout(r, 250));
        return await factory();
      } catch {
        try {
          const lastReload = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY) || '0');
          if (!lastReload || Date.now() - lastReload > 15000) {
            sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()));
            window.location.reload();
          }
        } catch {
          // ignore
        }
        throw firstErr;
      }
    }
  });
}

export function PanelLoaderFallback() {
  return React.createElement(
    'div',
    {
      className:
        'rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 flex items-center justify-center gap-3 text-sm text-slate-500 dark:text-slate-400',
    },
    React.createElement('div', {
      className: 'w-5 h-5 rounded-full border-2 border-[#2563EB] border-t-transparent animate-spin',
    }),
    React.createElement('span', null, 'Modul yüklənir...')
  );
}
