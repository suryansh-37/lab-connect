import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion as Motion } from 'framer-motion';
import { AlertCircle, RefreshCw, Video } from 'lucide-react';
import { apiFetch } from '../../config/api';
import { staggerContainer } from '../../lib/motion';
import { isSessionLive, isTemporarySession, sortSessionsByLive } from '../../lib/sessions';
import MeetingCard from '../MeetingCard';
import Alert from '../ui/Alert';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import Card from '../ui/Card';
import EmptyState from '../ui/EmptyState';
import PageHeader from '../ui/PageHeader';
import Skeleton from '../ui/Skeleton';

const POLL_INTERVAL_MS = 10000;

const MeetingsView = ({ onOpenRoom }) => {
  const [meetings, setMeetings] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchMeetings = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setIsLoading(true);
      setError('');
    }
    try {
      const res = await apiFetch('/api/sessions');
      if (!res.ok) throw new Error('Failed to load live classes.');
      const data = await res.json();
      const list = Array.isArray(data) ? data : [];
      setMeetings(sortSessionsByLive(list.filter((session) => !isTemporarySession(session))));
      if (silent) setError('');
    } catch (err) {
      console.error('Failed to fetch live classes:', err);
      if (!silent) setError('Unable to load live classes right now.');
    } finally {
      if (!silent) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMeetings();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchMeetings({ silent: true });
      }
    }, POLL_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [fetchMeetings]);

  const liveCount = useMemo(
    () => meetings.filter((meeting) => isSessionLive(meeting)).length,
    [meetings]
  );

  return (
    <Motion.div variants={staggerContainer} initial="hidden" animate="show">
      <PageHeader
        eyebrow="Schedule"
        title="Live Classes"
        subtitle="Join scheduled and live sessions hosted by your instructors. This list updates automatically."
        actions={
          <div className="meetings-refresh-meta">
            {liveCount > 0 && (
              <Badge tone="success" dot>
                {liveCount} live now
              </Badge>
            )}
            <span className="meetings-refresh-note">Auto-refreshing</span>
          </div>
        }
      />

      {error && (
        <Alert tone="danger" icon={<AlertCircle size={16} />} className="screen-alert">
          <div className="calendar-alert">
            <span>{error}</span>
            <Button
              variant="secondary"
              size="sm"
              iconLeft={<RefreshCw size={14} />}
              onClick={() => fetchMeetings()}
            >
              Try again
            </Button>
          </div>
        </Alert>
      )}

      {isLoading ? (
        <div className="meeting-list" aria-hidden="true">
          {[0, 1].map((item) => (
            <Card className="meeting-card" key={item}>
              <div className="meeting-card__body">
                <Skeleton width="55%" height={15} />
                <Skeleton width="40%" height={12} />
              </div>
            </Card>
          ))}
        </div>
      ) : meetings.length === 0 ? (
        <EmptyState
          media={
            <span className="empty-state-icon">
              <Video size={22} />
            </span>
          }
          title="No live classes scheduled"
          description="When your instructor starts or schedules a live session, it will appear here automatically with a built-in video room."
        />
      ) : (
        <Motion.div className="meeting-list" variants={staggerContainer} initial="hidden" animate="show">
          {meetings.map((meeting) => (
            <MeetingCard
              key={meeting._id || meeting.id}
              meeting={meeting}
              role="Student"
              onJoin={onOpenRoom ? (item) => onOpenRoom('video', item.link) : undefined}
            />
          ))}
        </Motion.div>
      )}
    </Motion.div>
  );
};

export default MeetingsView;
