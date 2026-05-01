import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { EmptyBasket } from './EmptyBasket';

describe('EmptyBasket', () => {
  it('exposes a role=img with default aria label', () => {
    const { getByRole } = render(<EmptyBasket />);
    const svg = getByRole('img');
    expect(svg.getAttribute('aria-label')).toBe('Knusperkiste');
  });
  it('honours custom title and size', () => {
    const customTitle = 'K' + String.fromCharCode(0x00f6) + 'rbchen';
    const { getByRole } = render(<EmptyBasket title={customTitle} size={120} />);
    const svg = getByRole('img');
    expect(svg.getAttribute('aria-label')).toBe(customTitle);
    expect(svg.getAttribute('width')).toBe('120');
  });
});
