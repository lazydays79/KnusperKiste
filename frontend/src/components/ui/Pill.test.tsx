import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { Pill } from './Pill';

describe('Pill', () => {
  it('uses neutral classes by default', () => {
    const { getByText } = render(<Pill>Foo</Pill>);
    expect(getByText('Foo').className).toContain('bg-surface-sunken');
  });
  it('applies program bg/fg classes', () => {
    const { getByText } = render(
      <Pill tone="program" bgClassName="bg-program-airfry-bg" fgClassName="text-program-airfry-fg">
        AIRFRY
      </Pill>,
    );
    const el = getByText('AIRFRY');
    expect(el.className).toContain('bg-program-airfry-bg');
    expect(el.className).toContain('text-program-airfry-fg');
  });
});
