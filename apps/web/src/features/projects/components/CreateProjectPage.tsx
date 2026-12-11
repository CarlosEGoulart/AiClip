import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useProjects } from '../../projects';

export function CreateProjectPage() {
  const navigate = useNavigate();
  const { createProject, validationErrors, error: projectError } = useProjects();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    const success = await createProject(name, description || undefined);
    setIsSubmitting(false);
    if (success) {
      navigate('/projects');
    }
  };

  const isDisabled = isSubmitting;

  return (
    <section className="dashboard" aria-label="Create project">
      <header className="dashboard-header">
        <h1 className="dashboard-title">Create project</h1>
      </header>

      <form onSubmit={handleSubmit} className="create-project-form" noValidate>
        {projectError && (
          <div className="error-message" role="alert">
            {projectError}
          </div>
        )}

        <div className="form-group">
          <label htmlFor="project-name">Project Name</label>
          <input
            id="project-name"
            name="name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={isDisabled}
            autoComplete="off"
            required
            aria-invalid={!!validationErrors.name}
            aria-describedby={
              validationErrors.name ? 'project-name-error' : undefined
            }
            placeholder="Enter project name"
          />
          {validationErrors.name && (
            <span id="project-name-error" className="field-error" role="alert">
              {validationErrors.name[0]}
            </span>
          )}
        </div>

        <div className="form-group">
          <label htmlFor="project-description">Description (optional)</label>
          <textarea
            id="project-description"
            name="description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            disabled={isDisabled}
            rows={3}
            aria-describedby={
              validationErrors.description
                ? 'project-description-error'
                : undefined
            }
            placeholder="Enter project description"
          />
          {validationErrors.description && (
            <span
              id="project-description-error"
              className="field-error"
              role="alert"
            >
              {validationErrors.description[0]}
            </span>
          )}
        </div>

        <div className="form-actions">
          <button
            type="button"
            onClick={() => navigate('/projects')}
            disabled={isDisabled}
            className="btn btn-secondary cancel-button"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isDisabled}
            className="btn btn-primary submit-button"
          >
            {isSubmitting ? 'Creating…' : 'Create project'}
          </button>
        </div>
      </form>
    </section>
  );
}
