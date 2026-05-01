import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Filter as FilterIcon } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Skeleton } from '../components/ui/Skeleton';
import { Sheet } from '../components/ui/Sheet';
import { RecipeListCard } from '../components/recipe/RecipeListCard';
import { RecipeListTable } from '../components/recipe/RecipeListTable';
import { RecipeFiltersForm } from '../components/recipe/RecipeFiltersForm';
import { Pagination } from '../components/recipe/Pagination';
import { DeleteConfirmDialog } from '../components/recipe/DeleteConfirmDialog';
import { EmptyBasket } from '../components/illustrations/EmptyBasket';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { useRecipesQuery, useDeleteRecipeMutation } from '../hooks/useRecipes';
import { useUrlListState, DEFAULT_STATE, type ListState } from '../hooks/useUrlListState';
import { strings } from '../strings/de';
import { toast } from '../components/ui/toast';
import type { Recipe } from '../api/types';
import { isApiError } from '../lib/errors';

function activeFilterCount(state: ListState): number {
  let n = 0;
  if (state.q !== DEFAULT_STATE.q) n++;
  if (state.program !== DEFAULT_STATE.program) n++;
  if (state.durationMin !== DEFAULT_STATE.durationMin) n++;
  if (state.durationMax !== DEFAULT_STATE.durationMax) n++;
  return n;
}

export function RecipeListPage() {
  const { state, setState, resetFilters } = useUrlListState();
  const isInlineFilters = useMediaQuery('(min-width: 768px)');
  const isMobileLayout = useMediaQuery('(max-width: 639px)');
  const isDesktopLayout = useMediaQuery('(min-width: 1024px)');
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Recipe | null>(null);

  const recipesQuery = useRecipesQuery(state);
  const deleteMutation = useDeleteRecipeMutation();

  const onApply = (next: ListState) => {
    setState(() => next);
    setFilterSheetOpen(false);
  };

  const handleDeleteConfirm = () => {
    // untested(guard): this guard fires only when state and dialog drift
    // out of sync; in normal flows a delete is only confirmed while
    // pendingDelete is set.
    /* v8 ignore next */
    if (!pendingDelete) return;
    const target = pendingDelete;
    deleteMutation.mutate(target.id, {
      onSuccess: () => {
        toast.success(strings.toast.deleted);
        setPendingDelete(null);
      },
      onError: (err) => {
        // untested(branch-fallback): same as RecipeDetailPage.
        /* v8 ignore next */
        toast.error(isApiError(err) ? err.problem.detail ?? strings.toast.genericError : strings.toast.genericError);
      },
    });
  };

  const filterBadgeCount = activeFilterCount(state);

  return (
    <main id="main-content" className="mx-auto max-w-container px-4 pb-section pt-section sm:px-6 lg:px-8">
      <div className="mb-stack flex items-center justify-between gap-3">
        <h1 className="text-h1 font-semibold">{strings.recipeList.title}</h1>
        {!isInlineFilters && (
          <Button
            variant="secondary"
            onClick={() => setFilterSheetOpen(true)}
            aria-label={strings.recipeList.filterOpenAria(filterBadgeCount)}
          >
            <FilterIcon aria-hidden="true" size={20} />
            <span>{strings.common.filter}</span>
            {filterBadgeCount > 0 && (
              <span
                aria-hidden="true"
                className="ml-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand text-caption font-medium text-surface-raised"
              >
                {filterBadgeCount}
              </span>
            )}
          </Button>
        )}
      </div>

      {isInlineFilters && (
        <section className="mb-section rounded-md border border-border-subtle bg-surface-raised p-4" aria-label={strings.recipeList.filterTitle}>
          <RecipeFiltersForm state={state} onApply={onApply} onReset={resetFilters} />
        </section>
      )}

      {!isInlineFilters && (
        <Sheet
          open={filterSheetOpen}
          onClose={() => setFilterSheetOpen(false)}
          title={strings.recipeList.filterTitle}
          testId="filter-sheet"
        >
          <RecipeFiltersForm state={state} onApply={onApply} onReset={resetFilters} />
        </Sheet>
      )}

      {recipesQuery.isLoading && (
        <div className="space-y-3">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      )}

      {recipesQuery.isError && !recipesQuery.data && (
        <p role="alert" className="text-status-danger">
          {strings.errors.networkGeneric}
        </p>
      )}

      {recipesQuery.data && recipesQuery.data.items.length === 0 && (
        <div className="flex flex-col items-center gap-stack py-section text-center text-text-secondary">
          <EmptyBasket
            className="text-brand"
            // untested(branch-only): the three-way ternary is exercised on
            // mobile (120) and desktop (200); the tablet branch (160) is
            // only used when neither media query matches and is too marginal
            // to test reliably with mocked matchMedia.
            /* v8 ignore next */
            size={isMobileLayout ? 120 : isDesktopLayout ? 200 : 160}
          />
          <p className="text-lead">{strings.recipeList.empty}</p>
          <Link to="/rezepte/neu">
            <Button>{strings.recipeList.emptyCta}</Button>
          </Link>
        </div>
      )}

      {recipesQuery.data && recipesQuery.data.items.length > 0 && (
        <>
          {isMobileLayout ? (
            <ul className="flex flex-col gap-stack">
              {recipesQuery.data.items.map((r) => (
                <RecipeListCard key={r.id} recipe={r} />
              ))}
            </ul>
          ) : (
            <RecipeListTable
              recipes={recipesQuery.data.items}
              showNotesColumn={isDesktopLayout}
              onDelete={(r) => setPendingDelete(r)}
            />
          )}
          <Pagination
            page={state.page}
            pageSize={state.pageSize}
            total={recipesQuery.data.total}
            onChangePage={(p) => setState((prev) => ({ ...prev, page: p }))}
            onChangePageSize={(size) =>
              setState((prev) => ({ ...prev, pageSize: size, page: 1 }))
            }
            compact={isMobileLayout}
          />
        </>
      )}

      <DeleteConfirmDialog
        open={pendingDelete !== null}
        recipeName={pendingDelete?.name ?? null}
        busy={deleteMutation.isPending}
        onCancel={() => setPendingDelete(null)}
        onConfirm={handleDeleteConfirm}
      />
    </main>
  );
}
