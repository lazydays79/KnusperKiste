import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { RecipeForm } from '../components/recipe/RecipeForm';
import { useCreateRecipeMutation } from '../hooks/useRecipes';
import { strings } from '../strings/de';
import { toast } from '../components/ui/toast';
import { extractFieldErrors, isApiError, type FieldError } from '../lib/errors';

export function RecipeNewPage() {
  const navigate = useNavigate();
  const mutation = useCreateRecipeMutation();
  const [serverFieldErrors, setServerFieldErrors] = useState<ReadonlyArray<FieldError>>([]);

  return (
    <main id="main-content" className="mx-auto max-w-container px-4 pb-section pt-section sm:px-6 lg:px-8">
      <h1 className="mb-section text-h1 font-semibold">{strings.recipeForm.titleNew}</h1>
      <RecipeForm
        mode="create"
        submitting={mutation.isPending}
        serverFieldErrors={serverFieldErrors}
        cancelHref="/"
        onSubmit={(values) => {
          setServerFieldErrors([]);
          mutation.mutate(values, {
            onSuccess: () => {
              toast.success(strings.toast.created);
              navigate('/');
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
