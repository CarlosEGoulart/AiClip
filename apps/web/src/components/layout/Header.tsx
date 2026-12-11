import { useNavigate } from 'react-router-dom';

interface HeaderProps {
  onToggleSidebar: () => void;
  sidebarOpen: boolean;
}

export function Header({ onToggleSidebar, sidebarOpen }: HeaderProps) {
  const navigate = useNavigate();

  return (
    <header className="app-header">
      <div className="app-header-start">
        <button
          className="app-menu"
          aria-label={sidebarOpen ? 'Close navigation' : 'Open navigation'}
          onClick={onToggleSidebar}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="square"
            aria-hidden="true"
          >
            <path d="M3 5h14M3 10h14M3 15h14" />
          </svg>
        </button>
        <button
          type="button"
          className="app-brand"
          onClick={() => navigate('/')}
          aria-label="AiClip home"
        >
          <span className="brand-mark" aria-hidden="true">▋</span>
          <span className="brand-name">AiClip</span>
        </button>
      </div>
    </header>
  );
}
