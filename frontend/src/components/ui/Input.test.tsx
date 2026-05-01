import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { Input } from './Input';
import { Select } from './Select';
import { Textarea } from './Textarea';

describe('Input', () => {
  it('marks invalid via aria-invalid', () => {
    const { getByRole } = render(<Input invalid placeholder="x" />);
    expect(getByRole('textbox').getAttribute('aria-invalid')).toBe('true');
  });

  it('renders with default border when valid', () => {
    const { getByRole } = render(<Input placeholder="x" />);
    expect(getByRole('textbox').getAttribute('aria-invalid')).toBeNull();
  });

  it('hits 44px min height', () => {
    const { getByRole } = render(<Input placeholder="x" />);
    expect(getByRole('textbox').className).toContain('min-h-11');
  });
});

describe('Select', () => {
  it('renders options', () => {
    const { getByRole } = render(
      <Select>
        <option value="a">A</option>
      </Select>,
    );
    expect(getByRole('combobox')).toBeInTheDocument();
  });

  it('marks invalid', () => {
    const { getByRole } = render(
      <Select invalid>
        <option value="a">A</option>
      </Select>,
    );
    expect(getByRole('combobox').getAttribute('aria-invalid')).toBe('true');
  });
});

describe('Textarea', () => {
  it('respects rows prop', () => {
    const { getByRole } = render(<Textarea rows={6} />);
    expect((getByRole('textbox') as HTMLTextAreaElement).rows).toBe(6);
  });
  it('marks invalid', () => {
    const { getByRole } = render(<Textarea invalid />);
    expect(getByRole('textbox').getAttribute('aria-invalid')).toBe('true');
  });
});
