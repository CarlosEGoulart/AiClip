import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ReviewPageContainer } from './ReviewPageContainer';
import type { Project } from '../../projects/types';

vi.mock('../../projects/api', () => ({
  getProjects: vi.fn(),
  createProject: vi.fn(),
  deleteProject: vi.fn(),
}));

vi.mock('./ReviewPage', () => ({
  ReviewPage: () => null,
}));

import * as projectApi from '../../projects/api';

afterEach(cleanup);

const mockProject: Project = {
  id: 7,
  name: 'Apollo Project',
  description: null,
  created_at: '2026-12-01T10:00:00.000000Z',
  updated_at: '2026-12-01T10:00:00.000000Z',
};

describe('ReviewPageContainer', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('titles the screen with the project name from the API', async () => {
    vi.mocked(projectApi.getProjects).mockResolvedValue({ data: [mockProject] });

    render(
      <MemoryRouter initialEntries={['/projects/7/review']}>
        <Routes>
          <Route path="/projects/:projectId/review" element={<ReviewPageContainer />} />
        </Routes>
      </MemoryRouter>,
    );

    // The header must show the real project name, not the "Project" fallback.
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Apollo Project' }),
    ).toBeInTheDocument();
    expect(projectApi.getProjects).toHaveBeenCalled();
  });
});
