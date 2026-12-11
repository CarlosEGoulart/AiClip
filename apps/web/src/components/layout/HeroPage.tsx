import { useAuth } from '../../features/auth/hooks';

export function HeroPage() {
  const { state } = useAuth();
  const isPending = state === 'logging-in' || state === 'registering';

  return (
    <div className="hero-page">
      <div className="hero-content">
        <h1 className="hero-title">Turn long video into short clips</h1>
        <p className="hero-supporting">
          Upload a video, let AiClip transcribe and scene-detect it, pick the
          best clips, review them, and publish to social.
        </p>
        <div className="hero-actions">
          <button
            type="button"
            onClick={() => (window.location.href = '/register')}
            disabled={isPending}
            className="btn btn-secondary hero-cta"
          >
            {isPending ? 'Loading…' : 'Create account'}
          </button>
          <button
            type="button"
            onClick={() => (window.location.href = '/login')}
            disabled={isPending}
            className="btn btn-primary hero-secondary"
          >
            Sign in
          </button>
        </div>
      </div>
    </div>
  );
}
