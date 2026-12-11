import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import App from '../App';

/*
 * Production-topology mount test for the embedded review section.
 *
 * The real App tree (main.tsx -> App -> AuthProvider -> AuthenticatedView ->
 * AuthenticatedLayout -> ApplicationLayout -> AuthenticatedShell) must mount
 * within a Router context. Routes are served by the BrowserRouter in main.tsx;
 * here we wrap with MemoryRouter for the test environment.
 */

const user = { id: 7, name: 'Review User', email: 'review@example.test', email_verified_at: null };
const project = {
  id: 1,
  name: 'Review Project',
  description: null,
  created_at: '2026-10-01T00:00:00.000000Z',
  updated_at: '2026-10-01T00:00:00.000000Z',
};

const json = (status: number, body?: unknown) =>
  new Response(body === undefined ? null : JSON.stringify(body), { status });

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  fetchMock.mockReset().mockImplementation(async (url) => {
    const target = String(url);
    if (target === '/api/v1/auth/me') return json(200, { user });
    if (target === '/api/v1/projects') return json(200, { data: [project] });
    if (target === '/api/v1/projects/1/media') return json(200, { data: [] });
    if (target === '/api/v1/projects/1/clip-reviews') {
      return json(200, {
        data: {
          data: [],
          links: {
            first: 'http://localhost/api/v1/projects/1/clip-reviews?page=1',
            last: 'http://localhost/api/v1/projects/1/clip-reviews?page=1',
            prev: null,
            next: null,
          },
          meta: {
            current_page: 1,
            from: null,
            last_page: 1,
            path: 'http://localhost/api/v1/projects/1/clip-reviews',
            per_page: 20,
            to: null,
            total: 0,
          },
        },
      });
    }
    if (target === '/sanctum/csrf-cookie') {
      document.cookie = 'XSRF-TOKEN=test%3D; path=/';
      return json(204);
    }
    if (target === '/api/v1/health') return json(200, { status: 'ok', database: 'connected' });
    return json(200, {});
  });
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  cleanup();
  document.cookie = 'XSRF-TOKEN=; Max-Age=0; path=/';
  window.history.replaceState(null, '', '/');
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('embedded clip review section (production topology)', () => {
  it('mounts the empty review section through the real App tree', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );

    // Authenticated shell restores the session and lists the project.
    // Verify authentication state via logout button (no "Signed in as" text).
    expect(screen.queryByRole('button', { name: 'Sign In' })).not.toBeInTheDocument();
    await screen.findByRole('button', { name: /log out/i });

    const openButton = await screen.findByRole('button', { name: 'Open Review Project' });
    fireEvent.click(openButton);

    // After opening a project, we are on the media page.
    await screen.findByRole('button', { name: 'Back to projects' });

    // Navigate to review via the sidebar.
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Review Clips' })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Review Clips' }));

    // The empty review section renders after the real fetch resolves the
    // real list envelope: a top-level "data" key wrapping the standard
    // pagination object ({"data": {"data": [], "links": ..., "meta": ...}}).
    expect(await screen.findByText('Select a clip to review')).toBeVisible();
    expect(screen.getByText(/No clips to review yet/i)).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Clips to Review' })).toBeVisible();
    // The review container owns the standard dashboard header.
    expect(screen.getByRole('button', { name: 'Back to project media' })).toBeVisible();
    expect(screen.queryByLabelText('Clip video')).not.toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Review actions' })).not.toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Feedback form' })).not.toBeInTheDocument();
  });
});
