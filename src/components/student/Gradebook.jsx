import React, { useCallback, useEffect, useState } from 'react';
import { motion as Motion } from 'framer-motion';
import { Award, CheckCircle, ClipboardList, RefreshCw, TrendingUp } from 'lucide-react';
import { apiFetch } from '../../config/api';
import { staggerContainer, staggerItem } from '../../lib/motion';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import EmptyState from '../ui/EmptyState';
import PageHeader from '../ui/PageHeader';
import Skeleton from '../ui/Skeleton';
import StatCard from '../ui/StatCard';
import Card from '../ui/Card';

const formatDue = (value) => {
  if (!value) return 'No due date';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value));
  if (match) {
    const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }
  return String(value);
};

const taskStatus = (task) => {
  if (task.graded) return { label: 'Graded', tone: 'success' };
  if (task.submitted) return { label: 'Submitted', tone: 'info' };
  return { label: 'Not submitted', tone: 'neutral' };
};

const Gradebook = () => {
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchGrades = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const res = await apiFetch('/api/students/me/grades');
      if (!res.ok) throw new Error('Failed to load your grades.');
      const json = await res.json();
      setData(json);
    } catch (err) {
      console.error('Failed to fetch gradebook:', err);
      setError(err.message || 'Failed to load your grades.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchGrades();
  }, [fetchGrades]);

  const summary = data?.summary || {};
  const classes = data?.classes || [];
  const hasTasks = classes.some((group) => group.tasks?.length);

  return (
    <Motion.div variants={staggerContainer} initial="hidden" animate="show">
      <PageHeader
        eyebrow="Progress"
        title="Gradebook"
        subtitle="Your assignment scores, instructor feedback, and averages across every class."
        actions={
          <Button
            variant="secondary"
            size="sm"
            iconLeft={<RefreshCw size={14} />}
            onClick={fetchGrades}
            loading={isLoading}
          >
            Refresh
          </Button>
        }
      />

      {isLoading && !data ? (
        <div className="gradebook-skeleton">
          <div className="gradebook-stats">
            {[0, 1, 2, 3].map((item) => (
              <Skeleton key={item} height={92} radius="12px" />
            ))}
          </div>
          <Skeleton height={220} radius="14px" />
        </div>
      ) : error ? (
        <EmptyState
          title="We couldn't load your gradebook"
          description={error}
          action={<Button variant="primary" onClick={fetchGrades}>Try again</Button>}
        />
      ) : !hasTasks ? (
        <EmptyState
          media={
            <span className="empty-state-icon">
              <ClipboardList size={22} />
            </span>
          }
          title="No assignments yet"
          description="Once you join a class and your instructor posts assignments, your grades will show up here."
        />
      ) : (
        <>
          <div className="gradebook-stats">
            <StatCard
              label="Overall average"
              value={summary.average !== null && summary.average !== undefined ? `${summary.average}%` : '—'}
              hint={
                summary.totalPossible
                  ? `${summary.totalEarned}/${summary.totalPossible} points earned`
                  : 'Awaiting graded work'
              }
              icon={<TrendingUp size={17} />}
            />
            <StatCard
              label="Graded"
              value={summary.graded ?? 0}
              hint={`of ${summary.totalAssignments ?? 0} assignments`}
              icon={<Award size={17} />}
            />
            <StatCard
              label="Submitted"
              value={summary.submitted ?? 0}
              hint={`${(summary.totalAssignments ?? 0) - (summary.submitted ?? 0)} pending`}
              icon={<CheckCircle size={17} />}
            />
            <StatCard
              label="Classes"
              value={classes.filter((group) => group.tasks?.length).length}
              hint="with coursework"
              icon={<ClipboardList size={17} />}
            />
          </div>

          <div className="gradebook-classes">
            {classes.map((group) => {
              const tasks = group.tasks || [];
              const classAverage = group.summary?.average;
              return (
                <Card key={group.classId || group.className} className="gradebook-class" variants={staggerItem}>
                  <div className="gradebook-class__head">
                    <div>
                      <h3 className="gradebook-class__title">{group.className}</h3>
                      <p className="gradebook-class__meta">
                        {group.summary?.graded ?? 0} graded · {group.summary?.submitted ?? 0} submitted · {tasks.length} total
                      </p>
                    </div>
                    <div className="gradebook-class__average">
                      <span className="gradebook-class__average-label">Class average</span>
                      <strong>
                        {classAverage !== null && classAverage !== undefined ? `${classAverage}%` : '—'}
                      </strong>
                    </div>
                  </div>

                  {tasks.length === 0 ? (
                    <p className="gradebook-class__empty">No assignments in this class yet.</p>
                  ) : (
                    <div className="gradebook-table" role="table" aria-label={`Grades for ${group.className}`}>
                      <div className="gradebook-table__head" role="row">
                        <span role="columnheader">Assignment</span>
                        <span role="columnheader">Due</span>
                        <span role="columnheader">Status</span>
                        <span role="columnheader">Score</span>
                      </div>
                      {tasks.map((task) => {
                        const status = taskStatus(task);
                        return (
                          <div className="gradebook-row" role="row" key={task.assignmentId || task.title}>
                            <div className="gradebook-row__assignment" role="cell">
                              <strong>{task.title}</strong>
                              {task.feedback && (
                                <p className="gradebook-row__feedback">
                                  <span>Feedback:</span> {task.feedback}
                                </p>
                              )}
                              {task.submitted && task.fileName && (
                                <span className="gradebook-row__file">{task.fileName}</span>
                              )}
                            </div>
                            <span className="gradebook-row__due" role="cell">{formatDue(task.dueDate)}</span>
                            <span role="cell" className="gradebook-row__status">
                              <Badge tone={status.tone} dot>{status.label}</Badge>
                            </span>
                            <div className="gradebook-row__score" role="cell">
                              {task.graded && task.score !== null ? (
                                <>
                                  <strong>{task.score}/{task.points}</strong>
                                  {task.percentage !== null && (
                                    <span>{task.percentage}%</span>
                                  )}
                                </>
                              ) : (
                                <span className="gradebook-row__score-empty">—</span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        </>
      )}
    </Motion.div>
  );
};

export default Gradebook;
