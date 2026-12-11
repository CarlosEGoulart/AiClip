import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../hooks', () => ({
  useAuth: vi.fn(),
}));

vi.mock('../../projects', () => ({
  useProjects: vi.fn(),
  ProjectList: () => (
    <div data-testid="project-list">No projects yet. Create your first project above.</div>
  ),
}));

import { useAuth } from '../hooks';
import { useProjects } from '../../projects';
import { AuthenticatedShell } from './AuthenticatedShell';

const mockUseAuth = vi.mocked(useAuth);
const mockUseProjects = vi.mocked(useProjects);

function renderShell(overrides: {
  projects?: unknown[];
  loading?: boolean;
} = {}) {
  mockUseAuth.mockReturnValue({
    state: 'authenticated',
    user: { name: 'Test User', email: 'test@example.com' },
  } as any);

  mockUseProjects.mockReturnValue({
    projects: overrides.projects ?? [],
    loading: overrides.loading ?? false,
    fetchProjects: vi.fn(),
    deleteProject: vi.fn().mockResolvedValue(true),
  } as any);

  return render(
    <MemoryRouter initialEntries={['/projects']}>
      <AuthenticatedShell />
    </MemoryRouter>,
  );
}

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe('AuthenticatedShell (dashboard)', () => {
  it('renders the projects list section', () => {
    renderShell();

    expect(screen.getByTestId('project-list')).toBeInTheDocument();
    expect(screen.getByText(/No projects yet/)).toBeInTheDocument();
  });

  it('does not render the hero headline on the dashboard', () => {
    renderShell();

    expect(
      screen.queryByRole('heading', { name: 'Turn long video into short clips' }),
    ).not.toBeInTheDocument();
  });

  it('does not render the create-project form inline', () => {
    renderShell();

    expect(screen.queryByTestId('create-project-form')).not.toBeInTheDocument();
  });
});
