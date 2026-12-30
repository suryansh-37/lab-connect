import React, { useCallback, useEffect, useState } from 'react';
import { motion as Motion } from 'framer-motion';
import {
  AlertTriangle,
  BarChart2,
  Search,
  TrendingUp,
  Users,
} from 'lucide-react';
import { API_BASE_URL } from '../../config/api';
import { staggerContainer } from '../../lib/motion';
import Avatar from '../ui/Avatar';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import Card from '../ui/Card';
import EmptyState from '../ui/EmptyState';
import { Input, Select } from '../ui/Field';
import PageHeader from '../ui/PageHeader';
import Skeleton from '../ui/Skeleton';
import StatCard from '../ui/StatCard';

const DEFAULT_CLASS_STATS = {
  classAverageGrade: 'N/A',
  classAverageAttendance: 'N/A',
  assignmentVelocity: 'N/A',
};

const getGradeStatus = (avgGrade) => {
  if (avgGrade === null || avgGrade === undefined) {
    return { label: 'No data', tone: 'neutral' };
  }
  if (avgGrade >= 90) return { label: 'Excellent', tone: 'success' };
  if (avgGrade >= 75) return { label: 'On track', tone: 'warning' };
  return { label: 'Needs attention', tone: 'danger' };
};

const getAttendanceTone = (rate) => {
  if (rate === null || rate === undefined) return 'neutral';
  if (rate >= 85) return 'success';
  if (rate >= 70) return 'warning';
  return 'danger';
};

