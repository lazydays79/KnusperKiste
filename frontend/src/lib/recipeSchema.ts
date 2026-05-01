import { z } from 'zod';
import { PROGRAM_VALUES, FACH_VALUES } from '../strings/enums';
import { strings } from '../strings/de';

// web-frontend.md §Forms & Validation:
// single source of validation truth for the recipe form. Mirrors the
// backend's value ranges from backend.md.
//
// - name: trimmed length 1..200, pure-whitespace rejected
// - program: one of PROGRAM_VALUES
// - fach: one of FACH_VALUES
// - temperatureCelsius: integer, 30..250
// - durationMinutes: integer, 5..999
// - additionalNotes: optional, 0..4096

const f = strings.recipeForm;

export const nameSchema = z
  .string({ required_error: f.errorNameRequired })
  .transform((v) => v.trim())
  .pipe(z.string().min(1, f.errorNameRequired).max(200, f.errorNameLength));

export const programSchema = z.enum(PROGRAM_VALUES, {
  errorMap: () => ({ message: f.errorProgramRequired }),
});

export const fachSchema = z.enum(FACH_VALUES, {
  errorMap: () => ({ message: f.errorFachRequired }),
});

export const temperatureSchema = z
  .number({ invalid_type_error: f.errorTemperatureInteger, required_error: f.errorTemperatureRange })
  .int(f.errorTemperatureInteger)
  .min(30, f.errorTemperatureRange)
  .max(250, f.errorTemperatureRange);

export const durationSchema = z
  .number({ invalid_type_error: f.errorDurationInteger, required_error: f.errorDurationRange })
  .int(f.errorDurationInteger)
  .min(5, f.errorDurationRange)
  .max(999, f.errorDurationRange);

export const notesSchema = z
  .string()
  .max(4096, f.errorNotesLength)
  .transform((v) => v ?? '')
  .or(z.literal(''));

export const recipeSubmitSchema = z.object({
  name: nameSchema,
  program: programSchema,
  fach: fachSchema,
  temperatureCelsius: temperatureSchema,
  durationMinutes: durationSchema,
  additionalNotes: z.string().max(4096, f.errorNotesLength).optional().default(''),
});

export type RecipeSubmit = z.infer<typeof recipeSubmitSchema>;

// Form input shape — strings for numeric inputs (RHF stores them as strings).
export const recipeFormInputSchema = z.object({
  name: z.string(),
  program: z.string(),
  fach: z.string(),
  temperatureCelsius: z.union([z.string(), z.number()]),
  durationMinutes: z.union([z.string(), z.number()]),
  additionalNotes: z.string().optional().default(''),
});

export type RecipeFormInput = z.infer<typeof recipeFormInputSchema>;

/**
 * Coerce a form input (where numeric fields may arrive as strings) to a
 * structured submit payload, applying the full validation pipeline.
 */
export function parseRecipeFormInput(input: RecipeFormInput) {
  return recipeSubmitSchema.safeParse({
    ...input,
    temperatureCelsius:
      typeof input.temperatureCelsius === 'string'
        ? input.temperatureCelsius.trim() === ''
          ? Number.NaN
          : Number(input.temperatureCelsius)
        : input.temperatureCelsius,
    durationMinutes:
      typeof input.durationMinutes === 'string'
        ? input.durationMinutes.trim() === ''
          ? Number.NaN
          : Number(input.durationMinutes)
        : input.durationMinutes,
    additionalNotes: input.additionalNotes ?? '',
  });
}
