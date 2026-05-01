import { describe, expect, it } from 'vitest';
import { strings } from './de';

describe('strings/de', () => {
  it('exposes flat namespaced groups', () => {
    expect(typeof strings.app.name).toBe('string');
    expect(typeof strings.recipeList.title).toBe('string');
    expect(typeof strings.recipeForm.titleNew).toBe('string');
  });

  it('web-frontend.md §404: contains the agreed wording', () => {
    expect(strings.notFound.headline).toBe('Nichts im K\u00f6rbchen.');
    expect(strings.notFound.body).toBe('Diese Seite gibt es nicht.');
    expect(strings.notFound.cta).toBe('Zur\u00fcck zur Rezeptliste');
  });

  it('web-frontend.md §Fehler-Mapping: database-unavailable wording is fixed', () => {
    expect(strings.errors.databaseUnavailable).toBe(
      'Verbindung zum Server unterbrochen \u2014 versuche es gleich wieder.',
    );
  });

  it('exercises template-string helpers', () => {
    expect(strings.recipeList.pageOf(2, 5)).toContain('2');
    expect(strings.recipeList.pageOf(2, 5)).toContain('5');
    expect(strings.recipeList.filterOpenAria(0)).toMatch(/Filter/);
    expect(strings.recipeList.filterOpenAria(3)).toMatch(/3/);
    expect(strings.recipeList.rowOpenAria('Pommes')).toContain('Pommes');
    expect(strings.recipeList.rowEditAria('Pommes')).toContain('Pommes');
    expect(strings.recipeList.rowDeleteAria('Pommes')).toContain('Pommes');
    expect(strings.deleteDialog.body('Pommes')).toContain('Pommes');
    expect(strings.theme.cycleAriaCurrent('Hell', 'Dunkel')).toMatch(/Hell/);
    expect(strings.errors.requestId('abc-123')).toContain('abc-123');
  });
});
