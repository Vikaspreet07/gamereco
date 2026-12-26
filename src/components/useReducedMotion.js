import { useSyncExternalStore } from 'react';

const query = window.matchMedia('(prefers-reduced-motion: reduce)');
function subscribe(callback) {
  query.addEventListener('change', callback);
  return () => query.removeEventListener('change', callback);
}
export default function useReducedMotion() {
  return useSyncExternalStore(subscribe, () => query.matches);
}
