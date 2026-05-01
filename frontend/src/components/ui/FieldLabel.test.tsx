import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { FieldError, FieldHint, FieldLabel } from './FieldLabel';

describe('FieldLabel/Hint/Error', () => {
  it('renders a label', () => {
    const { getByText } = render(<FieldLabel htmlFor="x">Name</FieldLabel>);
    expect(getByText('Name')).toBeInTheDocument();
  });
  it('renders a hint', () => {
    const { getByText } = render(<FieldHint>hint</FieldHint>);
    expect(getByText('hint')).toBeInTheDocument();
  });
  it('renders an error with role=alert', () => {
    const { getByRole } = render(<FieldError id="e">err</FieldError>);
    const el = getByRole('alert');
    expect(el.id).toBe('e');
    expect(el.textContent).toBe('err');
  });
});
