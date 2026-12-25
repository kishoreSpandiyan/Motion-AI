import { Component, Suspense, lazy, type ReactNode } from 'react';

const Spline = lazy(() => import('@splinetool/react-spline'));

export interface SplineSceneProps {
  scene: string;
  className?: string;
  fallback?: ReactNode;
}

class SplineErrorBoundary extends Component<
  { children: ReactNode; fallback?: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        this.props.fallback ?? (
          <div className="flex h-full w-full items-center justify-center bg-[#F5F3FF]/10 px-6 text-center text-xs text-secondary">
            Interactive 3D scene could not be loaded.
          </div>
        )
      );
    }
    return this.props.children;
  }
}

export function SplineScene({ scene, className, fallback }: SplineSceneProps) {
  return (
    <SplineErrorBoundary fallback={fallback}>
      <Suspense
        fallback={
          <div className="flex h-full w-full items-center justify-center">
            <span className="spline-loader" aria-label="Loading 3D scene" />
          </div>
        }
      >
        <Spline scene={scene} className={className} />
      </Suspense>
    </SplineErrorBoundary>
  );
}
