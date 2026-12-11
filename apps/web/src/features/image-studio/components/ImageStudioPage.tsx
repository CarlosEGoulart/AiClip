import { useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { useNavigate } from 'react-router-dom';
import type { Project } from '../../projects/types';
import { useProjects } from '../../projects';
import { ImageStudio } from './ImageStudio';

export function ImageStudioPage() {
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

  return (
    <section className="dashboard" aria-label="Image Studio">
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
      <ImageStudio projectId={id} />
    </section>
  );
}
