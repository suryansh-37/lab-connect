import React, { useState, useEffect, useContext } from 'react';
import { AnimatePresence, motion as Motion } from 'framer-motion';
import {
  ArrowUpRight,
  Award,
  BookOpen,
  CalendarDays,
  ChevronRight,
  LogIn,
  Plus,
  Sparkles,
  Target,
} from 'lucide-react';
import { API_BASE_URL, apiFetch } from '../../config/api';
import { AppContext } from '../../context/AppContext';
import { courseCoverFor } from '../../lib/illustrations';
import { staggerContainer, staggerItem } from '../../lib/motion';
import Alert from '../ui/Alert';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import Card from '../ui/Card';
import EmptyState from '../ui/EmptyState';
import { Input } from '../ui/Field';
import PageHeader from '../ui/PageHeader';
import Skeleton from '../ui/Skeleton';
import StatCard from '../ui/StatCard';

const formatDueParts = (value) => {
  if (!value) return { month: 'DUE', day: 'SOON' };
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return { month: 'DUE', day: 'SOON' };
  return {
    month: date.toLocaleDateString(undefined, { month: 'short' }).toUpperCase(),
    day: date.getDate(),
  };
};

const Overview = ({ setActiveSection, onOpenRoom, profileData }) => {
  const { currentUser } = useContext(AppContext);
  const [courses, setCourses] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [isLoadingClasses, setIsLoadingClasses] = useState(true);
  const [isLoadingAssignments, setIsLoadingAssignments] = useState(true);
  const [joinCode, setJoinCode] = useState('');
  const [isJoining, setIsJoining] = useState(false);
  const [joinMessage, setJoinMessage] = useState(null);

  const fetchEnrolledClasses = async () => {
    try {
      setIsLoadingClasses(true);
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE_URL}/api/classes/me`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (res.ok) {
        const data = await res.json();
        setCourses(data);
      }
    } catch (err) {
      console.error('Error fetching enrolled classes:', err);
    } finally {
      setIsLoadingClasses(false);
    }
  };

  useEffect(() => {
    const fetchAssignments = async () => {
      try {
        setIsLoadingAssignments(true);
        const res = await apiFetch('/api/assignments');
        if (res.ok) {
          const data = await res.json();
          setAssignments(data);
        }
      } catch (err) {
        console.error('Error fetching assignments:', err);
      } finally {
        setIsLoadingAssignments(false);
      }
    };

    fetchEnrolledClasses();
    fetchAssignments();
  }, []);

  const handleJoinClass = async (e) => {
    e.preventDefault();
    const code = joinCode.trim().toUpperCase();
    if (!code) return;

    try {
      setIsJoining(true);
      setJoinMessage(null);
      const token = localStorage.getItem('token');
      if (!token) {
        setJoinMessage({ type: 'error', text: 'Your session has expired. Please log in again.' });
        return;
      }
      const res = await fetch(`${API_BASE_URL}/api/classes/join`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ joinCode: code }),
      });
      const data = await res.json();
      if (res.ok) {
        setJoinMessage({
          type: 'success',
          text: `You joined ${data.courseName || 'the course'} successfully.`,
        });
        setJoinCode('');
        fetchEnrolledClasses();
      } else {
        setJoinMessage({
          type: 'error',
          text: data.message || 'We could not join that class. Check the code and try again.',
        });
      }
    } catch (err) {
      console.error('Error joining class:', err);
      setJoinMessage({ type: 'error', text: 'Connection error. Please try again.' });
    } finally {
      setIsJoining(false);
    }
  };

  const credits = profileData?.credits || 0;
  const totalCreditsGoal = profileData?.totalCreditsGoal || 120;
  const creditsRemaining = Math.max(totalCreditsGoal - credits, 0);
  const classRank = profileData?.classRank || 0;
  const totalStudents = profileData?.totalStudents || 0;
  const weeklyStudyProgress = profileData?.weeklyStudyProgress || 0;
  const weeklyStudyGoal = profileData?.weeklyStudyGoal || 0;
  const studyPct =
    weeklyStudyGoal > 0 ? Math.min(100, Math.round((weeklyStudyProgress / weeklyStudyGoal) * 100)) : 0;
  const fullName = currentUser?.fullName || profileData?.fullName || 'Student';
  const hasNoCourses = courses.length === 0;

  return (
    <Motion.div variants={staggerContainer} initial="hidden" animate="show">
      <PageHeader
        eyebrow="Student overview"
        title={`Welcome back, ${fullName}`}
        subtitle="Track your courses, upcoming deadlines, and weekly study goal."
      />

      <div className="screen-stats">
        <StatCard
          label="Class rank"
          value={classRank || 'N/A'}
          suffix={classRank > 0 ? `/ ${totalStudents}` : undefined}
          icon={<Award size={16} />}
        />
        <StatCard
          label="Total credits"
          value={credits}
          suffix={`/ ${totalCreditsGoal}`}
          icon={<BookOpen size={16} />}
          hint={`${creditsRemaining} credits remaining`}
        />
        <Card className="ui-stat study-goal-card" variants={staggerItem}>
          <div className="ui-stat__top">
            <span className="ui-stat__label">Weekly study goal</span>
            <span className="ui-stat__icon">
              <Target size={16} />
            </span>
          </div>
          <div className="ui-stat__value">
            {weeklyStudyProgress} <small>/ {weeklyStudyGoal} hrs</small>
          </div>
          <div
            className="study-progress"
            role="progressbar"
            aria-label="Weekly study goal progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={studyPct}
          >
            <span style={{ width: `${studyPct}%` }} />
          </div>
          <div className="ui-stat__foot">
            {weeklyStudyGoal > 0 ? `${studyPct}% of weekly goal` : 'No goal set yet'}
          </div>
        </Card>
      </div>

      <div className="overview-grid">
        <div className="overview-col">
          <section aria-labelledby="enrolled-courses-title" aria-busy={isLoadingClasses}>
            <div className="ui-section-head">
              <h2 className="ui-section-title" id="enrolled-courses-title">
                Enrolled courses
              </h2>
              <button
                type="button"
                className="ui-btn-link"
                onClick={() => setActiveSection('library')}
              >
                View library <ArrowUpRight size={14} />
              </button>
            </div>

            {isLoadingClasses ? (
              <div className="portal-class-grid" aria-hidden="true">
                {[0, 1].map((item) => (
                  <Card key={item} className="class-tile class-tile--skeleton">
                    <Skeleton height={116} radius={0} />
                    <div className="class-tile__body">
                      <Skeleton width="70%" height={15} />
                      <Skeleton width="50%" height={11} />
                    </div>
                  </Card>
                ))}
              </div>
            ) : hasNoCourses ? (
              <EmptyState
                media={
                  <span className="empty-state-icon">
                    <Sparkles size={22} />
                  </span>
                }
                title="No active courses yet"
                description="Enter a join code from your instructor to connect to your first course stream."
                actions={
                  <Button
                    variant="secondary"
                    size="sm"
                    iconLeft={<Plus size={15} />}
                    onClick={() => document.getElementById('join-code')?.focus()}
                  >
                    Join a course
                  </Button>
                }
              />
            ) : (
              <div className="portal-class-grid">
                {courses.map((lab, idx) => (
                  <Card
                    key={lab?._id}
                    interactive
                    className="class-tile"
                    onClick={() => onOpenRoom && onOpenRoom('stream', lab?.courseName)}
                  >
                    <div className="class-tile__cover">
                      <img src={courseCoverFor(lab?.courseName, idx)} alt="" loading="lazy" />
                      <span className="class-tile__code">{lab?.joinCode}</span>
                    </div>
                    <div className="class-tile__body">
                      <div className="class-tile__head">
                        <h3>{lab?.courseName}</h3>
                        <ArrowUpRight size={16} />
                      </div>
                      <p className="class-tile__meta">
                        Instructor: {lab?.teacherId?.fullName || 'Instructor'}
                      </p>
                      <div className="class-tile__footer">
                        <Badge tone="success" dot>
                          Active
                        </Badge>
                        <span>Open stream</span>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </section>
        </div>

        <aside className="overview-col">
          <Card className="join-panel">
            <div className="panel-heading">
              <span className="panel-icon">
                <Plus size={17} />
              </span>
              <div>
                <h3>Join course stream</h3>
                <p className="side-panel-desc">
                  Enter the 6-character join code provided by your instructor.
                </p>
              </div>
            </div>

            <form className="join-form" onSubmit={handleJoinClass}>
              <label className="sr-only" htmlFor="join-code">
                Join code
              </label>
              <Input
                id="join-code"
                className="join-code-input"
                type="text"
                placeholder="e.g. ANSLZH"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                maxLength={6}
                autoComplete="off"
                spellCheck={false}
                required
              />
              <Button
                type="submit"
                variant="primary"
                fullWidth
                loading={isJoining}
                disabled={isJoining || joinCode.trim().length !== 6}
                iconLeft={!isJoining ? <LogIn size={16} /> : null}
              >
                {isJoining ? 'Enrolling...' : 'Enroll in class'}
              </Button>
            </form>

            <AnimatePresence initial={false}>
              {joinMessage && (
                <Motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.18 }}
                >
                  <Alert tone={joinMessage.type === 'success' ? 'success' : 'danger'}>
                    {joinMessage.text}
                  </Alert>
                </Motion.div>
              )}
            </AnimatePresence>
          </Card>

          <Card className="deadlines-panel">
            <div className="ui-section-head">
              <h2 className="ui-section-title">Upcoming deadlines</h2>
            </div>

            {isLoadingAssignments ? (
              <div className="deadline-list" aria-hidden="true">
                {[0, 1].map((item) => (
                  <div className="deadline-item" key={item}>
                    <Skeleton width={42} height={42} radius="8px" />
                    <div className="deadline-item__skeleton">
                      <Skeleton width="75%" height={12} />
                      <Skeleton width="45%" height={10} />
                    </div>
                  </div>
                ))}
              </div>
            ) : assignments.length === 0 ? (
              <p className="deadline-empty">No upcoming deadlines.</p>
            ) : (
              <div className="deadline-list">
                {assignments.slice(0, 3).map((assignment) => {
                  const due = formatDueParts(assignment?.dueDate);
                  return (
                    <button
                      key={assignment?._id}
                      type="button"
                      className="deadline-item"
                      onClick={() => setActiveSection('assignments')}
                    >
                      <span className="deadline-item__date">
                        {due.month}
                        <br />
                        {due.day}
                      </span>
                      <span className="deadline-item__body">
                        <span className="deadline-item__title">{assignment?.title || ''}</span>
                        <span className="deadline-item__meta">
                          {assignment?.className || 'Course'}
                        </span>
                      </span>
                      <ChevronRight size={16} />
                    </button>
                  );
                })}
              </div>
            )}

            <Button
              variant="secondary"
              fullWidth
              iconLeft={<CalendarDays size={15} />}
              onClick={() => setActiveSection('calendar')}
            >
              Open calendar
            </Button>
          </Card>
        </aside>
      </div>
    </Motion.div>
  );
};

export default Overview;
