import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { useAuth } from '../../features/auth/hooks';
import { Sidebar } from './Sidebar';
import { Header } from './Header';

export function ApplicationLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(
    () => !window.matchMedia('(max-width: 1024px)').matches,
  );
  const { logout, state, user } = useAuth();
  const isLoggingOut = state === 'logging-out';

  return (
    <div className="application-layout">
      <Sidebar
        open={sidebarOpen}
        onToggle={() => setSidebarOpen((prev) => !prev)}
        onLogout={logout}
        isLoggingOut={isLoggingOut}
        user={user}
      />
      <div className="application-main">
        <Header onToggleSidebar={() => setSidebarOpen((prev) => !prev)} sidebarOpen={sidebarOpen} />
        <main className="application-main-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
