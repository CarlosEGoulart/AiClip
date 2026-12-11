import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { PublishList } from './PublishList';
import type { SocialPublish } from '../types';

const mockPublishes: SocialPublish[] = [
  {
    id: 1,
    platform: 'youtube',
    platform_label: 'YouTube',
    status: 'pending',
    campaign_id: null,
    external_video_id: null,
    video_url: null,
    title: 'Clip 1',
    description: null,
    error_message: null,
    created_at: '2026-10-26T10:00:00.000000Z',
    updated_at: '2026-10-26T10:00:00.000000Z',
  },
  {
    id: 2,
    platform: 'youtube',
    platform_label: 'YouTube',
    status: 'published',
    campaign_id: 5,
    external_video_id: 'abc123',
    video_url: 'https://youtu.be/abc123',
    title: 'Clip 2',
    description: null,
    error_message: null,
    created_at: '2026-10-26T11:00:00.000000Z',
    updated_at: '2026-10-26T11:00:00.000000Z',
  },
];

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn());
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('PublishList', () => {
  it('renders loading skeletons in the system dashboard shell', () => {
    const { container } = render(<PublishList publishes={[]} loading={true} />);
    const skeletons = document.querySelectorAll('.publish-skeleton');
    expect(skeletons).toHaveLength(3);
    expect(container.querySelector('section.dashboard.publish-dashboard')).toBeInTheDocument();
    expect(container.querySelector('.dashboard-header .dashboard-title')).toHaveTextContent(
      'Publishes',
    );
    expect(container.querySelector('.publish-page')).not.toBeInTheDocument();
  });

  it('renders empty state with the global empty-state classes', () => {
    const { container } = render(<PublishList publishes={[]} loading={false} />);
    expect(screen.getByText('No publishes yet')).toBeInTheDocument();
    expect(container.querySelector('.empty-state')).toBeInTheDocument();
    expect(container.querySelector('.empty-state-title')).toHaveTextContent('No publishes yet');
    expect(container.querySelector('.empty-state-text')).toBeInTheDocument();
  });

  it('renders list of cards', () => {
    render(<PublishList publishes={mockPublishes} loading={false} />);
    expect(screen.getByText('Clip 1')).toBeInTheDocument();
    expect(screen.getByText('Clip 2')).toBeInTheDocument();
  });

  it('renders campaign badge for publishes with campaign_id', () => {
    render(<PublishList publishes={mockPublishes} loading={false} />);
    expect(screen.getByText('Campaign')).toBeInTheDocument();
  });
});
