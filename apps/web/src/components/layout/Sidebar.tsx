import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  Layout,
  Plus,
  Film,
  Play,
  Image,
  Share2,
  User,
  LogOut,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  projectScoped?: boolean;
}

const Icons: Record<string, React.ReactNode> = {
  Projects: <Layout size={20} strokeWidth={2} />,
  CreateProject: <Plus size={20} strokeWidth={2} />,
  Media: <Film size={20} strokeWidth={2} />,
  ReviewClips: <Play size={20} strokeWidth={2} />,
  ImageStudio: <Image size={20} strokeWidth={2} />,
  Social: <Share2 size={20} strokeWidth={2} />,
  Account: <User size={20} strokeWidth={2} />,
  Logout: <LogOut size={20} strokeWidth={2} />,
};

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Projects', icon: Icons.Projects },
  { to: '/create', label: 'Create Project', icon: Icons.CreateProject },
  { to: '/media', label: 'Media', icon: Icons.Media, projectScoped: true },
  { to: '/review', label: 'Review Clips', icon: Icons.ReviewClips, projectScoped: true },
  { to: '/image-studio', label: 'Image Studio', icon: Icons.ImageStudio, projectScoped: true },
  { to: '/connections', label: 'Social', icon: Icons.Social },
];

interface SidebarProps {
  open: boolean;
  onToggle: () => void;
  onLogout: () => void;
  isLoggingOut: boolean;
  /** Signed-in account shown in the footer while the sidebar is open. */
  user?: { name: string; email: string } | null;
}

export function Sidebar({ open, onToggle, onLogout, isLoggingOut, user }: SidebarProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { projectId } = useParams();

  const currentProjectId = projectId ? Number(projectId) : null;

  const collapseIcon = open ? <ChevronLeft size={20} strokeWidth={2} /> : <ChevronRight size={20} strokeWidth={2} />;

  const isActive = (item: NavItem) => {
    if (item.label === 'Create Project') {
      return location.pathname === '/projects/create';
    }
    if (item.label === 'Projects') {
      return location.pathname === '/projects';
    }
    if (item.projectScoped) {
      if (!currentProjectId) return false;
      const base = `/projects/${currentProjectId}${item.to}`;
      return location.pathname === base || location.pathname.startsWith(base + '/');
    }
    return location.pathname === item.to || location.pathname.startsWith(item.to + '/');
  };

  const handleItemClick = (item: NavItem) => {
    const closeDrawerOnCompact = () => {
      if (window.matchMedia('(max-width: 1024px)').matches) onToggle();
    };

    if (item.label === 'Create Project') {
      navigate('/projects/create');
      closeDrawerOnCompact();
      return;
    }
    if (item.projectScoped) {
      if (!currentProjectId) {
        navigate('/projects');
        closeDrawerOnCompact();
        return;
      }
      navigate(`/projects/${currentProjectId}${item.to}`);
      closeDrawerOnCompact();
      return;
    }
    navigate(item.to);
    closeDrawerOnCompact();
  };

  return (
    <aside className={`sidebar ${open ? 'sidebar--open' : ''}`}>
      <nav className="sidebar-nav">
        <button
          className="sidebar-collapse"
          aria-label={open ? 'Collapse navigation' : 'Expand navigation'}
          onClick={onToggle}
        >
          {collapseIcon}
        </button>
        <ul role="navigation" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const active = isActive(item);
            return (
              <li key={item.to}>
                <button
                  className={`nav-item ${active ? 'nav-item--active' : ''}`}
                  onClick={() => handleItemClick(item)}
                  aria-current={active ? 'page' : undefined}
                  aria-label={item.label}
                >
                  <span className="nav-item-icon" aria-hidden="true">
                    {item.icon}
                  </span>
                  {open && <span className="nav-item-label">{item.label}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="sidebar-footer">
        <span className="sidebar-section-label">
          <span className="nav-item-icon" aria-hidden="true">{Icons.Account}</span> Account
        </span>
        {open && user && (
          <div className="sidebar-user">
            <span className="sidebar-user-name">
              Signed in as <strong>{user.name}</strong>
            </span>
            <span className="sidebar-user-email">{user.email}</span>
          </div>
        )}
        <button
          className="nav-item nav-item--ghost"
          onClick={() => void onLogout()}
          disabled={isLoggingOut}
          aria-label={isLoggingOut ? 'Logging out…' : 'Log out'}
        >
          <span className="nav-item-icon" aria-hidden="true">
            {Icons.Logout}
          </span>
          {open && (
            <span className="nav-item-label">
              {isLoggingOut ? 'Logging out…' : 'Log out'}
            </span>
          )}
        </button>
      </div>
    </aside>
  );
}
