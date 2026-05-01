import { useNavigate, useParams } from 'react-router-dom';
import { useState } from 'react';
import { RecipeForm } from '../components/recipe/RecipeForm';
import { useRecipeQuery, useUpdateRecipeMutation } from '../hooks/useRecipes';
import { Skeleton } from '../components/ui/Skeleton';
import { strings } from '../strings/de';
import { toast } from '../components/ui/toast';
import { NotFoundPage } from './NotFoundPage';
import { extractFieldErrors, isApiError, type FieldError } from '../lib/errors';

export function RecipeEditPage() {
  const params = useParams<{ id: string }>();
  // untested(branch-fallback): see RecipeDetailPage.
  /* v8 ignore next */
  const idStr = params.id ?? '';
  const navigate = useNavigate();
  const [serverFieldErrors, setServerFieldErrors] = useState<ReadonlyArray<FieldError>>([]);

  const isValidId = /^\d+$/.test(idStr);
  const id = isValidId ? Number.parseInt(idStr, 10) : 0;

  // Hooks must run unconditionally; queries are disabled when id is 0.
  const recipeQuery = useRecipeQuery(id, { staleTime: 0 });
  const mutation = useUpdateRecipeMutation(id);

  if (!isValidId) {
    return <NotFoundPage />;
  }

  if (recipeQuery.isLoading) {
    return (
      <main className="mx-auto max-w-container px-4 pb-section pt-section sm:px-6 lg:px-8">
        <Skeleton className="mb-section h-8 w-1/3" />
        <Skeleton className="h-64 w-full" />
      </main>
    );
  }

  if (recipeQuery.isError && isApiError(recipeQuery.error) && recipeQuery.error.slug === 'recipe-not-found') {
    return <NotFoundPage />;
  }

  if (!recipeQuery.data) {
    return (
      <main className="mx-auto max-w-container px-4 pb-section pt-section sm:px-6 lg:px-8">
        <p role="alert" className="text-status-danger">
          {strings.recipeForm.loadFailed}
        </p>
      </main>
    );
  }

  const recipe = recipeQuery.data;

  return (
    <main id="main-content" className="mx-auto max-w-container px-4 pb-section pt-section sm:px-6 lg:px-8">
      <h1 className="mb-section text-h1 font-semibold">{strings.recipeForm.titleEdit}</h1>
      <RecipeForm
        mode="edit"
        submitting={mutation.isPending}
        serverFieldErrors={serverFieldErrors}
        cancelHref={`/rezepte/${id}`}
        initial={{
          name: recipe.name,
          program: recipe.program,
          fach: recipe.fach,
          temperatureCelsius: recipe.temperatureCelsius,
          durationMinutes: recipe.durationMinutes,
          additionalNotes: recipe.additionalNotes ?? '',
        }}
        onSubmit={(values) => {
          setServerFieldErrors([]);
          mutation.mutate(values, {
            onSuccess: () => {
              toast.success(strings.toast.updated);
              navigate(`/rezepte/${id}`);
            },
            onError: (err) => {
              if (isApiError(err) && err.slug === 'validation-failed') {
                setServerFieldErrors(extractFieldErrors(err.problem));
                toast.error(strings.errors.validationGeneric);
              } else {
                toast.error(strings.recipeForm.submitFailed);
              }
            },
          });
        }}
      />
    </main>
  );
}
