import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { ProgramBadge } from './ProgramBadge';
import { FachBadge } from './FachBadge';
import { PROGRAM_VALUES, FACH_VALUES } from '../../strings/enums';

describe('ProgramBadge', () => {
  it('renders English enum value as label and applies program tokens', () => {
    PROGRAM_VALUES.forEach((p) => {
      const { getByText, unmount } = render(<ProgramBadge program={p} />);
      const el = getByText(p);
      expect(el.className).toContain(`bg-program-${p.toLowerCase()}-bg`);
      expect(el.className).toContain(`text-program-${p.toLowerCase()}-fg`);
      expect(el.getAttribute('data-program')).toBe(p);
      unmount();
    });
  });
});

describe('FachBadge', () => {
  it('renders the German label for each fach value', () => {
    const labels = { OBEN: 'Oben', UNTEN: 'Unten', EGAL: 'Beliebig' } as const;
    FACH_VALUES.forEach((v) => {
      const { getByText, unmount } = render(<FachBadge fach={v} />);
      expect(getByText(labels[v])).toBeInTheDocument();
      unmount();
    });
  });
});
