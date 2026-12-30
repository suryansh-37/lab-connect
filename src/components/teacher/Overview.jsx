import React, { useState, useEffect, useContext } from 'react';
import { motion as Motion } from 'framer-motion';
import {
  ArrowUpRight,
  BookOpen,
  ClipboardList,
  GraduationCap,
  Lightbulb,
  Plus,
  TrendingUp,
  Users,
  Zap,
} from 'lucide-react';
import { API_BASE_URL } from '../../config/api';
import { AppContext } from '../../context/AppContext';
import { courseCoverFor } from '../../lib/illustrations';
import { staggerContainer, staggerItem } from '../../lib/motion';
import Avatar from '../ui/Avatar';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import Card from '../ui/Card';
import EmptyState from '../ui/EmptyState';
import PageHeader from '../ui/PageHeader';
import Skeleton from '../ui/Skeleton';
import StatCard from '../ui/StatCard';

const Overview = ({ setActiveSection, onOpenRoom, profileData }) => {
  const { currentUser } = useContext(AppContext);
  const [classes, setClasses] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchClasses = async () => {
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
        console.error('Error fetching classes for overview:', err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchClasses();
  }, []);

  const assignmentsToGrade = profileData?.assignmentsToGrade || 0;
  const classCount = classes?.length || 0;
  const nextClass = classCount > 0 ? classes[0]?.courseName : '';
  const avgAttendance = profileData?.avgAttendance || 0;
  const avgClassGrade = profileData?.avgClassGrade || 'N/A';
  const activeStudentsCount = (classes || []).reduce(
    (sum, cls) => sum + (cls?.enrolledStudents?.length || 0),
    0,
  );
  const fullName = currentUser?.fullName || profileData?.fullName || 'Instructor';
  const recentActivity = profileData?.recentActivity || [];
  const hasNoClasses = classCount === 0;

  return (
    <Motion.div variants={staggerContainer} initial="hidden" animate="show">
      <PageHeader
        eyebrow="Instructor overview"
        title={`Welcome back, ${fullName}`}
        subtitle={`You have ${assignmentsToGrade} ${assignmentsToGrade === 1 ? 'assignment' : 'assignments'} to grade across ${classCount} active ${classCount === 1 ? 'class' : 'classes'}.`}
        actions={
          nextClass ? (
            <Badge tone="warning">
              <Zap size={13} />
              Next class: {nextClass}
            </Badge>
          ) : null
        }
      />

      <div className="screen-stats">
        <StatCard
          label="Avg attendance"
          value={`${avgAttendance}%`}
          icon={<Users size={16} />}
          hint="Across active classes"
        />
        <StatCard
          label="Avg class grade"
          value={avgClassGrade}
          icon={<TrendingUp size={16} />}
          hint="Based on graded work"
        />
        <StatCard
          label="Active students"
          value={activeStudentsCount}
          icon={<GraduationCap size={16} />}
          hint={`Across ${classCount} active ${classCount === 1 ? 'class' : 'classes'}`}
        />
      </div>

      <div className="overview-grid">
        <div className="overview-col">
          <section aria-labelledby="active-classes-title" aria-busy={isLoading}>
            <div className="ui-section-head">
              <h2 className="ui-section-title" id="active-classes-title">
                Active classes
              </h2>
              <button
                type="button"
                className="ui-btn-link"
                onClick={() => setActiveSection('my-classes')}
              >
                View all <ArrowUpRight size={14} />
              </button>
            </div>

            {isLoading ? (
              <div className="portal-class-grid" aria-hidden="true">
                {[0, 1].map((item) => (
                  <Card key={item} className="class-tile class-tile--skeleton">
                    <Skeleton height={116} radius={0} />
                    <div className="class-tile__body">
                      <Skeleton width="70%" height={15} />
                      <Skeleton width="45%" height={11} />
                    </div>
                  </Card>
                ))}
              </div>
            ) : hasNoClasses ? (
              <EmptyState
                media={
                  <span className="empty-state-icon">
                    <BookOpen size={22} />
                  </span>
                }
                title="No active classes yet"
                description="Create a class stream to share resources, publish assignments, and invite students with a join code."
                actions={
                  <Button
                    variant="primary"
                    size="sm"
                    iconLeft={<Plus size={15} />}
                    onClick={() => setActiveSection('my-classes')}
                  >
                    Create a class
                  </Button>
                }
              />
            ) : (
              <div className="portal-class-grid">
                {classes.map((cls, idx) => {
                  const studentCount = cls?.enrolledStudents?.length || 0;
                  return (
                    <Card
                      key={cls?._id}
                      interactive
                      className="class-tile"
                      onClick={() => onOpenRoom && onOpenRoom('stream', cls?.courseName)}
                    >
                      <div className="class-tile__cover">
                        <img src={courseCoverFor(cls?.courseName, idx)} alt="" loading="lazy" />
                        <span className="class-tile__code">{cls?.joinCode}</span>
                      </div>
                      <div className="class-tile__body">
                        <div className="class-tile__head">
                          <h3>{cls?.courseName}</h3>
                          <ArrowUpRight size={16} />
                        </div>
                        <p className="class-tile__meta">
                          {studentCount} {studentCount === 1 ? 'student' : 'students'} enrolled
                        </p>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </section>

          <section aria-labelledby="recent-activity-title">
            <div className="ui-section-head">
              <h2 className="ui-section-title" id="recent-activity-title">
                Recent activity
              </h2>
            </div>

            {recentActivity.length === 0 ? (
              <Card className="activity-empty">No recent activity yet.</Card>
            ) : (
              <div className="activity-list">
                {recentActivity.map((activity) => (
                  <Card
                    key={activity?.id || activity?._id}
                    className="activity-row"
                    variants={staggerItem}
                  >
                    <Avatar name={activity?.user || 'A'} size="md" tone="solid" />
                    <div className="activity-row__body">
                      <p>
                        <strong>{activity?.user || ''}</strong> {activity?.action || ''}
                      </p>
                      <span>{activity?.time || ''}</span>
                    </div>
                    {activity?.btn && <Badge tone="neutral">{activity.btn}</Badge>}
                  </Card>
                ))}
              </div>
            )}
          </section>
        </div>

        <aside className="overview-col">
          <Card className="queue-card">
            <div className="ui-section-head">
              <h2 className="ui-section-title">Grading queue</h2>
              <Badge tone={assignmentsToGrade > 0 ? 'warning' : 'success'}>
                {assignmentsToGrade > 0 ? `${assignmentsToGrade} pending` : 'Clear'}
              </Badge>
            </div>

            {assignmentsToGrade > 0 ? (
              <div className="queue-card__body">
                <p>
                  {assignmentsToGrade}{' '}
                  {assignmentsToGrade === 1 ? 'assignment is' : 'assignments are'} waiting for
                  review.
                </p>
                <Button
                  variant="secondary"
                  size="sm"
                  fullWidth
                  iconLeft={<ClipboardList size={15} />}
                  onClick={() => setActiveSection('grading')}
                >
                  Open grading queue
                </Button>
              </div>
            ) : (
              <p className="side-note">
                You&rsquo;re all caught up. New submissions will appear here.
              </p>
            )}
          </Card>

          <Card className="tip-card" inset>
            <span className="tip-card__icon">
              <Lightbulb size={18} />
            </span>
            <div>
              <h3>Keep feedback moving</h3>
              <p>
                Checking the grading queue regularly helps students act on feedback before the next
                class.
              </p>
            </div>
          </Card>
        </aside>
      </div>
    </Motion.div>
  );
};

export default Overview;
