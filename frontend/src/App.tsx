import { Outlet } from 'react-router-dom';
import { AppHeader } from './components/AppHeader';
import { DatabaseUnavailableBanner } from './components/DatabaseUnavailableBanner';
import { ToastHost } from './components/ui/toast';

// web-frontend.md §Visual Theme: warm app background everywhere, including
// outside the centred container. The body element already gets the theme
// background so the safe areas inherit it; this layout adds the chrome.

export function App() {
  return (
    <div className="min-h-screen bg-surface-base text-text-primary">
      <AppHeader />
      <DatabaseUnavailableBanner />
      <Outlet />
      <ToastHost />
    </div>
  );
}
