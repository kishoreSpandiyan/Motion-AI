import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';
import { ROUTES } from '@/lib/constants';
import { Button } from '@/components/ui/button';

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-6 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-surface text-primary ring-1 ring-border-accent">
        <Compass className="h-5 w-5" aria-hidden="true" />
      </div>
      <h1 className="text-2xl font-semibold tracking-tight text-foreground">Page not found</h1>
      <p className="mt-2 max-w-sm text-sm text-muted-foreground">
        The route you requested does not exist in MotionCraft AI.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Button asChild>
          <Link to={ROUTES.dashboard}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Go to Dashboard
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link to={ROUTES.landing}>Landing Page</Link>
        </Button>
      </div>
    </div>
  );
}
