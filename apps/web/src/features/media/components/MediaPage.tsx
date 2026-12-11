import { useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { useNavigate } from 'react-router-dom';
import type { Project } from '../../projects/types';
import { useProjects } from '../../projects';
import { MediaUploadForm } from './MediaUploadForm';
import { MediaList } from './MediaList';
import { useMediaAssets } from '../hooks';

export function MediaPage() {
  const { projectId } = useParams();
  const { projects, fetchProjects } = useProjects();
  const navigate = useNavigate();

  // Each route instance owns its projects state: load the list so the header
  // can title the screen with the real project name.
  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  const id = Number(projectId);
  const project = projects.find((p) => p.id === id) as Project | undefined;
  const projectName = project?.name ?? 'Project';

  const {
    mediaAssets,
    loading,
    uploading,
    error,
    uploadFile,
    uploadYouTubeUrl,
    deleteMedia,
  } = useMediaAssets(id);

  return (
    <section className="dashboard" aria-label="Media">
      <header className="dashboard-header">
        <h1 className="dashboard-title">{projectName}</h1>
        <button
          type="button"
          className="project-back"
          onClick={() => navigate('/projects')}
          aria-label="Back to projects"
        >
          <span aria-hidden="true">←</span> Back to projects
        </button>
      </header>
      <MediaUploadForm
        onUpload={uploadFile}
        onUploadYouTubeUrl={uploadYouTubeUrl}
        uploading={uploading}
        error={error}
      />
      <MediaList
        mediaAssets={mediaAssets}
        loading={loading}
        onDelete={deleteMedia}
      />
    </section>
  );
}
