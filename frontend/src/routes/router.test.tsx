import { describe, expect, it } from 'vitest';
import { router } from './router';

describe('router', () => {
  it('exposes the documented routes (web-frontend.md §Routing)', () => {
    const root = router.routes[0];
    expect(root?.children?.map((c) => ('index' in c ? '' : c.path ?? ''))).toEqual(
      expect.arrayContaining(['rezepte/neu', 'rezepte/:id', 'rezepte/:id/bearbeiten', '*']),
    );
  });
});
