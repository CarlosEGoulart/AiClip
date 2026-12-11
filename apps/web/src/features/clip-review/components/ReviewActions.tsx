import React, { useState, useRef, useEffect } from 'react';
import type { ClipReviewStatus } from '../types';

interface ReviewActionsProps {
  currentStatus: ClipReviewStatus;
  onStatusChange: (status: Exclude<ClipReviewStatus, 'pending'>) => void;
  disabled?: boolean;
}

const statusInfo: Record<Exclude<ClipReviewStatus, 'pending'>, { label: string; className: string }> = {
  approved: { label: 'Approve', className: 'btn btn-primary review-confirm-button--approved' },
  rejected: { label: 'Reject', className: 'btn btn-danger review-confirm-button--rejected' },
  needs_changes: { label: 'Needs Changes', className: 'btn btn-primary review-confirm-button--needs-changes' },
};

const statusIcons: Record<Exclude<ClipReviewStatus, 'pending'>, React.ReactNode> = {
  approved: (
    <svg className="review-action-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
    </svg>
  ),
  rejected: (
    <svg className="review-action-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
    </svg>
  ),
  needs_changes: (
    <svg className="review-action-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
    </svg>
  ),
};

const actions: Array<{ status: Exclude<ClipReviewStatus, 'pending'>; label: string }> = [
  { status: 'approved', label: 'Approve' },
  { status: 'rejected', label: 'Reject' },
  { status: 'needs_changes', label: 'Needs Changes' },
];

export const ReviewActions: React.FC<ReviewActionsProps> = ({
  currentStatus,
  onStatusChange,
  disabled = false,
}) => {
  const [openDialog, setOpenDialog] = useState<Exclude<ClipReviewStatus, 'pending'> | null>(null);
  const [loading, setLoading] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const dialogRef = useRef<HTMLDialogElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const handleOpenDialog = (status: Exclude<ClipReviewStatus, 'pending'>) => {
    if (disabled || loading) return;
    previousFocusRef.current = document.activeElement as HTMLElement;
    setOpenDialog(status);
  };

  const handleCloseDialog = () => {
    setOpenDialog(null);
    previousFocusRef.current?.focus();
  };

  const handleConfirm = async (status: Exclude<ClipReviewStatus, 'pending'>) => {
    setLoading(true);
    try {
      await onStatusChange(status);
      setAnnouncement(`Clip ${status}`);
    } catch {
      setAnnouncement(`Failed to ${status} clip`);
    } finally {
      setLoading(false);
      setOpenDialog(null);
      previousFocusRef.current?.focus();
    }
  };

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !openDialog) return;

    const focusableElements = dialog.querySelectorAll<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    const firstElement = focusableElements[0];
    const lastElement = focusableElements[focusableElements.length - 1];

    const handleTab = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;

      if (e.shiftKey) {
        if (document.activeElement === firstElement) {
          e.preventDefault();
          lastElement?.focus();
        }
      } else {
        if (document.activeElement === lastElement) {
          e.preventDefault();
          firstElement?.focus();
        }
      }
    };

    dialog.addEventListener('keydown', handleTab);
    firstElement?.focus();

    return () => {
      dialog.removeEventListener('keydown', handleTab);
    };
  }, [openDialog]);

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && openDialog) {
        handleCloseDialog();
      }
    };

    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [openDialog]);

  return (
    <div className="review-actions-group" role="group" aria-label="Review actions">
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {announcement}
      </div>

      {actions.map((action) => {
        const isActive = currentStatus === action.status;
        // Terminal states (approved/rejected/needs_changes) reject further
        // transitions server-side (422); disable all buttons to prevent
        // the user from triggering an unavoidable error (test-plan TC-E2E-08).
        const isTerminal = currentStatus !== 'pending';

        return (
          <button
            key={action.status}
            onClick={() => handleOpenDialog(action.status)}
            disabled={disabled || loading || isTerminal}
            className={`btn btn-ghost review-action-button ${isActive ? 'review-action-button--active' : ''}`}
            aria-label={`${action.label} clip`}
            aria-pressed={isActive}

          >
            {loading && openDialog === action.status ? (
              <span className="spinner review-action-spinner" aria-hidden="true" />
            ) : (
              statusIcons[action.status]
            )}
            {action.label}
          </button>
        );
      })}

      {openDialog && (
        <dialog
          ref={dialogRef}
          className="review-confirmation-overlay"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="dialog-title"
          aria-describedby="dialog-description"
          open
        >
          <div className="review-confirmation-dialog">
            <h2 id="dialog-title" className="review-confirmation-title">
              Confirm {openDialog.charAt(0).toUpperCase() + openDialog.slice(1).replace('_', ' ')}
            </h2>
            <p id="dialog-description" className="review-confirmation-description">
              Are you sure you want to mark this clip as <strong>{openDialog.replace('_', ' ')}</strong>?
              {openDialog !== 'approved' && (
                <span className="review-confirmation-warning">
                  Feedback will be required (minimum 10 characters).
                </span>
              )}
            </p>
            <div className="review-confirmation-actions">
              <button
                onClick={handleCloseDialog}
                disabled={loading}
                className="btn btn-secondary"
              >
                Cancel
              </button>
              <button
                onClick={() => handleConfirm(openDialog)}
                disabled={loading}
                className={statusInfo[openDialog].className}
              >
                {loading ? 'Processing…' : `Confirm ${openDialog.charAt(0).toUpperCase() + openDialog.slice(1).replace('_', ' ')}`}
              </button>
            </div>
          </div>
        </dialog>
      )}
    </div>
  );
};