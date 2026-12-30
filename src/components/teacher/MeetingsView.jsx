import React, { useEffect, useMemo, useState } from 'react';
import { motion as Motion } from 'framer-motion';
import { AlertCircle, CalendarDays, CalendarPlus, RefreshCw, Video, Zap } from 'lucide-react';
import { apiFetch } from '../../config/api';
import { staggerContainer } from '../../lib/motion';
import { isTemporarySession, sortSessionsByLive } from '../../lib/sessions';
import MeetingCard from '../MeetingCard';
import Alert from '../ui/Alert';
import Button from '../ui/Button';
import Card from '../ui/Card';
import { useConfirm } from '../../context/ConfirmContext';
import EmptyState from '../ui/EmptyState';
import { Field, Input, Select } from '../ui/Field';
import PageHeader from '../ui/PageHeader';

const EMPTY_MEETING = {
  title: '',
  classGroup: 'General',
  date: '',
  time: '',
  link: '',
};

const DEFAULT_GROUPS = [
  'General',
  'Bio 101 - Group A',
  'Bio 101 - Group B',
  'Chem 201 - Advanced',
];

const MeetingsView = ({ onOpenRoom }) => {
  const confirm = useConfirm();
  const [meetings, setMeetings] = useState([]);
  const [newMeeting, setNewMeeting] = useState(EMPTY_MEETING);
  const [scheduleMode, setScheduleMode] = useState('now');
  const [editingId, setEditingId] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isFetching, setIsFetching] = useState(true);
  const [deletingId, setDeletingId] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const fetchMeetings = async () => {
    setIsFetching(true);
    setErrorMsg('');
    try {
      const res = await apiFetch('/api/sessions');
      if (!res.ok) throw new Error('Failed to synchronize active sessions.');
      const data = await res.json();
      setMeetings(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to fetch sessions:', err);
      setErrorMsg('Failed to synchronize active sessions from the server.');
    } finally {
      setIsFetching(false);
    }
  };

  useEffect(() => {
    fetchMeetings();
  }, []);

  const liveMeetings = useMemo(
    () => sortSessionsByLive(meetings.filter((meeting) => !isTemporarySession(meeting))),
    [meetings]
  );

  const classGroups = useMemo(
    () => Array.from(new Set([...DEFAULT_GROUPS, ...liveMeetings.map((m) => m.classGroup).filter(Boolean)])),
    [liveMeetings]
  );

  const resetForm = () => {
    setNewMeeting(EMPTY_MEETING);
    setEditingId(null);
    setScheduleMode('now');
  };

  const handleEdit = (meeting) => {
    setEditingId(meeting._id);
    setScheduleMode('later');
    setNewMeeting({
      title: meeting.title || '',
      classGroup: meeting.classGroup || 'General',
      date: meeting.date || '',
      time: meeting.time || '',
      link: meeting.link || '',
    });
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleSave = async (event) => {
    event.preventDefault();
    if (!newMeeting.title.trim()) {
      setErrorMsg('A meeting title is required.');
      return;
    }
    if (scheduleMode === 'later' && (!newMeeting.date || !newMeeting.time)) {
      setErrorMsg('Choose a date and time, or switch to "Start live now".');
      return;
    }
    setIsLoading(true);
    setErrorMsg('');

    const payload = {
      ...newMeeting,
      date: scheduleMode === 'now' ? '' : newMeeting.date,
      time: scheduleMode === 'now' ? '' : newMeeting.time,
    };

    try {
      let savedSession = null;
      if (editingId) {
        const res = await apiFetch(`/api/sessions/${editingId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.message || 'Failed to update the meeting.');
        }
        savedSession = await res.json().catch(() => null);
      } else {
        const res = await apiFetch('/api/sessions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.message || 'Failed to schedule the meeting.');
        }
        savedSession = await res.json().catch(() => null);
      }
      await fetchMeetings();
      resetForm();
      if (scheduleMode === 'now' && savedSession?.link && onOpenRoom) {
        onOpenRoom('video', savedSession.link);
      }
    } catch (err) {
      console.error('Failed to save meeting:', err);
      setErrorMsg(err.message || 'Failed to communicate session to the server.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async (meeting) => {
    const confirmed = await confirm({
      title: 'Delete meeting?',
      message: `"${meeting.title}" will be removed. Students will no longer see this session.`,
      confirmLabel: 'Delete meeting',
      cancelLabel: 'Cancel',
      tone: 'danger',
    });
    if (!confirmed) return;

    setDeletingId(meeting._id);
    setErrorMsg('');
    try {
      const res = await apiFetch(`/api/sessions/${meeting._id}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Could not delete the meeting.');
      setMeetings((prev) => prev.filter((item) => item._id !== meeting._id));
      if (editingId === meeting._id) resetForm();
    } catch (err) {
      console.error('Failed to delete meeting:', err);
      setErrorMsg('Could not delete the meeting from the database.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <Motion.div variants={staggerContainer} initial="hidden" animate="show">
      <PageHeader
        eyebrow="Classroom"
        title="Live Classroom Meetings"
        subtitle="Start or schedule live class sessions with a built-in video room. Students see them in Live Classes and get a live notification when you start. For OTP-gated ad-hoc rooms, use Temp Lab."
      />

      {errorMsg && (
        <Alert
          tone="danger"
          icon={<AlertCircle size={16} />}
          className="screen-alert"
        >
          <div className="calendar-alert">
            <span>{errorMsg}</span>
            {isFetching === false && (
              <Button
                variant="secondary"
                size="sm"
                iconLeft={<RefreshCw size={14} />}
                onClick={fetchMeetings}
              >
                Retry
              </Button>
            )}
          </div>
        </Alert>
      )}

      <div className="workspace-grid">
        <Card className="panel-card">
          <div className="panel-card__head">
            <h2>{editingId ? 'Edit meeting' : 'Start a live meeting'}</h2>
            <p>
              {editingId
                ? 'Update the details below, then save your changes.'
                : 'Start a room right now, or schedule it for a later date and time. A Jitsi video room is created automatically.'}
            </p>
          </div>

          <form className="form-stack" onSubmit={handleSave}>
            <Field label="Title" htmlFor="meeting-title">
              <Input
                id="meeting-title"
                type="text"
                placeholder="e.g. Physics Q&A Review"
                value={newMeeting.title}
                onChange={(event) =>
                  setNewMeeting((prev) => ({ ...prev, title: event.target.value }))
                }
                required
              />
            </Field>

            <Field label="Class group" htmlFor="meeting-group">
              <Select
                id="meeting-group"
                value={newMeeting.classGroup}
                onChange={(event) =>
                  setNewMeeting((prev) => ({ ...prev, classGroup: event.target.value }))
                }
              >
                {classGroups.map((group) => (
                  <option key={group} value={group}>
                    {group === 'General' ? 'Global / General' : group}
                  </option>
                ))}
              </Select>
            </Field>

            <div className="meeting-mode" role="group" aria-label="Meeting timing">
              <button
                type="button"
                className={`meeting-mode__option${scheduleMode === 'now' ? ' is-active' : ''}`}
                aria-pressed={scheduleMode === 'now'}
                onClick={() => setScheduleMode('now')}
              >
                <Zap size={16} />
                <span>
                  <strong>Start live now</strong>
                  <small>Open a room immediately — no date or time needed</small>
                </span>
              </button>
              <button
                type="button"
                className={`meeting-mode__option${scheduleMode === 'later' ? ' is-active' : ''}`}
                aria-pressed={scheduleMode === 'later'}
                onClick={() => setScheduleMode('later')}
              >
                <CalendarDays size={16} />
                <span>
                  <strong>Schedule for later</strong>
                  <small>Pick a date and time for the session</small>
                </span>
              </button>
            </div>

            {scheduleMode === 'later' ? (
              <div className="form-row">
                <Field label="Date" htmlFor="meeting-date">
                  <Input
                    id="meeting-date"
                    type="date"
                    value={newMeeting.date}
                    onChange={(event) =>
                      setNewMeeting((prev) => ({ ...prev, date: event.target.value }))
                    }
                    required
                  />
                </Field>
                <Field label="Time" htmlFor="meeting-time">
                  <Input
                    id="meeting-time"
                    type="time"
                    value={newMeeting.time}
                    onChange={(event) =>
                      setNewMeeting((prev) => ({ ...prev, time: event.target.value }))
                    }
                    required
                  />
                </Field>
              </div>
            ) : (
              <p className="meeting-mode__hint">
                The session will be dated and timed automatically when you start it.
              </p>
            )}

            <Field
              label="Meeting link"
              htmlFor="meeting-link"
              optional
              hint="Leave blank to auto-create a Jitsi room. Paste a custom link (Google Meet, Zoom, etc.) only if you prefer an external provider."
            >
              <Input
                id="meeting-link"
                type="url"
                placeholder="Auto-generated Jitsi room"
                value={newMeeting.link}
                onChange={(event) =>
                  setNewMeeting((prev) => ({ ...prev, link: event.target.value }))
                }
              />
            </Field>

            <div className="meeting-form-actions">
              {editingId && (
                <Button variant="ghost" onClick={resetForm}>
                  Cancel
                </Button>
              )}
              <Button
                type="submit"
                variant="primary"
                loading={isLoading}
                iconLeft={
                  !isLoading ? (
                    scheduleMode === 'now' && !editingId ? (
                      <Zap size={16} />
                    ) : (
                      <CalendarPlus size={16} />
                    )
                  ) : null
                }
              >
                {isLoading
                  ? 'Saving...'
                  : editingId
                    ? 'Update meeting'
                    : scheduleMode === 'now'
                      ? 'Start live now'
                      : 'Schedule meeting'}
              </Button>
            </div>
          </form>
        </Card>

        <section className="workspace-col" aria-labelledby="live-meetings-title">
          <div className="ui-section-head">
            <h2 className="ui-section-title" id="live-meetings-title">
              Upcoming sessions
            </h2>
            <span className="ui-muted meeting-count">
              {liveMeetings.length} {liveMeetings.length === 1 ? 'session' : 'sessions'}
            </span>
          </div>

          {isFetching ? (
            <div className="meeting-list" aria-hidden="true">
              {[0, 1].map((item) => (
                <Card className="meeting-card" key={item}>
                  <div className="meeting-card__main">
                    <span className="ui-skeleton meeting-card__icon" />
                    <div className="meeting-card__body">
                      <span className="ui-skeleton" style={{ width: '55%', height: 15 }} />
                      <span className="ui-skeleton" style={{ width: '40%', height: 12 }} />
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          ) : liveMeetings.length === 0 ? (
            <EmptyState
              media={
                <span className="empty-state-icon">
                  <Video size={22} />
                </span>
              }
              title="No live meetings scheduled"
              description="Use the form to schedule your next live class session. Students will see it instantly."
            />
          ) : (
            <Motion.div
              className="meeting-list"
              variants={staggerContainer}
              initial="hidden"
              animate="show"
            >
              {liveMeetings.map((meeting) => (
                <MeetingCard
                  key={meeting._id}
                  meeting={meeting}
                  role="Teacher"
                  onJoin={onOpenRoom ? (item) => onOpenRoom('video', item.link) : undefined}
                  onEdit={handleEdit}
                  onDelete={handleDelete}
                  isDeleting={deletingId === meeting._id}
                />
              ))}
            </Motion.div>
          )}
        </section>
      </div>
    </Motion.div>
  );
};

export default MeetingsView;
