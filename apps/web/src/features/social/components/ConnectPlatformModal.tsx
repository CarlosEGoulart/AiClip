import { useState, useEffect, useRef, useCallback } from 'react';
import type { Platform } from '../types';
import { Video as YouTubeIcon, Camera as InstagramIcon, Smartphone as TikTokIcon } from 'lucide-react';
import '../design-tokens.css';

interface ConnectPlatformModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConnect: (platform: Platform) => void;
  loading?: boolean;
  error?: string | null;
}

const platformIcons: Record<Platform, React.ComponentType<{ size?: number; strokeWidth?: number }>> = {
  youtube: YouTubeIcon,
  instagram: InstagramIcon,
  tiktok: TikTokIcon,
};

const platforms: { id: Platform; label: string; description: string }[] = [
  {
    id: 'youtube',
    label: 'YouTube',
    description: 'Publish videos to your YouTube channel',
  },
  {
    id: 'instagram',
    label: 'Instagram',
    description: 'Publish reels and posts to Instagram',
  },
  {
    id: 'tiktok',
    label: 'TikTok',
    description: 'Publish videos to your TikTok account',
  },
];

export function ConnectPlatformModal({
  isOpen,
  onClose,
  onConnect,
  loading = false,
  error = null,
}: ConnectPlatformModalProps) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const modalRef = useRef<HTMLDivElement>(null);
  const previousActiveElement = useRef<HTMLElement | null>(null);
  const platformButtonRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const focusableElements = useCallback(() => {
    if (!modalRef.current) return [];
    const elements: HTMLElement[] = [];
    if (closeButtonRef.current) elements.push(closeButtonRef.current);
    platformButtonRefs.current.forEach((btn) => {
      if (btn) elements.push(btn);
    });
    return elements;
  }, []);

  const focusElement = useCallback((index: number) => {
    const elements = focusableElements();
    if (elements[index]) {
      elements[index].focus();
    }
  }, [focusableElements]);

  useEffect(() => {
    if (isOpen) {
      previousActiveElement.current = document.activeElement as HTMLElement;
      document.body.style.overflow = 'hidden';
      setTimeout(() => {
        const firstPlatformButton = platformButtonRefs.current[0];
        firstPlatformButton?.focus();
        setSelectedIndex(0);
      }, 0);
    } else {
      document.body.style.overflow = '';
      previousActiveElement.current?.focus();
    }

    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }

      const elements = focusableElements();
      if (elements.length === 0) return;
      const currentIndex = elements.findIndex((el) => el === document.activeElement);

      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        const nextIndex = (currentIndex + 1) % elements.length;
        setSelectedIndex((prev) => (prev + 1) % platforms.length);
        focusElement(nextIndex);
        return;
      }

      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        const prevIndex = (currentIndex - 1 + elements.length) % elements.length;
        setSelectedIndex((prev) => (prev - 1 + platforms.length) % platforms.length);
        focusElement(prevIndex);
        return;
      }

      if (e.key === 'Enter' || e.key === ' ') {
        const activeElement = document.activeElement;
        const isPlatformButton = platformButtonRefs.current.some((btn) => btn === activeElement);
        if (isPlatformButton && !loading) {
          e.preventDefault();
          const platform = platforms[selectedIndex];
          onConnect(platform.id);
        }
        return;
      }

      if (e.key === 'Tab') {
        if (elements.length <= 1) return;

        const currentIndex = elements.findIndex((el) => el === document.activeElement);
        if (currentIndex === -1) return;

        if (e.shiftKey) {
          e.preventDefault();
          const prevIndex = currentIndex === 0 ? elements.length - 1 : currentIndex - 1;
          elements[prevIndex].focus();
        } else {
          e.preventDefault();
          const nextIndex = currentIndex === elements.length - 1 ? 0 : currentIndex + 1;
          elements[nextIndex].focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, selectedIndex, loading, onClose, onConnect, focusableElements, focusElement]);

  if (!isOpen) return null;

  return (
    <div
      className="connect-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div
        ref={modalRef}
        tabIndex={-1}
        className="connect-modal"
      >
        <div className="connect-modal-header">
          <h2 id="modal-title" className="connect-modal-title">
            Connect Social Account
          </h2>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            className="connect-modal-close"
            aria-label="Close modal"
          >
            <svg className="connect-modal-close-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {error && (
          <div className="connect-modal-error" role="alert">
            {error}
          </div>
        )}

        <p className="connect-modal-description">
          Choose a platform to connect. You'll be redirected to authorize the connection.
        </p>

        <div className="platform-grid" role="group" aria-label="Platform selection">
          {platforms.map((platform, index) => {
            const Icon = platformIcons[platform.id];
            return (
              <button
                ref={(el) => { platformButtonRefs.current[index] = el; }}
                key={platform.id}
                type="button"
                onClick={() => !loading && onConnect(platform.id)}
                disabled={loading}
                className={`platform-button ${selectedIndex === index ? 'selected' : ''}`}
                aria-selected={selectedIndex === index}
                aria-label={`Connect ${platform.label}`}
              >
                <div className="platform-icon" aria-hidden="true">
                  <Icon size={24} strokeWidth={2} />
                </div>
                <h3 className="platform-name">{platform.label}</h3>
                <p className="platform-description">{platform.description}</p>
                <div className="platform-selected-indicator" aria-hidden="true" />
              </button>
            );
          })}
        </div>

        {loading && (
          <div className="connect-modal-loading" role="status" aria-live="polite">
            <div className="spinner" aria-hidden="true" />
            <span>Connecting…</span>
          </div>
        )}
      </div>
    </div>
  );
}
