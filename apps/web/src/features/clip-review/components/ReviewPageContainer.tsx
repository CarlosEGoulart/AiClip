import { useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { useNavigate } from 'react-router-dom';
import type { Project } from '../../projects/types';
import { useProjects } from '../../projects';
import { ReviewPage } from './ReviewPage';

export function ReviewPageContainer() {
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

  const handleBack = () => {
    navigate(`/projects/${id}/media`);
  };

  return (
    <section className="dashboard" aria-label="Review Clips">
      <header className="dashboard-header">
        <h1 className="dashboard-title">{projectName}</h1>
        <button
          type="button"
          className="project-back"
          onClick={handleBack}
          aria-label="Back to project media"
        >
          <span aria-hidden="true">←</span> Back to media
        </button>
      </header>
      <ReviewPage projectId={id} />
    </section>
  );
}
