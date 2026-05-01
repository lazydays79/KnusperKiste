import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import {
  DEFAULT_STATE,
  parseSearchParams,
  stateToSearchParams,
  useUrlListState,
} from './useUrlListState';
import type { ReactNode } from 'react';

describe('parseSearchParams', () => {
  it('returns defaults on empty input', () => {
    expect(parseSearchParams(new URLSearchParams()).state).toEqual(DEFAULT_STATE);
  });

  it('parses every supported parameter', () => {
    const p = new URLSearchParams({
      page: '3',
      pageSize: '50',
      sortBy: 'name',
      order: 'asc',
      q: 'pomm',
      program: 'AIRFRY',
      durationMin: '5',
      durationMax: '999',
    });
    const { state, hadInvalid } = parseSearchParams(p);
    expect(hadInvalid).toBe(false);
    expect(state).toMatchObject({
      page: 3,
      pageSize: 50,
      sortBy: 'name',
      order: 'asc',
      q: 'pomm',
      program: 'AIRFRY',
      durationMin: 5,
      durationMax: 999,
    });
  });

  it('flags invalid values and falls back to defaults', () => {
    const p = new URLSearchParams({
      page: '-1',
      pageSize: '7',
      sortBy: 'foo',
      order: 'middle',
      program: 'NOPE',
      durationMin: '4',
      durationMax: '9999',
    });
    const { state, hadInvalid } = parseSearchParams(p);
    expect(hadInvalid).toBe(true);
    expect(state.page).toBe(1);
    expect(state.pageSize).toBe(20);
    expect(state.sortBy).toBe('lastChanged');
    expect(state.order).toBe('desc');
    expect(state.program).toBe('');
    expect(state.durationMin).toBeNull();
    expect(state.durationMax).toBeNull();
  });

  it('treats empty strings as invalid', () => {
    expect(parseSearchParams(new URLSearchParams('page=')).hadInvalid).toBe(true);
  });
});

describe('stateToSearchParams', () => {
  it('omits default values from the URL', () => {
    expect(stateToSearchParams(DEFAULT_STATE).toString()).toBe('');
  });

  it('serialises non-default values', () => {
    const params = stateToSearchParams({
      ...DEFAULT_STATE,
      page: 2,
      pageSize: 50,
      sortBy: 'name',
      order: 'asc',
      q: 'po',
      program: 'BAKE',
      durationMin: 10,
      durationMax: 100,
    });
    expect(params.get('page')).toBe('2');
    expect(params.get('pageSize')).toBe('50');
    expect(params.get('sortBy')).toBe('name');
    expect(params.get('order')).toBe('asc');
    expect(params.get('q')).toBe('po');
    expect(params.get('program')).toBe('BAKE');
    expect(params.get('durationMin')).toBe('10');
    expect(params.get('durationMax')).toBe('100');
  });
});

const wrap = (initial: string) => ({
  wrapper: ({ children }: { readonly children: ReactNode }) => (
    <MemoryRouter initialEntries={[initial]}>{children}</MemoryRouter>
  ),
});

describe('useUrlListState', () => {
  it('parses initial URL state', () => {
    const { result } = renderHook(() => useUrlListState(), wrap('/?page=2&program=BAKE'));
    expect(result.current.state.page).toBe(2);
    expect(result.current.state.program).toBe('BAKE');
  });

  it('setState writes only non-default params', () => {
    const useBoth = () => {
      const list = useUrlListState();
      const loc = useLocation();
      return { list, loc };
    };
    const { result } = renderHook(useBoth, wrap('/'));
    act(() => result.current.list.setState((prev) => ({ ...prev, page: 3 })));
    expect(result.current.loc.search).toBe('?page=3');
  });

  it('resetFilters clears the search params', () => {
    const useBoth = () => {
      const list = useUrlListState();
      const loc = useLocation();
      return { list, loc };
    };
    const { result } = renderHook(useBoth, wrap('/?page=4&program=BAKE'));
    act(() => result.current.list.resetFilters());
    expect(result.current.loc.search).toBe('');
  });

  it('replaces invalid URL state with cleaned params', () => {
    const useBoth = () => {
      const list = useUrlListState();
      const loc = useLocation();
      return { list, loc };
    };
    const { result } = renderHook(useBoth, wrap('/?page=-9&program=NOPE'));
    expect(result.current.list.state.page).toBe(1);
    // Effect runs after render; expectations look at final search.
    expect(result.current.loc.search).toBe('');
  });
});
