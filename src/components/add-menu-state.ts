import { useSyncExternalStore } from 'react';

// Whether the "+" menu is open. The tab bar layout draws the menu and each tab screen dims itself behind it.
let open = false;
const listeners = new Set<() => void>();

export function setAddMenuOpen(value: boolean) {
  if (value === open) return;
  open = value;
  listeners.forEach(listener => listener());
}

export function useAddMenuOpen() {
  return useSyncExternalStore(listener => { listeners.add(listener); return () => { listeners.delete(listener); }; }, () => open, () => open);
}
