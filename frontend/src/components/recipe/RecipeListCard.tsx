import { Link } from 'react-router-dom';
import { ProgramBadge } from './ProgramBadge';
import { FachBadge } from './FachBadge';
import type { Recipe } from '../../api/types';
import { strings } from '../../strings/de';
import { formatDuration, formatTemperature } from '../../lib/formatters';

export function RecipeListCard({ recipe }: { readonly recipe: Recipe }) {
  return (
    <li className="rounded-md border border-border-subtle bg-surface-raised p-4 shadow-sm">
      <Link
        to={`/rezepte/${recipe.id}`}
        className="block focus:outline-none"
        aria-label={strings.recipeList.rowOpenAria(recipe.name)}
      >
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-h3 font-semibold text-text-primary">{recipe.name}</h3>
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
            <ProgramBadge program={recipe.program} />
            <FachBadge fach={recipe.fach} />
          </div>
        </div>
        <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-small text-text-secondary tabular-nums">
          <div className="flex gap-1">
            <dt>{strings.fields.temperature}:</dt>
            <dd className="text-text-primary">{formatTemperature(recipe.temperatureCelsius)}</dd>
          </div>
          <div className="flex gap-1">
            <dt>{strings.fields.duration}:</dt>
            <dd className="text-text-primary">{formatDuration(recipe.durationMinutes)}</dd>
          </div>
        </dl>
        {recipe.additionalNotes ? (
          <p className="mt-2 line-clamp-1 text-small text-text-muted">{recipe.additionalNotes}</p>
        ) : null}
      </Link>
    </li>
  );
}
