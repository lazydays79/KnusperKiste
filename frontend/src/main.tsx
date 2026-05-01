// untested(bootstrap-entry): vitest excludes this entry from coverage as
// documented in web-frontend.md §Coverage-Scope.
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import './styles/index.css';
import { router } from './routes/router';
import { QueryProvider } from './providers/QueryProvider';

const container = document.getElementById('root');
if (!container) {
  throw new Error('Root element #root missing in index.html');
}

createRoot(container).render(
  <StrictMode>
    <QueryProvider>
      <RouterProvider router={router} />
    </QueryProvider>
  </StrictMode>,
);
