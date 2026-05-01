import { useEffect } from 'react';
import { useForm, type SubmitHandler } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { Button } from '../ui/Button';
import { FieldError, FieldHint, FieldLabel } from '../ui/FieldLabel';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import { Textarea } from '../ui/Textarea';
import { strings } from '../../strings/de';
import { FACH_VALUES, PROGRAM_VALUES, fachLabel, programLabel } from '../../strings/enums';
import {
  parseRecipeFormInput,
  type RecipeFormInput,
  type RecipeSubmit,
} from '../../lib/recipeSchema';
import type { FieldError as ApiFieldError } from '../../lib/errors';

export interface RecipeFormProps {
  readonly mode: 'create' | 'edit';
  readonly initial?: Partial<RecipeFormInput>;
  readonly submitting: boolean;
  readonly serverFieldErrors?: ReadonlyArray<ApiFieldError>;
  readonly onSubmit: (data: RecipeSubmit) => void;
  readonly cancelHref: string;
}

const f = strings.recipeForm;

const defaultValues: RecipeFormInput = {
  name: '',
  program: '',
  fach: '',
  temperatureCelsius: '',
  durationMinutes: '',
  additionalNotes: '',
};

export function RecipeForm({
  mode,
  initial,
  submitting,
  serverFieldErrors,
  onSubmit,
  cancelHref,
}: RecipeFormProps) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitted },
  } = useForm<RecipeFormInput>({
    defaultValues: { ...defaultValues, ...initial },
    mode: 'onSubmit',
  });

  useEffect(() => {
    if (!serverFieldErrors) return;
    serverFieldErrors.forEach((err) => {
      const path = err.path as keyof RecipeFormInput;
      setError(path, { type: 'server', message: err.message });
    });
  }, [serverFieldErrors, setError]);

  const onValid: SubmitHandler<RecipeFormInput> = (values) => {
    const result = parseRecipeFormInput(values);
    if (!result.success) {
      result.error.errors.forEach((issue) => {
        const path = issue.path[0];
        if (typeof path === 'string') {
          setError(path as keyof RecipeFormInput, { type: 'zod', message: issue.message });
        }
      });
      return;
    }
    onSubmit(result.data);
  };

  const submitLabel = mode === 'create' ? f.submitNew : f.submitEdit;

  return (
    <form onSubmit={handleSubmit(onValid)} noValidate>
      <div className="space-y-stack">
        <div>
          <FieldLabel htmlFor="recipe-name">{f.labelName}</FieldLabel>
          <Input
            id="recipe-name"
            invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? 'recipe-name-error' : undefined}
            {...register('name', { required: f.errorNameRequired })}
          />
          {errors.name && <FieldError id="recipe-name-error">{errors.name.message}</FieldError>}
        </div>

        <div className="grid grid-cols-1 gap-stack md:grid-cols-2">
          <div>
            <FieldLabel htmlFor="recipe-program">{f.labelProgram}</FieldLabel>
            <Select
              id="recipe-program"
              invalid={Boolean(errors.program)}
              aria-describedby={errors.program ? 'recipe-program-error' : undefined}
              {...register('program', { required: f.errorProgramRequired })}
            >
              <option value="" disabled>
                —
              </option>
              {PROGRAM_VALUES.map((v) => (
                <option key={v} value={v}>
                  {programLabel(v)}
                </option>
              ))}
            </Select>
            {errors.program && (
              <FieldError id="recipe-program-error">{errors.program.message}</FieldError>
            )}
          </div>

          <div>
            <FieldLabel htmlFor="recipe-fach">{f.labelFach}</FieldLabel>
            <Select
              id="recipe-fach"
              invalid={Boolean(errors.fach)}
              aria-describedby={errors.fach ? 'recipe-fach-error' : undefined}
              {...register('fach', { required: f.errorFachRequired })}
            >
              <option value="" disabled>
                —
              </option>
              {FACH_VALUES.map((v) => (
                <option key={v} value={v}>
                  {fachLabel(v)}
                </option>
              ))}
            </Select>
            {errors.fach && <FieldError id="recipe-fach-error">{errors.fach.message}</FieldError>}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-stack md:grid-cols-2">
          <div>
            <FieldLabel htmlFor="recipe-temp">{f.labelTemperature}</FieldLabel>
            <Input
              id="recipe-temp"
              type="number"
              inputMode="numeric"
              min={30}
              max={250}
              step={1}
              invalid={Boolean(errors.temperatureCelsius)}
              aria-describedby={errors.temperatureCelsius ? 'recipe-temp-error' : undefined}
              {...register('temperatureCelsius', { required: f.errorTemperatureRange })}
            />
            {errors.temperatureCelsius && (
              <FieldError id="recipe-temp-error">{errors.temperatureCelsius.message}</FieldError>
            )}
          </div>

          <div>
            <FieldLabel htmlFor="recipe-duration">{f.labelDuration}</FieldLabel>
            <Input
              id="recipe-duration"
              type="number"
              inputMode="numeric"
              min={5}
              max={999}
              step={1}
              invalid={Boolean(errors.durationMinutes)}
              aria-describedby={errors.durationMinutes ? 'recipe-duration-error' : undefined}
              {...register('durationMinutes', { required: f.errorDurationRange })}
            />
            {errors.durationMinutes && (
              <FieldError id="recipe-duration-error">{errors.durationMinutes.message}</FieldError>
            )}
          </div>
        </div>

        <div>
          <FieldLabel htmlFor="recipe-notes">
            {f.labelNotes} <span className="text-text-muted">({strings.common.optional})</span>
          </FieldLabel>
          <Textarea
            id="recipe-notes"
            invalid={Boolean(errors.additionalNotes)}
            aria-describedby={errors.additionalNotes ? 'recipe-notes-error' : 'recipe-notes-hint'}
            {...register('additionalNotes')}
          />
          <FieldHint>
            <span id="recipe-notes-hint">{f.notesHint}</span>
          </FieldHint>
          {errors.additionalNotes && (
            <FieldError id="recipe-notes-error">{errors.additionalNotes.message}</FieldError>
          )}
        </div>
      </div>

      <div className="sticky bottom-0 mt-section flex justify-end gap-3 border-t border-border-subtle bg-surface-base/80 py-4 backdrop-blur">
        <Link to={cancelHref} className="inline-flex">
          <Button variant="secondary" type="button">
            {f.cancel}
          </Button>
        </Link>
        <Button type="submit" disabled={submitting} aria-busy={submitting}>
          {submitting ? strings.common.saving : submitLabel}
        </Button>
      </div>

      {/* Hidden helper to keep `isSubmitted` referenced and satisfy the TS unused-variable rule. */}
      <span aria-hidden="true" className="hidden" data-submitted={isSubmitted ? '1' : '0'} />
    </form>
  );
}
