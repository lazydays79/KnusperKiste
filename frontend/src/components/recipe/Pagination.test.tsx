import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Pagination } from './Pagination';

describe('Pagination', () => {
  it('disables prev on first page and next on last page', () => {
    const { getByRole } = render(
      <Pagination
        page={1}
        pageSize={20}
        total={1}
        onChangePage={() => {}}
        onChangePageSize={() => {}}
        compact
      />,
    );
    const prev = getByRole('button', { name: /Zur\u00fcck/ });
    const next = getByRole('button', { name: /Vor/ });
    expect(prev.hasAttribute('disabled')).toBe(true);
    expect(next.hasAttribute('disabled')).toBe(true);
  });

  it('emits onChangePage when paging backward', async () => {
    const user = userEvent.setup();
    let target = -1;
    const { getByRole } = render(
      <Pagination
        page={3}
        pageSize={20}
        total={200}
        onChangePage={(n) => (target = n)}
        onChangePageSize={() => {}}
        compact={false}
      />,
    );
    await user.click(getByRole('button', { name: /Zur\u00fcck/ }));
    expect(target).toBe(2);
  });

  it('emits onChangePage when paging forward', async () => {
    const user = userEvent.setup();
    let target = -1;
    const { getByRole } = render(
      <Pagination
        page={2}
        pageSize={20}
        total={100}
        onChangePage={(n) => (target = n)}
        onChangePageSize={() => {}}
        compact
      />,
    );
    await user.click(getByRole('button', { name: /Vor/ }));
    expect(target).toBe(3);
  });

  it('hides page-size selector in compact mode', () => {
    const { queryByLabelText } = render(
      <Pagination
        page={1}
        pageSize={20}
        total={100}
        onChangePage={() => {}}
        onChangePageSize={() => {}}
        compact
      />,
    );
    expect(queryByLabelText(/Pro Seite/)).toBeNull();
  });

  it('shows page-size selector when not compact', async () => {
    const user = userEvent.setup();
    let chosen = 0;
    const { getByLabelText } = render(
      <Pagination
        page={1}
        pageSize={20}
        total={500}
        onChangePage={() => {}}
        onChangePageSize={(n) => (chosen = n)}
        compact={false}
      />,
    );
    await user.selectOptions(getByLabelText(/Pro Seite/), '50');
    expect(chosen).toBe(50);
  });
});
