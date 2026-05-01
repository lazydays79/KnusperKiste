// Convenience aliases for the generated OpenAPI types.
// Keeps component code free from `operations['listRecipes']['…']` chains.

import type { components, operations } from './generated';

export type Recipe =
  operations['listRecipes']['responses'][200]['content']['application/json']['items'][number];

export type RecipeListResponse =
  operations['listRecipes']['responses'][200]['content']['application/json'];

export type CreateRecipeBody = operations['createRecipe']['requestBody']['content']['application/json'];

export type ReplaceRecipeBody = operations['replaceRecipe']['requestBody']['content']['application/json'];

export type ListRecipesQuery = NonNullable<operations['listRecipes']['parameters']['query']>;

// Re-export to keep the import surface tidy even though `components` is empty.
export type { components };
