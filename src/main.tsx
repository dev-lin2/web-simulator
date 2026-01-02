import React from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import Home from './ui/pages/Home';
import Runner from './ui/pages/Runner';
import './styles/theme.css';
import { useTheme } from './app/store/theme';

const router = createBrowserRouter([
  { path: '/', element: <Home /> },
  { path: '/run/:presetId', element: <Runner /> },
]);

const root = createRoot(document.getElementById('root')!);

function ThemedApp() {
  const theme = useTheme(s => s.theme);
  return (
    <div className={theme === 'light' ? 'theme-light' : ''} style={{ minHeight: '100%' }}>
      <RouterProvider router={router} />
    </div>
  );
}

root.render(
  <React.StrictMode>
    <ThemedApp />
  </React.StrictMode>
);
