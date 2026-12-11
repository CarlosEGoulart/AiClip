import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { MediaPage } from './MediaPage';
import type { Project } from '../../projects/types';

vi.mock('../../projects/api', () => ({
  getProjects: vi.fn(),
  createProject: vi.fn(),
  deleteProject: vi.fn(),
}));

vi.mock('../hooks', () => ({
  useMediaAssets: () => ({
    mediaAssets: [],
    loading: false,
    uploading: false,
    error: null,
    uploadFile: vi.fn(),
    uploadYouTubeUrl: vi.fn(),
    deleteMedia: vi.fn(),
  }),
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

describe('MediaPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('titles the screen with the project name from the API', async () => {
    vi.mocked(projectApi.getProjects).mockResolvedValue({ data: [mockProject] });

    render(
      <MemoryRouter initialEntries={['/projects/7/media']}>
        <Routes>
          <Route path="/projects/:projectId/media" element={<MediaPage />} />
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
