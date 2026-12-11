import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks';
import { ProjectList, useProjects } from '../../projects';

export function AuthenticatedShell() {
  const { state, errorMessage, clearErrors } = useAuth();
  const {
    projects,
    loading,
    fetchProjects,
    deleteProject,
  } = useProjects();
  const navigate = useNavigate();

  const hasFetchedRef = useRef(false);

  useEffect(() => {
    if (state === 'authenticated' && !hasFetchedRef.current) {
      hasFetchedRef.current = true;
      fetchProjects();
    }
  }, [state, fetchProjects]);

  const handleSelectProject = (projectId: number) => {
    navigate(`/projects/${projectId}/media`);
  };

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <h1 className="dashboard-title">Projects</h1>
      </header>
      {errorMessage && (
        <div role="alert" className="auth-error" onClick={clearErrors}>
          {errorMessage}
        </div>
      )}

      <section className="projects-plate" aria-label="Projects">
        <ProjectList
          projects={projects}
          onDelete={deleteProject}
          onSelect={handleSelectProject}
          onCreate={() => navigate('/projects/create')}
          loading={loading}
        />
      </section>
    </div>
  );
}
