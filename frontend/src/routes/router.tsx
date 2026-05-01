import { createBrowserRouter } from 'react-router-dom';
import { App } from '../App';
import { RecipeListPage } from '../pages/RecipeListPage';
import { RecipeNewPage } from '../pages/RecipeNewPage';
import { RecipeDetailPage } from '../pages/RecipeDetailPage';
import { RecipeEditPage } from '../pages/RecipeEditPage';
import { NotFoundPage } from '../pages/NotFoundPage';

// web-frontend.md §Routing.
export const router = createBrowserRouter([
  {
    path: '/',
    element: <App />,
    children: [
      { index: true, element: <RecipeListPage /> },
      { path: 'rezepte/neu', element: <RecipeNewPage /> },
      { path: 'rezepte/:id', element: <RecipeDetailPage /> },
      { path: 'rezepte/:id/bearbeiten', element: <RecipeEditPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
