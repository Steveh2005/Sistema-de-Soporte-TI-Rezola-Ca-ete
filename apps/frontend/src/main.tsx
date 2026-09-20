import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import { AppProviders } from './app/providers/app-providers';
import { router } from './app/router/router';
import './app/theme/fonts.css';

const root = document.getElementById('root');
if (!root) throw new Error('No se encontró el elemento raíz de React.');

createRoot(root).render(
  <StrictMode>
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>
  </StrictMode>,
);
