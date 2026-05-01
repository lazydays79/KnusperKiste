import { Button } from '../ui/Button';
import { Select } from '../ui/Select';
import { strings } from '../../strings/de';
import { PAGE_SIZES, type PageSize } from '../../hooks/useUrlListState';

export interface PaginationProps {
  readonly page: number;
  readonly pageSize: PageSize;
  readonly total: number;
  readonly onChangePage: (page: number) => void;
  readonly onChangePageSize: (size: PageSize) => void;
  readonly compact: boolean;
}

export function Pagination({
  page,
  pageSize,
  total,
  onChangePage,
  onChangePageSize,
  compact,
}: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);

  return (
    <nav
      className="mt-section flex flex-wrap items-center justify-between gap-3"
      aria-label={strings.recipeList.title}
    >
      <div className="flex items-center gap-2">
        <Button
          variant="secondary"
          size="sm"
          onClick={() => onChangePage(safePage - 1)}
          disabled={safePage <= 1}
          aria-label={strings.recipeList.paginationPrev}
        >
          {strings.recipeList.paginationPrev}
        </Button>
        <span className="text-small text-text-secondary tabular-nums">
          {strings.recipeList.pageOf(safePage, totalPages)}
        </span>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => onChangePage(safePage + 1)}
          disabled={safePage >= totalPages}
          aria-label={strings.recipeList.paginationNext}
        >
          {strings.recipeList.paginationNext}
        </Button>
      </div>

      {compact ? null : (
        <div className="flex items-center gap-2">
          <label htmlFor="page-size" className="text-small text-text-secondary">
            {strings.recipeList.pageSizeLabel}
          </label>
          <Select
            id="page-size"
            value={String(pageSize)}
            onChange={(e) => onChangePageSize(Number(e.target.value) as PageSize)}
            className="w-auto min-w-0"
          >
            {PAGE_SIZES.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </Select>
        </div>
      )}
    </nav>
  );
}
