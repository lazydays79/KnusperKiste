import { Link } from 'react-router-dom';
import { Monitor, Moon, Plus, Sun } from 'lucide-react';
import { useTheme, type Theme } from '../hooks/useTheme';
import { strings } from '../strings/de';
import { IconButton } from './ui/IconButton';
import { Button } from './ui/Button';

const THEME_LABEL: Readonly<Record<Theme, string>> = {
  light: strings.theme.light,
  dark: strings.theme.dark,
  system: strings.theme.system,
};
const THEME_NEXT: Readonly<Record<Theme, Theme>> = {
  light: 'dark',
  dark: 'system',
  system: 'light',
};

function ThemeIcon({ theme }: { readonly theme: Theme }) {
  const props = { 'aria-hidden': true, size: 20 } as const;
  if (theme === 'light') return <Sun {...props} />;
  if (theme === 'dark') return <Moon {...props} />;
  return <Monitor {...props} />;
}

export function AppHeader() {
  const { theme, cycleTheme } = useTheme();
  const ariaLabel = strings.theme.cycleAriaCurrent(THEME_LABEL[theme], THEME_LABEL[THEME_NEXT[theme]]);

  return (
    <header
      role="banner"
      className="sticky top-0 z-30 border-b border-border-subtle bg-surface-base/95 backdrop-blur"
      style={{ paddingTop: 'env(safe-area-inset-top)' }}
    >
      <div className="mx-auto flex h-14 max-w-container items-center justify-between gap-3 px-4 sm:h-16 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2 focus:outline-none">
          <span aria-hidden="true" className="inline-block h-5 w-5 rounded-md bg-brand sm:h-6 sm:w-6" />
          <span className="text-h2 font-semibold text-text-primary">{strings.app.name}</span>
        </Link>

        <div className="flex items-center gap-2">
          <Link to="/rezepte/neu" className="hidden sm:inline-flex">
            <Button variant="primary" size="md">
              <Plus aria-hidden="true" size={20} />
              <span>{strings.app.headerCreateAction}</span>
            </Button>
          </Link>
          <Link to="/rezepte/neu" className="sm:hidden">
            <IconButton aria-label={strings.app.headerCreateAction} variant="primary">
              <Plus aria-hidden="true" size={20} />
            </IconButton>
          </Link>
          <IconButton aria-label={ariaLabel} onClick={cycleTheme} data-current-theme={theme}>
            <ThemeIcon theme={theme} />
          </IconButton>
        </div>
      </div>
    </header>
  );
}
