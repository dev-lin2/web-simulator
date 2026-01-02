import React from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import Home from './ui/pages/Home';
import Runner from './ui/pages/Runner';

const router = createBrowserRouter([
  { path: '/', element: <Home /> },
  { path: '/run/:presetId', element: <Runner /> },
]);

const root = createRoot(document.getElementById('root')!);
root.render(
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>
);

