import React, { useState, useEffect, useCallback } from 'react';
import type { ClipReviewStatus } from '../types';
import type { PublishClipRequest } from '../../social-publish/types';
import { useClipReviews, useUpdateClipReviewStatus, useSubmitClipReviewFeedback } from '../hooks';
import { VideoPlayer } from './VideoPlayer';
import { ReviewActions } from './ReviewActions';
import { FeedbackForm } from './FeedbackForm';
import { PublishClipDialog } from '../../social-publish/components/PublishClipDialog';
import { usePublishClip } from '../../social-publish/hooks';
import { useSocialConnections } from '../../social/hooks';
import '../design-tokens.css';

/*
 * Deep-linking uses the native History API because the production tree has no
 * client-side router: react-router hooks throw outside a Router context and
 * crash the embedded review section on mount (plan Phase 7.5).
 */

function readClipReviewIdParam(): number | null {
  const param = new URLSearchParams(window.location.search).get('clipReviewId');
  if (!param) {
    return null;
  }
  const id = Number.parseInt(param, 10);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function writeClipReviewIdParam(clipReviewId: number): void {
  // replace (not push): the browser Back button keeps leaving the project
  // instead of stepping through clip selections.
  const url = new URL(window.location.href);
  url.searchParams.set('clipReviewId', String(clipReviewId));
  window.history.replaceState(window.history.state, '', url);
}

const statusClasses: Record<string, string> = {
  pending: 'review-sidebar-item-status--pending',
  approved: 'review-sidebar-item-status--approved',
  rejected: 'review-sidebar-item-status--rejected',
  needs_changes: 'review-sidebar-item-status--needs_changes',
};

const statusLabels: Record<string, string> = {
  pending: 'Pending',
  approved: 'Approved',
  rejected: 'Rejected',
  needs_changes: 'Needs Changes',
};

interface ReviewPageProps {
  projectId: number;
}

export const ReviewPage: React.FC<ReviewPageProps> = ({
  projectId,
}) => {
  const [selectedClipReviewId, setSelectedClipReviewId] = useState<number | null>(null);
  const [hasUnsavedFeedback, setHasUnsavedFeedback] = useState(false);
  const [cachedVideoUrl, setCachedVideoUrl] = useState<string | null>(null);
  const [publishDialogOpen, setPublishDialogOpen] = useState(false);

  const { data: clipReviewsResponse, isLoading, refetch } = useClipReviews(projectId);
  const clipReviews = clipReviewsResponse?.data || [];
  const updateStatusMutation = useUpdateClipReviewStatus();
  const submitFeedbackMutation = useSubmitClipReviewFeedback();
  const { publish, isPending: publishPending, error: publishError } = usePublishClip();
  const { connections } = useSocialConnections();

  const youtubeConnected = connections.some(
    (c) => c.platform === 'youtube' && c.status === 'connected',
  );

  useEffect(() => {
    const clipReviewIdParam = readClipReviewIdParam();
    if (clipReviewIdParam !== null) {
      if (clipReviews.some((clipReview) => clipReview.id === clipReviewIdParam)) {
        setSelectedClipReviewId(clipReviewIdParam);
      }
    } else if (clipReviews.length > 0) {
      const firstPending = clipReviews.find((clipReview) => clipReview.status === 'pending');
      const firstClip = firstPending || clipReviews[0];
      setSelectedClipReviewId(firstClip.id);
      writeClipReviewIdParam(firstClip.id);
    }
  }, [clipReviews]);

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasUnsavedFeedback) {
        e.preventDefault();
        e.returnValue = 'You have unsaved feedback. Are you sure you want to leave?';
        return e.returnValue;
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasUnsavedFeedback]);

  // Memoize video_url per clipReviewId so refetches (which rotate the signed
  // URL) do not change <video src> and trigger a browser video reload / 404.
  useEffect(() => {
    setCachedVideoUrl(selectedClipReview?.video_url || null);
  }, [selectedClipReviewId]);

  const selectedClipReview = clipReviews.find((cr) => cr.id === selectedClipReviewId);
  const selectedIndex = clipReviews.findIndex((cr) => cr.id === selectedClipReviewId);

  const handleStatusChange = useCallback(
    async (status: Exclude<ClipReviewStatus, 'pending'>) => {
      if (!selectedClipReviewId) return;
      await updateStatusMutation.mutateAsync({ clipReviewId: selectedClipReviewId, status });
      refetch();
    },
    [selectedClipReviewId, updateStatusMutation, refetch]
  );

  const handleFeedbackSubmit = useCallback(
    async (feedback: string) => {
      if (!selectedClipReviewId) return;
      await submitFeedbackMutation.mutateAsync({ clipReviewId: selectedClipReviewId, feedback });
      refetch();
    },
    [selectedClipReviewId, submitFeedbackMutation, refetch]
  );

  const handlePublish = useCallback(
    async (body: PublishClipRequest) => {
      if (!selectedClipReviewId) return;
      await publish({
        clip_review_id: selectedClipReviewId,
        platform: body.platform,
        title: body.title,
        description: body.description,
      });
      setPublishDialogOpen(false);
    },
    [selectedClipReviewId, publish]
  );

  const handleNext = useCallback(() => {
    if (selectedIndex < clipReviews.length - 1) {
      const nextClip = clipReviews[selectedIndex + 1];
      setSelectedClipReviewId(nextClip.id);
      writeClipReviewIdParam(nextClip.id);
    }
  }, [selectedIndex, clipReviews]);

  const handlePrevious = useCallback(() => {
    if (selectedIndex > 0) {
      const prevClip = clipReviews[selectedIndex - 1];
      setSelectedClipReviewId(prevClip.id);
      writeClipReviewIdParam(prevClip.id);
    }
  }, [selectedIndex, clipReviews]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeElement = document.activeElement;
      const isInputFocused = activeElement?.tagName === 'INPUT' || activeElement?.tagName === 'TEXTAREA';
      if (isInputFocused) return;

      if (e.key === 'n' || e.key === 'N') {
        handleNext();
      } else if (e.key === 'p' || e.key === 'P') {
        handlePrevious();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [handleNext, handlePrevious]);

  if (isLoading) {
    return (
      <div className="review-loading">
        <div className="review-loading-spinner" aria-label="Loading reviews" role="status" />
      </div>
    );
  }

  return (
    <div className="review-page">
      <a href="#main-content" className="review-skip-link">
        Skip to main content
      </a>
      <main id="main-content" className="review-main">
        <div className="review-layout">
          <div className="review-layout-primary">
            {selectedClipReview ? (
              <>
                <VideoPlayer
                  videoUrl={cachedVideoUrl || selectedClipReview?.video_url}
                  poster={selectedClipReview.thumbnail_url || undefined}
                />

                <div className="review-actions-panel">
                  <ReviewActions
                    currentStatus={selectedClipReview.status}
                    onStatusChange={handleStatusChange}
                    disabled={updateStatusMutation.isPending}
                  />

                  {selectedClipReview.status === 'rejected' || selectedClipReview.status === 'needs_changes' ? (
                    <FeedbackForm
                      clipReviewId={selectedClipReview.id}
                      status={selectedClipReview.status}
                      initialFeedback={selectedClipReview.feedback || ''}
                      onSubmit={handleFeedbackSubmit}
                      disabled={submitFeedbackMutation.isPending}
                      onUnsavedChange={setHasUnsavedFeedback}
                    />
                  ) : selectedClipReview.status === 'approved' ? (
                    <>
                      <div className="review-note">
                        <p className="review-note-text">
                          Feedback is optional for approved clips. You can add feedback after approving if needed.
                        </p>
                      </div>

                      {youtubeConnected && (
                        <button
                          onClick={() => {
                            setPublishDialogOpen(true);
                          }}
                          disabled={publishPending}
                          className="btn btn-primary review-publish-button"
                          aria-label="Publish to YouTube"
                        >
                          {publishPending ? 'Publishing…' : 'Publish to YouTube'}
                        </button>
                      )}
                    </>
                  ) : (
                    <div className="review-note">
                      <p className="review-note-text">
                        Publish to YouTube once this clip is approved.
                      </p>
                    </div>
                  )}

                  {publishError && (
                    <div className="review-alert" role="alert">
                      <p className="review-alert-text">{publishError}</p>
                    </div>
                  )}

                  <PublishClipDialog
                    isOpen={publishDialogOpen}
                    onClose={() => setPublishDialogOpen(false)}
                    onPublish={handlePublish}
                    clipReviewId={selectedClipReviewId ?? 0}
                    loading={publishPending}
                    error={publishError}
                  />

                  <div className="review-metrics">
                    <div className="review-metric">
                      <p className="review-metric-label">Duration</p>
                      <p className="review-metric-value">
                        {Math.floor(selectedClipReview.duration_ms / 60000)}:{String(
                          Math.floor((selectedClipReview.duration_ms % 60000) / 1000),
                        ).padStart(2, '0')}
                      </p>
                    </div>
                    <div className="review-metric">
                      <p className="review-metric-label">Resolution</p>
                      <p className="review-metric-value">
                        {selectedClipReview.width}×{selectedClipReview.height}
                      </p>
                    </div>
                    <div className="review-metric">
                      <p className="review-metric-label">Candidate</p>
                      <p className="review-metric-value">
                        #{selectedClipReview.candidate_index + 1}
                      </p>
                    </div>
                    <div className="review-metric">
                      <p className="review-metric-label">Render Profile</p>
                      <p className="review-metric-value">
                        {selectedClipReview.render_profile_version}
                      </p>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div className="review-empty">
                <p className="review-empty-text">Select a clip to review</p>
              </div>
            )}
          </div>

          <div className="review-layout-secondary">
            <div className="review-sidebar">
              <h2 className="review-sidebar-title">Clips to Review</h2>
              {clipReviews.length === 0 ? (
                <p className="review-list-empty-text">
                  No clips to review yet. Upload a video and render a clip to create candidates.
                </p>
              ) : (
              <ul className="review-sidebar-list" aria-label="Clip review list">
                {clipReviews.map((clipReview, index) => {
                  const statusClass = statusClasses[clipReview.status] || statusClasses.pending;
                  const isSelected = clipReview.id === selectedClipReviewId;

                  return (
                    <li key={clipReview.id}>
                      <button
                        onClick={() => {
                          setSelectedClipReviewId(clipReview.id);
                          writeClipReviewIdParam(clipReview.id);
                        }}
                        className={`review-sidebar-item${isSelected ? ' review-sidebar-item--selected' : ''}`}
                        aria-current={isSelected ? 'true' : 'false'}
                      >
                        <div className="review-sidebar-item-header">
                          <span className="review-sidebar-item-title">
                            Clip {index + 1}
                          </span>
                          <span className={`review-sidebar-item-status ${statusClass}`}>
                            {statusLabels[clipReview.status]}
                          </span>
                        </div>
                        <div className="review-sidebar-item-meta">
                          <span className="review-sidebar-item-number">#{clipReview.candidate_index + 1}</span>
                          <span className="review-sidebar-item-number">{Math.floor(clipReview.duration_ms / 60000)}:{String(Math.floor((clipReview.duration_ms % 60000) / 1000)).padStart(2, '0')}</span>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
