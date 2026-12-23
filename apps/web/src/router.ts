import { useSyncExternalStore } from 'react';

export type Route =
  | { name: 'live-runs' }
  | { name: 'run'; id: number }
  | { name: 'not-found' };

export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#/, '') || '/';
  if (path === '/' || path === '/runs') return { name: 'live-runs' };
  const match = /^\/runs\/(\d+)$/.exec(path);
  if (match) return { name: 'run', id: Number(match[1]) };
  return { name: 'not-found' };
}

function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

const getHash = () => window.location.hash;

export function useRoute(): Route {
  return parseRoute(useSyncExternalStore(subscribe, getHash));
}
