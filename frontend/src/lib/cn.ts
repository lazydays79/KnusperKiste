import clsx, { type ClassValue } from 'clsx';

// Thin re-export so component code does not import clsx directly.
export function cn(...inputs: ClassValue[]): string {
  return clsx(inputs);
}
