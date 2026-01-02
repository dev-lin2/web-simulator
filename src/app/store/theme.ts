import { create } from 'zustand';

type Theme = 'dark' | 'light';

interface ThemeState {
  theme: Theme;
  setTheme: (t: Theme) => void;
  toggle: () => void;
}

export const useTheme = create<ThemeState>((set, get) => ({
  theme: (localStorage.getItem('theme') as Theme) || 'dark',
  setTheme: (t) => { localStorage.setItem('theme', t); set({ theme: t }); },
  toggle: () => { const next = get().theme === 'dark' ? 'light' : 'dark'; localStorage.setItem('theme', next); set({ theme: next }); },
}));

