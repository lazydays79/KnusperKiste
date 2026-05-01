import { Toaster as SonnerToaster, toast as sonnerToast } from 'sonner';
import { useMediaQuery } from '../../hooks/useMediaQuery';

// web-frontend.md §Komponenten-Spezifika > Toasts:
// Sonner wrapper. On < sm position is top-centre; >= sm bottom-right.

export function ToastHost() {
  const isSmallScreen = useMediaQuery('(max-width: 639px)');
  return (
    <SonnerToaster
      position={isSmallScreen ? 'top-center' : 'bottom-right'}
      duration={5000}
      closeButton
      richColors={false}
      theme="system"
      visibleToasts={4}
      offset={isSmallScreen ? 'calc(env(safe-area-inset-top) + 1rem)' : 16}
    />
  );
}

export const toast = {
  success: (msg: string) => sonnerToast.success(msg),
  error: (msg: string) => sonnerToast.error(msg),
  info: (msg: string) => sonnerToast(msg),
};
