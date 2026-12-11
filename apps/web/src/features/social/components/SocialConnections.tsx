import { useEffect, useState, useCallback } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { SocialConnectionList } from './SocialConnectionList';
import { ConnectPlatformModal } from './ConnectPlatformModal';
import { useSocialConnections, useConnectPlatform, useDisconnectConnection } from '../hooks';
import { toast } from 'sonner';

export function SocialConnections() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const [showConnectModal, setShowConnectModal] = useState(false);
  const [disconnectPending, setDisconnectPending] = useState<Record<number, boolean>>({});
  const [reconnectPending, setReconnectPending] = useState<Record<string, boolean>>({});
  const [retryPending, setRetryPending] = useState<Record<number, boolean>>({});

  const {
    connections,
    loading,
    error,
    fetchConnections,
    clearErrors: clearFetchErrors,
  } = useSocialConnections();

  const { connect, isPending: connectPending, error: connectError, clearErrors: clearConnectErrors } = useConnectPlatform();

  const { disconnect, isPending: _disconnectLoading, error: disconnectError, clearErrors: clearDisconnectErrors } = useDisconnectConnection();

  // Handle URL parameters for callback results
  useEffect(() => {
    const connected = searchParams.get('connected');
    const errorParam = searchParams.get('error');

    if (connected) {
      const platformLabel = connected === 'youtube' ? 'YouTube'
        : connected.charAt(0).toUpperCase() + connected.slice(1);
      toast.success(`${platformLabel} connected successfully!`);
      setSearchParams({}, { replace: true });
      fetchConnections();
    }

    if (errorParam) {
      const errorMessages: Record<string, string> = {
        invalid_platform: 'Invalid platform selected',
        missing_parameters: 'Missing required parameters',
        invalid_state: 'Invalid or expired authorization state. Please try again.',
        callback_failed: 'Failed to complete authorization. Please try again.',
      };
      toast.error(errorMessages[errorParam] || 'An error occurred during connection');
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, fetchConnections, setSearchParams]);

  // Fetch connections on mount
  useEffect(() => {
    fetchConnections();
  }, [fetchConnections]);

  const handleConnectClick = useCallback(() => {
    setShowConnectModal(true);
  }, []);

  const handleConnect = useCallback(async (platform: string) => {
    clearConnectErrors();
    const result = await connect(platform);
    if (result) {
      // Redirect to OAuth provider
      window.location.href = result.authorization_url;
    }
  }, [connect, clearConnectErrors]);

  const handleDisconnect = useCallback(async (id: number) => {
    setDisconnectPending((prev) => ({ ...prev, [id]: true }));
    clearDisconnectErrors();

    const success = await disconnect(id);
    if (success) {
      toast.success('Disconnected successfully');
      fetchConnections();
    } else if (disconnectError) {
      toast.error(disconnectError);
    }
    setDisconnectPending((prev) => ({ ...prev, [id]: false }));
  }, [disconnect, disconnectError, fetchConnections, clearDisconnectErrors]);

  const handleReconnect = useCallback(async (platform: string) => {
    setReconnectPending((prev) => ({ ...prev, [platform]: true }));
    clearConnectErrors();

    const result = await connect(platform);
    if (result) {
      window.location.href = result.authorization_url;
    } else if (connectError) {
      toast.error(connectError);
    }
    setReconnectPending((prev) => ({ ...prev, [platform]: false }));
  }, [connect, connectError, clearConnectErrors]);

  const handleRetry = useCallback(async (id: number) => {
    setRetryPending((prev) => ({ ...prev, [id]: true }));
    clearFetchErrors();

    // For retry, we need to reconnect the same platform
    const connection = connections.find((c) => c.id === id);
    if (connection) {
      const result = await connect(connection.platform);
      if (result) {
        window.location.href = result.authorization_url;
      } else if (connectError) {
        toast.error(connectError);
      }
    }
    setRetryPending((prev) => ({ ...prev, [id]: false }));
  }, [connections, connect, connectError, clearFetchErrors]);

  return (
    <section className="dashboard social-connections" aria-label="Social Connections">
      <header className="dashboard-header">
        <h1 className="dashboard-title">Social Connections</h1>
        <button
          type="button"
          className="project-back"
          onClick={() => navigate('/projects')}
          aria-label="Back to projects"
        >
          <span aria-hidden="true">←</span> Back to projects
        </button>
      </header>

      {error && (
        <div className="alert alert--error" role="alert">
          {error}
        </div>
      )}

      <SocialConnectionList
        connections={connections}
        loading={loading}
        onDisconnect={handleDisconnect}
        onReconnect={handleReconnect}
        onConnect={handleConnectClick}
        onRetry={handleRetry}
        disconnectPending={disconnectPending}
        reconnectPending={reconnectPending}
        retryPending={retryPending}
      />

      <ConnectPlatformModal
        isOpen={showConnectModal}
        onClose={() => setShowConnectModal(false)}
        onConnect={handleConnect}
        loading={connectPending}
        error={connectError}
      />
    </section>
  );
}
