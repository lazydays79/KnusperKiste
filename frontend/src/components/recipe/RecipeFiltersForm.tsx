import { useEffect, useState } from 'react';
import { Button } from '../ui/Button';
import { FieldLabel } from '../ui/FieldLabel';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import { strings } from '../../strings/de';
import { PROGRAM_VALUES, programLabel, type Program } from '../../strings/enums';
import {
  type ListState,
  type SortBy,
  type SortOrder,
  DEFAULT_STATE,
} from '../../hooks/useUrlListState';

export interface RecipeFiltersFormProps {
  readonly state: ListState;
  readonly onApply: (next: ListState) => void;
  readonly onReset: () => void;
}

interface FormDraft {
  q: string;
  program: Program | '';
  durationMin: string;
  durationMax: string;
  sortBy: SortBy;
  order: SortOrder;
}

function fromState(state: ListState): FormDraft {
  return {
    q: state.q,
    program: state.program,
    durationMin: state.durationMin === null ? '' : String(state.durationMin),
    durationMax: state.durationMax === null ? '' : String(state.durationMax),
    sortBy: state.sortBy,
    order: state.order,
  };
}

function clampDuration(raw: string): number | null {
  if (raw.trim() === '') return null;
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n)) return null;
  if (n < 5 || n > 999) return null;
  return n;
}

export function RecipeFiltersForm({ state, onApply, onReset }: RecipeFiltersFormProps) {
  const [draft, setDraft] = useState<FormDraft>(() => fromState(state));

  useEffect(() => {
    setDraft(fromState(state));
  }, [state]);

  const submit = () => {
    onApply({
      ...state,
      page: 1,
      q: draft.q.trim(),
      program: draft.program,
      durationMin: clampDuration(draft.durationMin),
      durationMax: clampDuration(draft.durationMax),
      sortBy: draft.sortBy,
      order: draft.order,
    });
  };

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="grid grid-cols-1 gap-stack md:grid-cols-3 lg:grid-cols-6"
    >
      <div className="md:col-span-2 lg:col-span-2">
        <FieldLabel htmlFor="filter-q">{strings.recipeList.filterSearchLabel}</FieldLabel>
        <Input
          id="filter-q"
          type="search"
          placeholder={strings.recipeList.filterSearchPlaceholder}
          value={draft.q}
          onChange={(e) => setDraft({ ...draft, q: e.target.value })}
        />
      </div>
      <div>
        <FieldLabel htmlFor="filter-program">{strings.recipeList.filterProgramLabel}</FieldLabel>
        <Select
          id="filter-program"
          value={draft.program}
          onChange={(e) => setDraft({ ...draft, program: e.target.value as Program | '' })}
        >
          <option value="">{strings.recipeList.filterProgramAny}</option>
          {PROGRAM_VALUES.map((v) => (
            <option key={v} value={v}>
              {programLabel(v)}
            </option>
          ))}
        </Select>
      </div>
      <div>
        <FieldLabel htmlFor="filter-min">{strings.recipeList.filterDurationMinLabel}</FieldLabel>
        <Input
          id="filter-min"
          type="number"
          inputMode="numeric"
          min={5}
          max={999}
          value={draft.durationMin}
          onChange={(e) => setDraft({ ...draft, durationMin: e.target.value })}
        />
      </div>
      <div>
        <FieldLabel htmlFor="filter-max">{strings.recipeList.filterDurationMaxLabel}</FieldLabel>
        <Input
          id="filter-max"
          type="number"
          inputMode="numeric"
          min={5}
          max={999}
          value={draft.durationMax}
          onChange={(e) => setDraft({ ...draft, durationMax: e.target.value })}
        />
      </div>
      <div>
        <FieldLabel htmlFor="filter-sort">{strings.recipeList.sortByLabel}</FieldLabel>
        <Select
          id="filter-sort"
          value={`${draft.sortBy}:${draft.order}`}
          onChange={(e) => {
            const [sortBy, order] = e.target.value.split(':') as [SortBy, SortOrder];
            setDraft({ ...draft, sortBy, order });
          }}
        >
          <option value="lastChanged:desc">
            {strings.recipeList.sortByLastChanged} · {strings.recipeList.sortDesc}
          </option>
          <option value="lastChanged:asc">
            {strings.recipeList.sortByLastChanged} · {strings.recipeList.sortAsc}
          </option>
          <option value="name:asc">
            {strings.recipeList.sortByName} · {strings.recipeList.sortAsc}
          </option>
          <option value="name:desc">
            {strings.recipeList.sortByName} · {strings.recipeList.sortDesc}
          </option>
        </Select>
      </div>
      <div className="md:col-span-3 lg:col-span-6 flex flex-wrap items-center justify-end gap-3">
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            setDraft(fromState({ ...DEFAULT_STATE }));
            onReset();
          }}
        >
          {strings.recipeList.filterReset}
        </Button>
        <Button type="submit">{strings.recipeList.filterApply}</Button>
      </div>
    </form>
  );
}
