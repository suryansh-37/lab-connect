import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion as Motion } from 'framer-motion';
import {
  AlertCircle,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  RefreshCw,
  Video,
} from 'lucide-react';
import { apiFetch } from '../config/api';
import { staggerContainer, staggerItem } from '../lib/motion';
import { isTemporarySession } from '../lib/sessions';
import Alert from './ui/Alert';
import Badge from './ui/Badge';
import Button from './ui/Button';
import Card from './ui/Card';
import IconButton from './ui/IconButton';
import PageHeader from './ui/PageHeader';

const pad = (value) => String(value).padStart(2, '0');

const toDateKey = (date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

const parseDateValue = (value) => {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }

  const text = String(value).trim();
  if (!text) return null;

  let match = /^(\d{4})-(\d{2})-(\d{2})/.exec(text);
  if (match) {
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  }

  match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text);
  if (match) {
    return new Date(Number(match[3]), Number(match[1]) - 1, Number(match[2]));
  }

  const parsed = new Date(text);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

const CalendarBoard = ({ onOpenMeetings, ctaLabel = 'View meetings' }) => {
  const today = useMemo(() => startOfDay(new Date()), []);
  const todayKey = useMemo(() => toDateKey(today), [today]);

  const [viewDate, setViewDate] = useState(
    () => new Date(today.getFullYear(), today.getMonth(), 1)
  );
  const [selectedKey, setSelectedKey] = useState(todayKey);
  const [assignments, setAssignments] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const loadSchedule = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const [assignmentsRes, sessionsRes] = await Promise.all([
        apiFetch('/api/assignments'),
        apiFetch('/api/sessions'),
      ]);

      if (!assignmentsRes.ok || !sessionsRes.ok) {
        throw new Error('Failed to load schedule data.');
      }

      const [assignmentsData, sessionsData] = await Promise.all([
        assignmentsRes.json(),
        sessionsRes.json(),
      ]);

      setAssignments(Array.isArray(assignmentsData) ? assignmentsData : []);
      setSessions(Array.isArray(sessionsData) ? sessionsData : []);
    } catch (err) {
      console.error('Failed to fetch calendar data:', err);
      setError('Unable to load your calendar right now.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSchedule();
  }, [loadSchedule]);

  const events = useMemo(() => {
    const list = [];

    assignments.forEach((assignment) => {
      const date = parseDateValue(assignment.dueDate);
      if (!date) return;
      list.push({
        id: `assignment-${assignment._id || assignment.id}`,
        type: 'assignment',
        title: assignment.title || 'Untitled assignment',
        meta: assignment.className || assignment.lab || 'General',
        date: startOfDay(date),
        key: toDateKey(date),
      });
    });

    sessions.forEach((session) => {
      if (isTemporarySession(session)) return;
      const date = parseDateValue(session.date);
      if (!date) return;
      list.push({
        id: `meeting-${session._id}`,
        type: 'meeting',
        title: session.title || 'Live class',
        meta: [session.classGroup || 'General', session.time].filter(Boolean).join(' · '),
        date: startOfDay(date),
        key: toDateKey(date),
      });
    });

    return list.sort((a, b) => a.date - b.date || a.title.localeCompare(b.title));
  }, [assignments, sessions]);

  const eventsByDay = useMemo(() => {
    const map = new Map();
    events.forEach((event) => {
      if (!map.has(event.key)) map.set(event.key, []);
      map.get(event.key).push(event);
    });
    return map;
  }, [events]);

  const monthStart = useMemo(
    () => new Date(viewDate.getFullYear(), viewDate.getMonth(), 1),
    [viewDate]
  );
  const daysInMonth = new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 0).getDate();
  const leadingDays = (monthStart.getDay() + 6) % 7;
  const totalCells = Math.ceil((leadingDays + daysInMonth) / 7) * 7;

  const calendarDays = useMemo(
    () =>
      Array.from({ length: totalCells }, (_, index) => {
        const date = new Date(
          viewDate.getFullYear(),
          viewDate.getMonth(),
          1 - leadingDays + index
        );
        const key = toDateKey(date);
        return {
          date,
          key,
          inMonth: date.getMonth() === viewDate.getMonth(),
          isToday: key === todayKey,
          events: eventsByDay.get(key) || [],
        };
      }),
    [viewDate, leadingDays, totalCells, todayKey, eventsByDay]
  );

  const selectedDate = useMemo(
    () => parseDateValue(selectedKey) || today,
    [selectedKey, today]
  );
  const selectedEvents = eventsByDay.get(selectedKey) || [];

  const upcomingEvents = useMemo(
    () => events.filter((event) => event.key >= todayKey && event.key !== selectedKey).slice(0, 5),
    [events, todayKey, selectedKey]
  );

  const monthLabel = viewDate.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
  const selectedLabel = selectedDate.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
  const isViewingTodayMonth =
    viewDate.getFullYear() === today.getFullYear() && viewDate.getMonth() === today.getMonth();

  const shiftMonth = (amount) => {
    setViewDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + amount, 1));
  };

  const goToToday = () => {
    setViewDate(new Date(today.getFullYear(), today.getMonth(), 1));
    setSelectedKey(todayKey);
  };

  const renderEvent = (event) => (
    <div className="calendar-event" key={event.id}>
      <span className={`calendar-event__icon calendar-event__icon--${event.type}`}>
        {event.type === 'assignment' ? <FileText size={15} /> : <Video size={15} />}
      </span>
      <div className="calendar-event__body">
        <strong>{event.title}</strong>
        <span>
          {event.type === 'assignment' ? `Due · ${event.meta}` : event.meta}
        </span>
      </div>
    </div>
  );

  return (
    <Motion.div variants={staggerContainer} initial="hidden" animate="show">
      <PageHeader
        eyebrow="Schedule"
        title="Calendar"
        subtitle="See assignment due dates and live class sessions in one place."
        actions={
          onOpenMeetings ? (
            <Button
              variant="secondary"
              size="sm"
              iconLeft={<CalendarDays size={15} />}
              onClick={onOpenMeetings}
            >
              {ctaLabel}
            </Button>
          ) : null
        }
      />

      {error && (
        <Alert
          tone="danger"
          icon={<AlertCircle size={16} />}
          className="screen-alert"
        >
          <div className="calendar-alert">
            <span>{error}</span>
            <Button
              variant="secondary"
              size="sm"
              iconLeft={<RefreshCw size={14} />}
              onClick={loadSchedule}
            >
              Try again
            </Button>
          </div>
        </Alert>
      )}

      <Motion.div className="calendar-layout" variants={staggerItem}>
        <Card className="calendar-board">
          <div className="calendar-board__toolbar">
            <div className="calendar-board__nav">
              <IconButton
                label="Previous month"
                size="sm"
                onClick={() => shiftMonth(-1)}
              >
                <ChevronLeft size={17} />
              </IconButton>
              <h2 className="calendar-board__month">{monthLabel}</h2>
              <IconButton
                label="Next month"
                size="sm"
                onClick={() => shiftMonth(1)}
              >
                <ChevronRight size={17} />
              </IconButton>
              {!isViewingTodayMonth && (
                <Button variant="ghost" size="sm" onClick={goToToday}>
                  Today
                </Button>
              )}
            </div>

            <div className="calendar-board__legend" aria-label="Calendar legend">
              <span>
                <i className="calendar-dot calendar-dot--assignment" aria-hidden="true" />
                Assignment due
              </span>
              <span>
                <i className="calendar-dot calendar-dot--meeting" aria-hidden="true" />
                Live class
              </span>
            </div>
          </div>

          <div className="calendar-board__weekdays" aria-hidden="true">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => (
              <span key={day} className="calendar-board__weekday">
                {day}
              </span>
            ))}
          </div>

          <div className="calendar-board__days">
            {calendarDays.map((day) => {
              const count = day.inMonth ? day.events.length : 0;
              return (
                <button
                  key={day.key}
                  type="button"
                  className={[
                    'calendar-day',
                    !day.inMonth ? 'is-outside' : '',
                    day.isToday ? 'is-today' : '',
                    selectedKey === day.key ? 'is-selected' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  onClick={() => setSelectedKey(day.key)}
                  aria-pressed={selectedKey === day.key}
                  aria-label={`${day.date.toLocaleDateString('en-US', {
                    weekday: 'long',
                    month: 'long',
                    day: 'numeric',
                    year: 'numeric',
                  })}${count ? `, ${count} ${count === 1 ? 'event' : 'events'}` : ''}`}
                >
                  <span className="calendar-day__num">{day.date.getDate()}</span>
                  {count > 0 && (
                    <span className="calendar-day__events">
                      {day.events.slice(0, 2).map((event) => (
                        <span className="calendar-day__event-dot" key={event.id}>
                          <i
                            className={`calendar-dot calendar-dot--${event.type}`}
                            aria-hidden="true"
                          />
                          <span className="calendar-day__event-title">{event.title}</span>
                        </span>
                      ))}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </Card>

        <Card className="calendar-agenda">
          <div className="calendar-agenda__head">
            <div>
              <h2>{selectedLabel}</h2>
              <p>{selectedKey === todayKey ? 'Today' : 'Selected day'}</p>
            </div>
            <Badge tone={selectedEvents.length ? 'accent' : 'neutral'}>
              {selectedEvents.length} {selectedEvents.length === 1 ? 'event' : 'events'}
            </Badge>
          </div>

          {isLoading ? (
            <p className="calendar-loading">Loading schedule…</p>
          ) : selectedEvents.length > 0 ? (
            <div className="calendar-agenda__list">{selectedEvents.map(renderEvent)}</div>
          ) : (
            <p className="calendar-agenda__empty">
              Nothing is scheduled for this day. Pick another date or check upcoming events.
            </p>
          )}

          {!isLoading && (upcomingEvents.length > 0 || selectedEvents.length === 0) && (
            <>
              <div className="calendar-agenda__divider" />
              <div>
                <h3 className="calendar-agenda__section-title">Upcoming</h3>
                {upcomingEvents.length > 0 ? (
                  <div className="calendar-agenda__list calendar-agenda__list--upcoming">
                    {upcomingEvents.map((event) => (
                      <button
                        type="button"
                        className="calendar-upcoming"
                        key={event.id}
                        onClick={() => {
                          setSelectedKey(event.key);
                          setViewDate(
                            new Date(event.date.getFullYear(), event.date.getMonth(), 1)
                          );
                        }}
                      >
                        <span className="calendar-upcoming__date">
                          {event.date.toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                          })}
                        </span>
                        <span className="calendar-upcoming__body">
                          <strong>{event.title}</strong>
                          <span>
                            <Clock size={12} />
                            {event.type === 'assignment' ? `Due · ${event.meta}` : event.meta}
                          </span>
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="calendar-agenda__empty">
                    No upcoming assignments or meetings yet.
                  </p>
                )}
              </div>
            </>
          )}
        </Card>
      </Motion.div>
    </Motion.div>
  );
};

export default CalendarBoard;
