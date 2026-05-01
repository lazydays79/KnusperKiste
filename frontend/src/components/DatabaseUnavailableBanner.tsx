import { useIsFetching, useIsMutating, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { isApiError, type ApiError } from '../lib/errors';
import { strings } from '../strings/de';

// web-frontend.md §Fehler-Mapping > database-unavailable.
// Subscribes to react-query cache events; shows a global warning banner
// while the most recent error is a 503 with slug 'database-unavailable',
// hides itself again as soon as a successful response arrives.

export function DatabaseUnavailableBanner() {
  const queryClient = useQueryClient();
  const [active, setActive] = useState(false);

  // Re-evaluate whenever fetches/mutations happen; this is cheap and keeps
  // the banner state in sync with the most recent network outcome.
  const fetching = useIsFetching();
  const mutating = useIsMutating();

  useEffect(() => {
    const cache = queryClient.getQueryCache();
    const compute = () => {
      const queries = cache.getAll();
      const recentError = queries
        .map((q) => q.state.error as unknown)
        .filter((e): e is ApiError => isApiError(e))
        .find((e) => e.status === 503 && e.slug === 'database-unavailable');
      const anyRecentSuccess = queries.some((q) => q.state.status === 'success');
      // Banner sticks until any successful response is observed.
      setActive(Boolean(recentError) && !anyRecentSuccess);
    };
    compute();
    const unsub = cache.subscribe(compute);
    return unsub;
  }, [queryClient, fetching, mutating]);

  if (!active) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="bg-status-warning text-surface-raised px-4 py-2 text-small text-center"
    >
      {strings.errors.databaseUnavailable}
    </div>
  );
}
