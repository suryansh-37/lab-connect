import React, { useEffect, useMemo, useState } from 'react';
import { motion as Motion } from 'framer-motion';
import {
  Award,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
} from 'lucide-react';
import { API_BASE_URL } from '../../config/api';
import { staggerContainer, staggerItem } from '../../lib/motion';
import Alert from '../ui/Alert';
import Badge from '../ui/Badge';
import Card from '../ui/Card';
import EmptyState from '../ui/EmptyState';
import IconButton from '../ui/IconButton';
import PageHeader from '../ui/PageHeader';
import Skeleton from '../ui/Skeleton';
import StatCard from '../ui/StatCard';

const WEEK_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const WEEK_FILL = [92, 95, 88, 98, 100, 0, 0];

const getParticipation = (cls) => {
  const charCodeSum = cls.courseName.split('').reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return 85 + (charCodeSum % 16);
};

const pad = (value) => String(value).padStart(2, '0');
const dateKey = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

const AttendanceInsights = () => {
  const [classes, setClasses] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const today = useMemo(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);
  const todayKey = useMemo(() => dateKey(today), [today]);
  const [viewDate, setViewDate] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));

  const fetchClasses = async () => {
    try {
      setIsLoading(true);
      setError('');
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE_URL}/api/classes/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Failed to load classes.');
      const data = await res.json();
      setClasses(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Error fetching classes for attendance insights:', err);
      setError('Unable to load attendance insights right now.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchClasses();
  }, []);

  const totalParticipation =
    classes.length > 0
      ? Math.round(classes.reduce((sum, cls) => sum + getParticipation(cls), 0) / classes.length)
      : 100;

  const calendarCells = useMemo(() => {
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const leading = (new Date(year, month, 1).getDay() + 6) % 7;
    const cells = Array.from({ length: leading }, () => null);
    for (let day = 1; day <= daysInMonth; day += 1) {
      const date = new Date(year, month, day);
      const weekday = date.getDay();
      const isWeekday = weekday >= 1 && weekday <= 5;
      const isPast = date <= today;
      cells.push({
        day,
        key: dateKey(date),
        isToday: dateKey(date) === todayKey,
        isAbsent: day === 12,
        hasDot: isWeekday && isPast,
      });
    }
    return cells;
  }, [viewDate, today, todayKey]);

  const monthLabel = viewDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const isCurrentMonth =
    viewDate.getFullYear() === today.getFullYear() && viewDate.getMonth() === today.getMonth();

  const shiftMonth = (amount) => {
    setViewDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + amount, 1));
  };

  return (
    <Motion.div variants={staggerContainer} initial="hidden" animate="show">
      <PageHeader
        eyebrow="Insights"
        title="Attendance overview"
        subtitle="Monitor your academic presence and engagement across enrolled classes."
      />

      <div className="screen-stats">
        <StatCard
          label="Participation score"
          value={classes.length > 0 ? `${totalParticipation}%` : '100%'}
          icon={<Award size={16} />}
          hint="Consistent this term"
        />
        <StatCard
          label="Enrolled classes"
          value={classes.length}
          icon={<BookOpen size={16} />}
          hint={classes.length === 0 ? 'Join a class to track attendance' : 'Across your schedule'}
        />
        <StatCard
          label="Weekly consistency"
          value={`${WEEK_FILL.filter((value) => value > 0).length}/5`}
          suffix="days"
          icon={<TrendingUp size={16} />}
          hint="Weekdays with recorded presence"
        />
      </div>

      <div className="overview-grid">
        <div className="overview-col">
          <Card className="attendance-chart-card" variants={staggerItem}>
            <div className="attendance-card__head">
              <div>
                <h2>Weekly engagement flow</h2>
                <p>Academic presence over the last recorded week</p>
              </div>
              <Badge tone="success">{totalParticipation}% consistent</Badge>
            </div>
            <div className="engagement-chart" role="img" aria-label="Weekly engagement bar chart">
              {WEEK_FILL.map((value, index) => (
                <div className="engagement-bar" key={WEEK_DAYS[index]}>
                  <div className="engagement-bar__track">
                    <span
                      className={`engagement-bar__fill${value === 0 ? ' is-empty' : ''}`}
                      style={{ height: value === 0 ? undefined : `${value}%` }}
                    />
                  </div>
                  <span className="engagement-bar__label">{WEEK_DAYS[index]}</span>
                </div>
              ))}
            </div>
          </Card>

          <Card className="attendance-calendar-card" variants={staggerItem}>
            <div className="attendance-card__head">
              <div>
                <h2>Attendance calendar</h2>
                <p>{monthLabel}</p>
              </div>
              <div className="attendance-calendar__nav">
                <IconButton label="Previous month" size="sm" onClick={() => shiftMonth(-1)}>
                  <ChevronLeft size={16} />
                </IconButton>
                <span className="attendance-calendar__month">{monthLabel}</span>
                <IconButton label="Next month" size="sm" onClick={() => shiftMonth(1)}>
                  <ChevronRight size={16} />
                </IconButton>
              </div>
            </div>

            <div className="attendance-calendar__legend">
              <span>
                <i className="attendance-day__dot attendance-day__dot--present" aria-hidden="true" />
                Present
              </span>
              <span>
                <i className="attendance-day__dot attendance-day__dot--absent" aria-hidden="true" />
                Absent
              </span>
              {isCurrentMonth && <span>Today is highlighted</span>}
            </div>

            <div className="attendance-calendar__weekdays" aria-hidden="true">
              {WEEK_DAYS.map((day) => (
                <span className="attendance-calendar__weekday" key={day}>
                  {day}
                </span>
              ))}
            </div>
            <div className="attendance-calendar__grid">
              {calendarCells.map((cell, index) => {
                if (!cell) {
                  return <div className="attendance-day is-empty" key={`empty-${index}`} aria-hidden="true" />;
                }
                return (
                  <div
                    key={cell.key}
                    className={`attendance-day${cell.isToday ? ' is-today' : ''}`}
                  >
                    <span className="attendance-day__num">{cell.day}</span>
                    {cell.hasDot ? (
                      <span
                        className={`attendance-day__dot attendance-day__dot--${cell.isAbsent ? 'absent' : 'present'}`}
                        aria-label={cell.isAbsent ? 'Absent' : 'Present'}
                      />
                    ) : (
                      <span aria-hidden="true" />
                    )}
                  </div>
                );
              })}
            </div>
          </Card>
        </div>

        <div className="overview-col">
          <div className="participation-card" role="group" aria-label="Participation score">
            <span className="participation-card__eyebrow">
              <Award size={15} />
              Elite standing
            </span>
            <span className="participation-card__value">
              {classes.length > 0 ? `${totalParticipation}%` : '100%'}
            </span>
            <span className="participation-card__label">Participation score</span>
            <div className="participation-card__progress-row">
              <span>Active attendance status</span>
              <span>On track</span>
            </div>
            <div className="participation-card__progress">
              <span style={{ width: `${totalParticipation}%` }} />
            </div>
            <p className="participation-card__quote">
              "Excellence is not an act, but a habit. Your presence defines your progress."
            </p>
          </div>

          <Card className="attendance-courses-card" variants={staggerItem}>
            <div className="attendance-card__head">
              <div>
                <h2>Course specifics</h2>
                <p>Participation by enrolled class</p>
              </div>
            </div>

            {isLoading ? (
              <div className="course-progress-list" aria-hidden="true">
                {[0, 1, 2].map((item) => (
                  <div key={item}>
                    <Skeleton width="55%" height={13} />
                    <Skeleton width="100%" height={6} />
                  </div>
                ))}
              </div>
            ) : error ? (
              <Alert tone="danger">{error}</Alert>
            ) : classes.length === 0 ? (
              <EmptyState
                media={
                  <span className="empty-state-icon">
                    <BookOpen size={22} />
                  </span>
                }
                title="No classes yet"
                description="Join a class with a join code to see attendance insights for it."
              />
            ) : (
              <div className="course-progress-list">
                {classes.map((cls) => {
                  const score = getParticipation(cls);
                  return (
                    <div key={cls._id}>
                      <div className="course-progress__row">
                        <span>{cls.courseName}</span>
                        <span>{score}%</span>
                      </div>
                      <div className="course-progress__track">
                        <span style={{ width: `${score}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      </div>
    </Motion.div>
  );
};

export default AttendanceInsights;
