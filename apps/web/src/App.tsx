import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  Routes,
  Route,
  Navigate,
  useLocation,
} from 'react-router-dom';
import { AuthProvider, useAuth, LoginForm, RegisterForm } from './features/auth';
import { SocialConnections } from './features/social';
import { PublishList } from './features/social-publish';
import HealthCheck from './components/HealthCheck';
import { ApplicationLayout } from './components/layout/ApplicationLayout';
import { MediaPage } from './features/media/components/MediaPage';
import { ImageStudioPage } from './features/image-studio/components/ImageStudioPage';
import { ReviewPageContainer } from './features/clip-review/components/ReviewPageContainer';
import { HeroPage } from './components/layout/HeroPage';
import { CreateProjectPage } from './features/projects/components/CreateProjectPage';
import { AuthenticatedShell } from './features/auth/components/AuthenticatedShell';

/*
 * Shared React Query client for the application's data hooks. One root
 * provider keeps a single cache alive across the authenticated session.
 */
const queryClient = new QueryClient();

function AuthEntry() {
  const [view, setView] = React.useState<'login' | 'register'>('login');
  const { state, clearErrors } = useAuth();

  const isPending = state === 'logging-in' || state === 'registering';

  const switchView = (newView: 'login' | 'register') => {
    setView(newView);
    clearErrors();
  };

  return (
    <div className="auth-page">
      <div className="auth-column">

        <h1 className="auth-headline">
          {view === 'login' ? 'Sign in to your workspace' : 'Create your workspace'}
        </h1>

        <p className="auth-supporting">
          {view === 'login'
            ? 'Enter your credentials to continue editing clips.'
            : 'Start turning long videos into shareable clips in minutes.'}
        </p>

        {view === 'login' ? (
          <LoginForm />
        ) : (
          <RegisterForm />
        )}

        <p className="auth-switch">
          {view === 'login' ? (
            <>
              Don't have an account?{' '}
              <button
                onClick={() => switchView('register')}
                className="link-button"
                disabled={isPending}
              >
                Create one
              </button>
            </>
          ) : (
            <>
              Already have an account?{' '}
              <button
                onClick={() => switchView('login')}
                className="link-button"
                disabled={isPending}
              >
                Sign in
              </button>
            </>
          )}
        </p>
      </div>
    </div>
  );
}

function BootstrapErrorView() {
  const { errorMessage, retrySession } = useAuth();

  return (
    <div className="auth-page">
      <div className="auth-column">
        <p className="auth-wordmark">AiClip</p>

        <h1 className="auth-headline">Something went wrong</h1>

        <p className="auth-supporting">We couldn't restore your session. Please try again.</p>

        <div className="auth-error" role="alert">
          {errorMessage}
        </div>

        <button onClick={retrySession} className="link-button" style={{ width: 'fit-content' }}>
          Retry session
        </button>
      </div>
    </div>
  );
}

function GuestRoutes() {
  const { state } = useAuth();
  const pathname = useLocation().pathname;

  if (state === 'checking-session') {
    return <div role="status">Checking session...</div>;
  }

  if (state === 'network-error' || state === 'server-error') {
    return <BootstrapErrorView />;
  }

  // Guest users: hero page at root, login/register forms elsewhere.
  if (pathname === '/') {
    return <HeroPage />;
  }

  return <AuthEntry />;
}

function AuthenticatedLayout() {
  return (
    <Routes>
      <Route element={<ApplicationLayout />}>
        <Route index element={<AuthenticatedShell />} />
        <Route path="projects" element={<AuthenticatedShell />} />
        <Route path="projects/create" element={<CreateProjectPage />} />
        <Route path="projects/:projectId/media" element={<MediaPage />} />
        <Route path="projects/:projectId/review" element={<ReviewPageContainer />} />
        <Route path="projects/:projectId/image-studio" element={<ImageStudioPage />} />
        <Route path="projects/:projectId" element={<Navigate to="media" replace />} />
        <Route path="connections" element={<SocialConnections />} />
        <Route path="publishes" element={<PublishList />} />
        <Route path="*" element={<Navigate to="/projects" replace />} />
      </Route>
    </Routes>
  );
}

function AppContent() {
  const { state } = useAuth();

  if (state === 'checking-session') {
    return <div role="status">Checking session...</div>;
  }

  if (state === 'authenticated' || state === 'logging-out') {
    return <AuthenticatedLayout />;
  }

  return <GuestRoutes />;
}

function App() {
  const isHealthPath = window.location.pathname === '/health';

  if (isHealthPath) {
    return (
      <main>
        <HealthCheck />
      </main>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