const Grading = ({ setActiveSection }) => {
  const [classes, setClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [studentStats, setStudentStats] = useState([]);
  const [classStats, setClassStats] = useState(DEFAULT_CLASS_STATS);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');

  const loadClassStats = useCallback(async (classId) => {
    if (!classId) {
      setStudentStats([]);
      setClassStats(DEFAULT_CLASS_STATS);
      return;
    }

    try {
      setIsLoading(true);
      setError(null);
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE_URL}/api/classes/${classId}/stats`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!res.ok) {
        throw new Error('Failed to retrieve class statistics.');
      }
      const data = await res.json();
      setStudentStats(data.studentStats || []);
      setClassStats(data.classStats || DEFAULT_CLASS_STATS);
    } catch (err) {
      console.error('Error fetching class stats:', err);
      setError(err.message || 'Failed to retrieve class statistics.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const fetchClasses = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE_URL}/api/classes/me`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!res.ok) {
        throw new Error('Failed to retrieve classes.');
      }
      const data = await res.json();
      const list = Array.isArray(data) ? data : [];
      setClasses(list);
      const nextClassId = list[0]?._id || '';
      setSelectedClassId(nextClassId);
      if (nextClassId) {
        await loadClassStats(nextClassId);
      } else {
        setStudentStats([]);
        setClassStats(DEFAULT_CLASS_STATS);
      }
    } catch (err) {
      console.error('Error fetching classes:', err);
      setError(err.message || 'Failed to retrieve classes.');
    } finally {
      setIsLoading(false);
    }
  }, [loadClassStats]);

  useEffect(() => {
    fetchClasses();
  }, [fetchClasses]);

  const handleClassChange = (event) => {
    const nextClassId = event.target.value;
    setSelectedClassId(nextClassId);
    setSearchQuery('');
    loadClassStats(nextClassId);
  };

  const selectedClass = classes.find((cls) => cls._id === selectedClassId);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredStats = studentStats.filter(
    (stat) =>
      !normalizedQuery ||
      (stat.fullName || '').toLowerCase().includes(normalizedQuery) ||
      (stat.email || '').toLowerCase().includes(normalizedQuery)
  );

  const averageGrade =
    classStats.classAverageGrade !== 'N/A' ? `${classStats.classAverageGrade}%` : '—';
  const attendanceRate =
    classStats.classAverageAttendance !== 'N/A' ? `${classStats.classAverageAttendance}%` : '—';
  const velocity =
    classStats.assignmentVelocity !== 'N/A' ? `${classStats.assignmentVelocity}%` : '—';

  return (
    <Motion.div variants={staggerContainer} initial="hidden" animate="show">
      <PageHeader
        eyebrow="Gradebook"
        title="Classroom Gradebook"
        subtitle="Track student performance, attendance, and grading status across your classes."
      />

      {error ? (
        <Card className="panel-card">
          <EmptyState
            media={
              <span className="empty-state-icon">
                <AlertTriangle size={21} />
              </span>
            }
            title="Couldn't load the gradebook"
            description={error}
            actions={
              <Button variant="secondary" size="sm" onClick={fetchClasses}>
                Try again
              </Button>
            }
          />
        </Card>
      ) : !isLoading && classes.length === 0 ? (
        <Card className="panel-card">
          <EmptyState
            media={
              <span className="empty-state-icon">
                <Users size={21} />
              </span>
            }
            title="No classes to grade yet"
            description="Create a class and invite students with a join code to start tracking their progress."
            actions={
              <Button
                variant="primary"
                size="sm"
                onClick={() => setActiveSection?.('my-classes')}
              >
                Go to My Classes
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          <div className="screen-stats">
            <StatCard
              label="Class average"
              value={isLoading ? '—' : averageGrade}
              icon={<BarChart2 size={17} />}
              hint={isLoading ? 'Loading class data...' : selectedClass?.courseName || 'Selected class'}
            />
            <StatCard
              label="Attendance rate"
              value={isLoading ? '—' : attendanceRate}
              icon={<Users size={17} />}
              hint="Average across recorded sessions"
            />
            <StatCard
              label="Assignment velocity"
              value={isLoading ? '—' : velocity}
              icon={<TrendingUp size={17} />}
              hint="Submissions on the latest assignment"
            />
          </div>

          <Card className="table-panel">
            <div className="table-panel__head">
              <div>
                <div className="table-panel__heading">
                  <h2>Student performance</h2>
                  {selectedClass && (
                    <div className="table-panel__badges">
                      <Badge tone="accent">Code {selectedClass.joinCode}</Badge>
                      {!isLoading && (
                        <Badge tone="neutral">
                          {studentStats.length}{' '}
                          {studentStats.length === 1 ? 'student' : 'students'}
                        </Badge>
                      )}
                    </div>
                  )}
                </div>
                <p className="table-panel__subtitle">
                  Attendance and average grades for the selected class.
                </p>
              </div>

              <div className="table-controls">
                <div className="table-controls__select">
                  <Select
                    value={selectedClassId}
                    onChange={handleClassChange}
                    aria-label="Select class"
                    disabled={isLoading || classes.length === 0}
                  >
                    {classes.length === 0 && (
                      <option value="">{isLoading ? 'Loading classes...' : 'No classes'}</option>
                    )}
                    {classes.map((cls) => (
                      <option key={cls._id} value={cls._id}>
                        {cls.courseName}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="table-controls__search">
                  <Input
                    type="search"
                    icon={<Search size={15} />}
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    placeholder="Search students..."
                    aria-label="Search students"
                  />
                </div>
              </div>
            </div>

            {isLoading ? (
              <div aria-hidden="true">
                {[0, 1, 2, 3].map((row) => (
                  <div className="table-loading-row" key={row}>
                    <Skeleton width={34} height={34} radius="50%" />
                    <div className="skeleton-stack">
                      <Skeleton width="42%" height={13} />
                      <Skeleton width="60%" height={11} />
                    </div>
                    <Skeleton width={72} height={22} radius="999px" />
                    <Skeleton width={86} height={22} radius="999px" />
                  </div>
                ))}
              </div>
            ) : filteredStats.length === 0 ? (
              <EmptyState
                className="table-panel__empty"
                media={
                  <span className="empty-state-icon">
                    <Users size={21} />
                  </span>
                }
                title={searchQuery ? 'No students match your search' : 'No students enrolled yet'}
                description={
                  searchQuery
                    ? 'Try adjusting your search terms.'
                    : `Share join code ${selectedClass?.joinCode || ''} with students so they can enroll.`
                }
                actions={
                  searchQuery ? (
                    <Button variant="secondary" size="sm" onClick={() => setSearchQuery('')}>
                      Clear search
                    </Button>
                  ) : null
                }
              />
            ) : (
              <div className="data-table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th scope="col">Student</th>
                      <th scope="col">Attendance</th>
                      <th scope="col">Average grade</th>
                      <th scope="col">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredStats.map((stat) => {
                      const status = getGradeStatus(stat.avgGrade);
                      const attendanceLabel =
                        stat.attendanceRate !== null && stat.attendanceRate !== undefined
                          ? `${stat.attendanceRate.toFixed(1)}%`
                          : '—';
                      const gradeLabel =
                        stat.avgGrade !== null && stat.avgGrade !== undefined
                          ? `${stat.avgGrade.toFixed(1)}%`
                          : '—';

                      return (
                        <tr key={stat.studentId || stat.email || stat.fullName}>
                          <td>
                            <div className="data-table__person">
                              <Avatar name={stat.fullName || 'Student'} size="sm" tone="solid" />
                              <div>
                                <strong>{stat.fullName || 'Student'}</strong>
                                <small>{stat.email}</small>
                              </div>
                            </div>
                          </td>
                          <td>
                            <Badge tone={getAttendanceTone(stat.attendanceRate)}>
                              {attendanceLabel}
                            </Badge>
                          </td>
                          <td className="data-table__grade">{gradeLabel}</td>
                          <td>
                            <Badge tone={status.tone} dot>
                              {status.label}
                            </Badge>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}
    </Motion.div>
  );
};

export default Grading;
