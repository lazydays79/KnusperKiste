import { Link } from 'react-router-dom';
import { EmptyBasket } from '../components/illustrations/EmptyBasket';
import { Button } from '../components/ui/Button';
import { strings } from '../strings/de';

export function NotFoundPage() {
  return (
    <main
      id="main-content"
      role="main"
      className="mx-auto flex max-w-container flex-col items-center gap-stack px-4 pb-section pt-section text-center sm:px-6 lg:px-8"
    >
      <EmptyBasket className="text-brand" size={160} />
      <h1 className="text-h1 font-semibold">{strings.notFound.headline}</h1>
      <p className="text-text-secondary">{strings.notFound.body}</p>
      <Link to="/">
        <Button>{strings.notFound.cta}</Button>
      </Link>
    </main>
  );
}
