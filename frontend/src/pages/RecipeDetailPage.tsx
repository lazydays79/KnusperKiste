import { Link, useNavigate, useParams } from 'react-router-dom';
import { useState } from 'react';
import { Pencil, Trash2, ArrowLeft } from 'lucide-react';
import { useDeleteRecipeMutation, useRecipeQuery } from '../hooks/useRecipes';
import { Skeleton } from '../components/ui/Skeleton';
import { Button } from '../components/ui/Button';
import { ProgramBadge } from '../components/recipe/ProgramBadge';
import { FachBadge } from '../components/recipe/FachBadge';
import { DeleteConfirmDialog } from '../components/recipe/DeleteConfirmDialog';
import { strings } from '../strings/de';
import { formatDuration, formatLastChanged, formatTemperature } from '../lib/formatters';
import { toast } from '../components/ui/toast';
import { isApiError } from '../lib/errors';
import { NotFoundPage } from './NotFoundPage';

export function RecipeDetailPage() {
  const params = useParams<{ id: string }>();
  // untested(branch-fallback): React Router always provides params.id for
  // this route, the `??` only guards a TypeScript narrowing.
  /* v8 ignore next */
  const idStr = params.id ?? '';
  const navigate = useNavigate();
  const [deleteOpen, setDeleteOpen] = useState(false);

  const isValidId = /^\d+$/.test(idStr);
  const id = isValidId ? Number.parseInt(idStr, 10) : 0;

  // Hooks must run unconditionally; the query is gated via `enabled`
  // inside useRecipeQuery (id <= 0 disables it).
  const recipeQuery = useRecipeQuery(id);
  const deleteMutation = useDeleteRecipeMutation();

  if (!isValidId) {
    return <NotFoundPage />;
  }

  if (recipeQuery.isLoading) {
    return (
      <main className="mx-auto max-w-container px-4 pb-section pt-section sm:px-6 lg:px-8">
        <Skeleton className="mb-stack h-8 w-1/3" />
        <Skeleton className="h-32 w-full" />
      </main>
    );
  }
  if (recipeQuery.isError && isApiError(recipeQuery.error) && recipeQuery.error.slug === 'recipe-not-found') {
    return <NotFoundPage />;
  }
  if (!recipeQuery.data) {
    return (
      <main className="mx-auto max-w-container px-4 pb-section pt-section sm:px-6 lg:px-8">
        <p role="alert" className="text-status-danger">{strings.recipeForm.loadFailed}</p>
      </main>
    );
  }
  const r = recipeQuery.data;

  return (
    <main id="main-content" className="mx-auto max-w-container px-4 pb-section pt-section sm:px-6 lg:px-8">
      <div className="mb-stack">
        <Link to="/" className="inline-flex items-center gap-1 text-small text-text-secondary hover:text-text-primary">
          <ArrowLeft aria-hidden="true" size={16} />
          {strings.recipeDetail.backToList}
        </Link>
      </div>
      <div className="mb-section flex flex-wrap items-start justify-between gap-3">
        <h1 className="text-h1 font-semibold">{r.name}</h1>
        <div className="flex flex-wrap items-center gap-2">
          <Link to={`/rezepte/${r.id}/bearbeiten`}>
            <Button variant="secondary">
              <Pencil aria-hidden="true" size={20} />
              {strings.recipeDetail.actionEdit}
            </Button>
          </Link>
          <Button variant="danger" onClick={() => setDeleteOpen(true)}>
            <Trash2 aria-hidden="true" size={20} />
            {strings.recipeDetail.actionDelete}
          </Button>
        </div>
      </div>

      <dl className="grid grid-cols-1 gap-stack rounded-md border border-border-subtle bg-surface-raised p-4 sm:grid-cols-2">
        <div>
          <dt className="text-small text-text-secondary">{strings.recipeDetail.fieldProgram}</dt>
          <dd className="mt-1"><ProgramBadge program={r.program} /></dd>
        </div>
        <div>
          <dt className="text-small text-text-secondary">{strings.recipeDetail.fieldFach}</dt>
          <dd className="mt-1"><FachBadge fach={r.fach} /></dd>
        </div>
        <div>
          <dt className="text-small text-text-secondary">{strings.recipeDetail.fieldTemperature}</dt>
          <dd className="mt-1 tabular-nums">{formatTemperature(r.temperatureCelsius)}</dd>
        </div>
        <div>
          <dt className="text-small text-text-secondary">{strings.recipeDetail.fieldDuration}</dt>
          <dd className="mt-1 tabular-nums">{formatDuration(r.durationMinutes)}</dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-small text-text-secondary">{strings.recipeDetail.fieldNotes}</dt>
          <dd className="mt-1 whitespace-pre-wrap text-text-primary">
            {r.additionalNotes ? r.additionalNotes : <span className="text-text-muted">{strings.recipeDetail.notesEmpty}</span>}
          </dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-small text-text-secondary">{strings.recipeDetail.fieldLastChanged}</dt>
          <dd className="mt-1 tabular-nums text-text-secondary">{formatLastChanged(r.lastChanged)}</dd>
        </div>
      </dl>

      <DeleteConfirmDialog
        open={deleteOpen}
        recipeName={r.name}
        busy={deleteMutation.isPending}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={() => {
          deleteMutation.mutate(r.id, {
            onSuccess: () => {
              toast.success(strings.toast.deleted);
              navigate('/');
            },
            onError: (err) => {
              // untested(branch-fallback): the `?? genericError` and
              // non-ApiError branches are defensive fallbacks; tests
              // exercise the ApiError-with-detail path explicitly.
              /* v8 ignore next 3 */
              toast.error(
                isApiError(err) ? err.problem.detail ?? strings.toast.genericError : strings.toast.genericError,
              );
            },
          });
        }}
      />
    </main>
  );
}
