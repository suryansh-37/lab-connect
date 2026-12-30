import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion as Motion } from 'framer-motion';
import {
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  Check,
  ChevronRight,
  ClipboardCheck,
  Copy,
  Plus,
  Sparkles,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { API_BASE_URL } from '../../config/api';
import { courseCoverFor } from '../../lib/illustrations';
import { staggerContainer, staggerItem } from '../../lib/motion';
import Alert from '../ui/Alert';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import Card from '../ui/Card';
import EmptyState from '../ui/EmptyState';
import { Field, Input } from '../ui/Field';
import IconButton from '../ui/IconButton';
import PageHeader from '../ui/PageHeader';
import Skeleton from '../ui/Skeleton';

const MyClasses = () => {
  const navigate = useNavigate();
  const [classes, setClasses] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [courseName, setCourseName] = useState('');
  const [createError, setCreateError] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [copiedCode, setCopiedCode] = useState(null);

  const fetchClasses = useCallback(async () => {
    try {
      setIsLoading(true);
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE_URL}/api/classes/me`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (res.ok) {
        const data = await res.json();
        setClasses(data);
      }
    } catch (err) {
      console.error('Failed to fetch classes:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchClasses();
  }, [fetchClasses]);

  useEffect(() => {
    if (!isCreateModalOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setIsCreateModalOpen(false);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isCreateModalOpen]);

  const openCreateModal = () => {
    setCreateError('');
    setIsCreateModalOpen(true);
  };

  const closeCreateModal = () => {
    if (isCreating) return;
    setCreateError('');
    setIsCreateModalOpen(false);
  };

  const handleCreateCourse = async (e) => {
    e.preventDefault();
    if (!courseName.trim()) return;

    try {
      setIsCreating(true);
      setCreateError('');
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE_URL}/api/classes/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ courseName: courseName.trim() }),
      });
      if (res.ok) {
        setCourseName('');
        setIsCreateModalOpen(false);
        fetchClasses();
      } else {
        const errData = await res.json();
        setCreateError(errData.message || 'Failed to create course.');
      }
    } catch (err) {
      console.error('Error creating class:', err);
      setCreateError('Connection error. Please try again.');
    } finally {
      setIsCreating(false);
    }
  };

  const copyToClipboard = async (code) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => {
        setCopiedCode((current) => (current === code ? null : current));
      }, 2000);
    } catch (err) {
      console.error('Unable to copy join code:', err);
    }
  };

  return (
    <Motion.div variants={staggerContainer} initial="hidden" animate="show">
      <PageHeader
        eyebrow="Course management"
        title="My Classes"
        subtitle="Manage your active course streams, student rosters, and join codes."
        actions={
          <Button variant="primary" iconLeft={<Plus size={16} />} onClick={openCreateModal}>
            Create new course
          </Button>
        }
      />

      <div className="overview-grid">
        <div className="overview-col">
          <section aria-labelledby="all-classes-title" aria-busy={isLoading}>
            <div className="ui-section-head">
              <h2 className="ui-section-title" id="all-classes-title">
                Active classes
              </h2>
              {!isLoading && classes.length > 0 && (
                <Badge tone="neutral">
                  {classes.length} {classes.length === 1 ? 'class' : 'classes'}
                </Badge>
              )}
            </div>

            {isLoading ? (
              <div className="portal-class-grid" aria-hidden="true">
                {[0, 1, 2, 3].map((item) => (
                  <Card key={item} className="class-tile class-tile--skeleton">
                    <Skeleton height={116} radius={0} />
                    <div className="class-tile__body">
                      <Skeleton width="70%" height={15} />
                      <Skeleton width="45%" height={11} />
                      <Skeleton width="100%" height={36} radius="8px" />
                    </div>
                  </Card>
                ))}
              </div>
            ) : classes.length === 0 ? (
              <EmptyState
                media={
                  <span className="empty-state-icon">
                    <Sparkles size={22} />
                  </span>
                }
                title="No classes created yet"
                description="Create your first course stream to generate a join code and start enrolling students."
                actions={
                  <Button
                    variant="primary"
                    size="sm"
                    iconLeft={<Plus size={15} />}
                    onClick={openCreateModal}
                  >
                    Create new course
                  </Button>
                }
              />
            ) : (
              <div className="portal-class-grid">
                {classes.map((cls, idx) => {
                  const studentCount = cls?.enrolledStudents?.length || 0;
                  const isCopied = copiedCode === cls.joinCode;
                  return (
                    <Card key={cls._id} className="class-tile" variants={staggerItem}>
                      <div className="class-tile__cover">
                        <img src={courseCoverFor(cls.courseName, idx)} alt="" loading="lazy" />
                        <span className="class-tile__code">{cls.joinCode}</span>
                      </div>
                      <div className="class-tile__body">
                        <div className="class-tile__head">
                          <h3>{cls.courseName}</h3>
                          <Badge tone="success" dot>
                            Active
                          </Badge>
                        </div>
                        <p className="class-tile__meta class-tile__meta--icon">
                          <Users size={14} />
                          {studentCount} {studentCount === 1 ? 'student' : 'students'} enrolled
                        </p>

                        <div className="classes-code-row">
                          <div>
                            <span className="classes-code-row__label">Join code</span>
                            <span className="classes-code-row__value">{cls.joinCode}</span>
                          </div>
                          <Button
                            variant="secondary"
                            size="sm"
                            iconLeft={isCopied ? <Check size={14} /> : <Copy size={14} />}
                            onClick={() => copyToClipboard(cls.joinCode)}
                          >
                            {isCopied ? 'Copied' : 'Copy'}
                          </Button>
                        </div>

                        <div className="class-tile__footer class-tile__footer--actions">
                          <Button
                            variant="secondary"
                            size="sm"
                            iconRight={<ArrowUpRight size={14} />}
                            onClick={() => navigate(`/teacher-dashboard/class/${cls._id}`)}
                          >
                            View class
                          </Button>
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        <aside className="overview-col">
          <Card className="quick-panel">
            <div className="panel-heading">
              <span className="panel-icon">
                <Zap size={17} />
              </span>
              <div>
                <h3>Quick actions</h3>
                <p className="side-panel-desc">Common tasks for managing your classes.</p>
              </div>
            </div>

            <div className="quick-actions">
              <button type="button" className="quick-action" onClick={openCreateModal}>
                <span className="quick-action__icon quick-action__icon--accent">
                  <Plus size={16} />
                </span>
                <span className="quick-action__body">
                  <strong>Create new course</strong>
                  <small>Generate a fresh join code</small>
                </span>
                <ChevronRight size={16} />
              </button>
              <button
                type="button"
                className="quick-action"
                onClick={() => navigate('/teacher-dashboard/grading')}
              >
                <span className="quick-action__icon quick-action__icon--success">
                  <ClipboardCheck size={16} />
                </span>
                <span className="quick-action__body">
                  <strong>Bulk grade</strong>
                  <small>Review the grading queue</small>
                </span>
                <ChevronRight size={16} />
              </button>
              <button
                type="button"
                className="quick-action"
                onClick={() => navigate('/teacher-dashboard/meetings')}
              >
                <span className="quick-action__icon quick-action__icon--warning">
                  <CalendarDays size={16} />
                </span>
                <span className="quick-action__body">
                  <strong>Schedule seminar</strong>
                  <small>Open class meetings</small>
                </span>
                <ChevronRight size={16} />
              </button>
            </div>
          </Card>

          <Card className="tip-card" inset>
            <span className="tip-card__icon">
              <BookOpen size={18} />
            </span>
            <div>
              <h3>Share the join code</h3>
              <p>
                Students enroll themselves from their dashboard using the 6-character code shown on
                each class card.
              </p>
            </div>
          </Card>
        </aside>
      </div>

      <AnimatePresence>
        {isCreateModalOpen && (
          <Motion.div
            className="modal-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={(e) => {
              if (e.target === e.currentTarget) closeCreateModal();
            }}
          >
            <Motion.div
              className="modal-card"
              role="dialog"
              aria-modal="true"
              aria-labelledby="create-course-title"
              initial={{ opacity: 0, y: 10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            >
              <IconButton
                label="Close dialog"
                size="sm"
                className="modal-close"
                onClick={closeCreateModal}
              >
                <X size={16} />
              </IconButton>

              <h2 className="modal-card__title" id="create-course-title">
                Create new course
              </h2>
              <p className="modal-card__desc">
                Set up a new course stream. A unique 6-character join code will be generated for
                student enrollment.
              </p>

              <form className="modal-form" onSubmit={handleCreateCourse}>
                <Field label="Course title" htmlFor="course-name">
                  <Input
                    id="course-name"
                    type="text"
                    placeholder="e.g. Molecular Biology II"
                    value={courseName}
                    onChange={(e) => setCourseName(e.target.value)}
                    required
                    autoFocus
                  />
                </Field>

                {createError && <Alert tone="danger">{createError}</Alert>}

                <Button
                  type="submit"
                  variant="primary"
                  fullWidth
                  loading={isCreating}
                  iconLeft={!isCreating ? <Plus size={16} /> : null}
                >
                  {isCreating ? 'Creating course...' : 'Create course'}
                </Button>
              </form>
            </Motion.div>
          </Motion.div>
        )}
      </AnimatePresence>
    </Motion.div>
  );
};

export default MyClasses;
