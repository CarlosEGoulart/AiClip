import { useNavigate } from 'react-router-dom';

interface ProjectHeaderProps {
  projectName: string;
}

export function ProjectHeader({ projectName }: ProjectHeaderProps) {
  const navigate = useNavigate();

  return (
    <header className="project-header">
      <button
        type="button"
        className="project-back"
        onClick={() => navigate('/')}
        aria-label="Back to projects"
      >
        <span aria-hidden="true">←</span> Back to projects
      </button>
      <h1 className="project-title">{projectName}</h1>
    </header>
  );
}
