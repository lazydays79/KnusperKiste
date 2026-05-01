import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PROGRAM_VALUES, type Program } from '../strings/enums';

// web-frontend.md §URL-State der Liste.
// All list-state lives in URL search params. Defaults are NOT written to the
// URL; invalid values are coerced back to defaults via replace navigation.

export type SortBy = 'name' | 'lastChanged';
export type SortOrder = 'asc' | 'desc';
export const PAGE_SIZES = [10, 20, 50, 100] as const;
export type PageSize = (typeof PAGE_SIZES)[number];

export interface ListState {
  readonly page: number;
  readonly pageSize: PageSize;
  readonly sortBy: SortBy;
  readonly order: SortOrder;
  readonly q: string;
  readonly program: Program | '';
  readonly durationMin: number | null;
  readonly durationMax: number | null;
}

export const DEFAULT_STATE: ListState = Object.freeze({
  page: 1,
  pageSize: 20,
  sortBy: 'lastChanged',
  order: 'desc',
  q: '',
  program: '',
  durationMin: null,
  durationMax: null,
});

const SORT_BYS: ReadonlyArray<SortBy> = ['name', 'lastChanged'];
const ORDERS: ReadonlyArray<SortOrder> = ['asc', 'desc'];

function parsePositiveInt(value: string | null): number | null {
  if (value === null) return null;
  const n = Number.parseInt(value, 10);
  if (!Number.isFinite(n) || n < 1) return null;
  return n;
}

function parseDurationBound(value: string | null): number | null {
  if (value === null) return null;
  const n = Number.parseInt(value, 10);
  if (!Number.isFinite(n) || n < 5 || n > 999) return null;
  return n;
}

export function parseSearchParams(params: URLSearchParams): {
  state: ListState;
  hadInvalid: boolean;
} {
  let hadInvalid = false;

  const pageRaw = params.get('page');
  const page = parsePositiveInt(pageRaw) ?? DEFAULT_STATE.page;
  if (pageRaw !== null && parsePositiveInt(pageRaw) === null) hadInvalid = true;

  const pageSizeRaw = params.get('pageSize');
  let pageSize: PageSize = DEFAULT_STATE.pageSize;
  if (pageSizeRaw !== null) {
    const n = Number.parseInt(pageSizeRaw, 10);
    if ((PAGE_SIZES as readonly number[]).includes(n)) {
      pageSize = n as PageSize;
    } else {
      hadInvalid = true;
    }
  }

  const sortByRaw = params.get('sortBy');
  let sortBy: SortBy = DEFAULT_STATE.sortBy;
  if (sortByRaw !== null) {
    if ((SORT_BYS as readonly string[]).includes(sortByRaw)) {
      sortBy = sortByRaw as SortBy;
    } else {
      hadInvalid = true;
    }
  }

  const orderRaw = params.get('order');
  let order: SortOrder = DEFAULT_STATE.order;
  if (orderRaw !== null) {
    if ((ORDERS as readonly string[]).includes(orderRaw)) {
      order = orderRaw as SortOrder;
    } else {
      hadInvalid = true;
    }
  }

  const q = params.get('q') ?? '';

  const programRaw = params.get('program');
  let program: Program | '' = '';
  if (programRaw !== null) {
    if ((PROGRAM_VALUES as readonly string[]).includes(programRaw)) {
      program = programRaw as Program;
    } else {
      hadInvalid = true;
    }
  }

  const minRaw = params.get('durationMin');
  const durationMin = parseDurationBound(minRaw);
  if (minRaw !== null && durationMin === null) hadInvalid = true;

  const maxRaw = params.get('durationMax');
  const durationMax = parseDurationBound(maxRaw);
  if (maxRaw !== null && durationMax === null) hadInvalid = true;

  return {
    state: { page, pageSize, sortBy, order, q, program, durationMin, durationMax },
    hadInvalid,
  };
}

export function stateToSearchParams(state: ListState): URLSearchParams {
  const params = new URLSearchParams();
  if (state.page !== DEFAULT_STATE.page) params.set('page', String(state.page));
  if (state.pageSize !== DEFAULT_STATE.pageSize) params.set('pageSize', String(state.pageSize));
  if (state.sortBy !== DEFAULT_STATE.sortBy) params.set('sortBy', state.sortBy);
  if (state.order !== DEFAULT_STATE.order) params.set('order', state.order);
  if (state.q !== '') params.set('q', state.q);
  if (state.program !== '') params.set('program', state.program);
  if (state.durationMin !== null) params.set('durationMin', String(state.durationMin));
  if (state.durationMax !== null) params.set('durationMax', String(state.durationMax));
  return params;
}

export interface UseUrlListStateResult {
  readonly state: ListState;
  readonly setState: (updater: (prev: ListState) => ListState) => void;
  readonly resetFilters: () => void;
}

export function useUrlListState(): UseUrlListStateResult {
  const [searchParams, setSearchParams] = useSearchParams();

  const { state, hadInvalid } = useMemo(() => parseSearchParams(searchParams), [searchParams]);

  // If the URL contained invalid values, rewrite without them.
  useMemoEffect(hadInvalid, () => {
    if (!hadInvalid) return;
    setSearchParams(stateToSearchParams(state), { replace: true });
  });

  const setState = useCallback(
    (updater: (prev: ListState) => ListState) => {
      const next = updater(state);
      setSearchParams(stateToSearchParams(next), { replace: false });
    },
    [state, setSearchParams],
  );

  const resetFilters = useCallback(() => {
    setSearchParams(stateToSearchParams({ ...DEFAULT_STATE }), { replace: false });
  }, [setSearchParams]);

  return { state, setState, resetFilters };
}

// Tiny wrapper around useEffect that guards on a boolean to keep the deps
// linter happy in this file. Imported here to avoid a separate file.
import { useEffect as _useEffect } from 'react';
function useMemoEffect(condition: boolean, fn: () => void) {
  const fnRef = useFnRef(fn);
  _useEffect(() => {
    if (condition) fnRef.current();
  }, [condition, fnRef]);
}

import { useRef as _useRef } from 'react';
function useFnRef(fn: () => void) {
  const ref = _useRef(fn);
  ref.current = fn;
  return ref;
}
