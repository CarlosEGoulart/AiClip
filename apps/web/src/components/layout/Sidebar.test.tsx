import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { Sidebar } from './Sidebar';

afterEach(cleanup);

function renderSidebar(options: {
  open?: boolean;
  user?: { name: string; email: string } | null;
} = {}) {
  const { open = true, user = null } = options;
  return render(
    <MemoryRouter>
      <Sidebar
        open={open}
        onToggle={() => {}}
        onLogout={() => {}}
        isLoggingOut={false}
        user={user}
      />
    </MemoryRouter>,
  );
}

describe('Sidebar account identity', () => {
  it('shows the signed-in user name and email while the sidebar is open', () => {
    renderSidebar({ user: { name: 'Ada Lovelace', email: 'ada@example.com' } });

    expect(screen.getByText('Ada Lovelace')).toBeInTheDocument();
    expect(screen.getByText('ada@example.com')).toBeInTheDocument();
  });

  it('keeps the identity hidden while the sidebar is collapsed', () => {
    renderSidebar({
      open: false,
      user: { name: 'Ada Lovelace', email: 'ada@example.com' },
    });

    expect(screen.queryByText('Ada Lovelace')).not.toBeInTheDocument();
    expect(screen.queryByText('ada@example.com')).not.toBeInTheDocument();
  });

  it('renders the footer without identity for anonymous sessions', () => {
    renderSidebar({ user: null });

    expect(screen.getByRole('button', { name: 'Log out' })).toBeInTheDocument();
    expect(screen.queryByText(/Signed in as/)).not.toBeInTheDocument();
  });
});
