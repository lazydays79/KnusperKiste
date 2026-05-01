import { Link } from 'react-router-dom';
import { Pencil, Trash2 } from 'lucide-react';
import { ProgramBadge } from './ProgramBadge';
import { FachBadge } from './FachBadge';
import { IconButton } from '../ui/IconButton';
import type { Recipe } from '../../api/types';
import { strings } from '../../strings/de';
import { formatDuration, formatLastChanged, formatTemperature } from '../../lib/formatters';

export interface RecipeListTableProps {
  readonly recipes: ReadonlyArray<Recipe>;
  readonly showNotesColumn: boolean;
  readonly onDelete: (recipe: Recipe) => void;
}

export function RecipeListTable({ recipes, showNotesColumn, onDelete }: RecipeListTableProps) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-body">
        <thead>
          <tr className="border-b border-border-subtle text-left text-small font-medium text-text-secondary">
            <th scope="col" className="px-3 py-2">{strings.recipeList.columnName}</th>
            <th scope="col" className="px-3 py-2">{strings.recipeList.columnProgram}</th>
            <th scope="col" className="px-3 py-2">{strings.recipeList.columnFach}</th>
            <th scope="col" className="px-3 py-2 tabular-nums">{strings.recipeList.columnTemperature}</th>
            <th scope="col" className="px-3 py-2 tabular-nums">{strings.recipeList.columnDuration}</th>
            <th scope="col" className="px-3 py-2 tabular-nums">{strings.recipeList.columnLastChanged}</th>
            {showNotesColumn ? (
              <th scope="col" className="px-3 py-2">{strings.recipeList.columnNotes}</th>
            ) : null}
            <th scope="col" className="px-3 py-2 text-right">{strings.common.actions}</th>
          </tr>
        </thead>
        <tbody>
          {recipes.map((r, idx) => (
            <tr
              key={r.id}
              className={
                idx % 2 === 0
                  ? 'border-b border-border-subtle hover-hover:hover:bg-brand-50'
                  : 'border-b border-border-subtle bg-surface-sunken hover-hover:hover:bg-brand-50'
              }
            >
              <td className="px-3 py-2 align-top">
                <Link
                  to={`/rezepte/${r.id}`}
                  className="text-text-primary underline-offset-2 hover:underline"
                  aria-label={strings.recipeList.rowOpenAria(r.name)}
                >
                  {r.name}
                </Link>
              </td>
              <td className="px-3 py-2 align-top"><ProgramBadge program={r.program} /></td>
              <td className="px-3 py-2 align-top"><FachBadge fach={r.fach} /></td>
              <td className="px-3 py-2 align-top tabular-nums">{formatTemperature(r.temperatureCelsius)}</td>
              <td className="px-3 py-2 align-top tabular-nums">{formatDuration(r.durationMinutes)}</td>
              <td className="px-3 py-2 align-top tabular-nums text-text-secondary">
                {formatLastChanged(r.lastChanged)}
              </td>
              {showNotesColumn ? (
                <td className="px-3 py-2 align-top text-text-secondary" title={r.additionalNotes ?? ''}>
                  <span className="line-clamp-1">{r.additionalNotes ?? ''}</span>
                </td>
              ) : null}
              <td className="px-3 py-2 align-top text-right">
                <div className="inline-flex gap-1">
                  <Link to={`/rezepte/${r.id}/bearbeiten`}>
                    <IconButton aria-label={strings.recipeList.rowEditAria(r.name)} variant="ghost">
                      <Pencil aria-hidden="true" size={20} />
                    </IconButton>
                  </Link>
                  <IconButton
                    aria-label={strings.recipeList.rowDeleteAria(r.name)}
                    variant="ghost"
                    onClick={() => onDelete(r)}
                  >
                    <Trash2 aria-hidden="true" size={20} />
                  </IconButton>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
