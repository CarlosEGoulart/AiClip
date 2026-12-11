import type { SocialConnection } from '../types';
import { SocialConnectionCard } from './SocialConnectionCard';

interface SocialConnectionListProps {
  connections: SocialConnection[];
  loading: boolean;
  onDisconnect: (id: number) => void;
  onReconnect: (platform: string) => void;
  onConnect: () => void;
  onRetry: (id: number) => void;
  disconnectPending?: Record<number, boolean>;
  reconnectPending?: Record<string, boolean>;
  retryPending?: Record<number, boolean>;
}

function SkeletonCard() {
  const skeletonBar = (height: number, width: string) => ({
    height: `${height}px`,
    width,
    background: 'var(--color-surface-strong)',
    borderRadius: 'var(--radius-control)',
  });

  return (
    <article className="connection-card connection-card--skeleton">
      <div className="card-avatar" style={{ background: 'var(--color-surface-strong)' }} />
      <div className="card-content">
        <div className="card-header">
          <div className="card-info">
            <div style={skeletonBar(24, '60%')} />
            <div style={{ ...skeletonBar(14, '40%'), marginTop: '4px' }} />
          </div>
          <div className="card-status" style={{ background: 'var(--color-surface-strong)' }} />
        </div>
        <div style={skeletonBar(40, '100%')} />
        <div style={skeletonBar(36, '50%')} />
      </div>
    </article>
  );
}

function EmptyState({ onConnect }: { onConnect: () => void }) {
  return (
    <div className="empty-state">
      <div className="connections-empty-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M18.364 5.636l-3.536 3.536m0 5.656l3.536 3.536M9.172 9.172L5.636 5.636m3.536 9.192l-3.536 3.536M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-5 0a4 4 0 11-8 0 4 4 0 018 0z" />
        </svg>
      </div>
      <h2 className="empty-state-title">No connections yet</h2>
      <button
        type="button"
        onClick={onConnect}
        className="btn btn-primary"
      >
        Connect account
      </button>
    </div>
  );
}

export function SocialConnectionList({
  connections,
  loading,
  onDisconnect,
  onReconnect,
  onConnect,
  onRetry,
  disconnectPending = {},
  reconnectPending = {},
  retryPending = {},
}: SocialConnectionListProps) {
  if (loading) {
    return (
      <div className="connections-list" role="status" aria-label="Loading connections">
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  if (connections.length === 0) {
    return <EmptyState onConnect={onConnect} />;
  }

  return (
    <div className="connections-list">
      {connections.map((connection) => (
        <SocialConnectionCard
          key={connection.id}
          connection={connection}
          onDisconnect={onDisconnect}
          onReconnect={onReconnect}
          onRetry={onRetry}
          disconnectPending={disconnectPending[connection.id]}
          reconnectPending={reconnectPending[connection.platform]}
          retryPending={retryPending[connection.id]}
        />
      ))}
    </div>
  );
}