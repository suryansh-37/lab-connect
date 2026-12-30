import React, { useState } from 'react';
import { motion as Motion } from 'framer-motion';
import {
  Activity,
  ChevronDown,
  MessageSquare,
  TrendingUp,
  Users,
  Zap,
} from 'lucide-react';
import { students } from '../../data/mockData';
import { staggerContainer, staggerItem } from '../../lib/motion';
import Avatar from '../ui/Avatar';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import Card from '../ui/Card';
import EmptyState from '../ui/EmptyState';
import PageHeader from '../ui/PageHeader';
import StatCard from '../ui/StatCard';

const statusTone = (status) => {
  if (status === 'Excellent') return 'success';
  if (status === 'On Track') return 'warning';
  return 'danger';
};

const average = (values) =>
  values.length === 0 ? 0 : Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);

export const Engagement = () => {
  const [openId, setOpenId] = useState(null);
  const activeNow = students.filter((student) => student.lastActive.includes('Now')).length;
  const totalChats = students.reduce((sum, student) => sum + (student.chat || 0), 0);
  const avgEngagement = average(students.map((student) => student.engagement || 0));

  return (
    <Motion.div variants={staggerContainer} initial="hidden" animate="show">
      <PageHeader
        eyebrow="Student Insights"
        title="Engagement audit"
        subtitle="Monitor participation, activity scores, and communication across your students."
      />

      <div className="screen-stats">
        <StatCard
          label="Students tracked"
          value={students.length}
          icon={<Users size={16} />}
          hint="Across active classes"
        />
        <StatCard
          label="Average engagement"
          value={`${avgEngagement}%`}
          icon={<TrendingUp size={16} />}
          hint="Activity score average"
        />
        <StatCard
          label="Active now"
          value={activeNow}
          icon={<Activity size={16} />}
          hint="Recently seen in the last few minutes"
        />
        <StatCard
          label="Chat interactions"
          value={totalChats}
          icon={<MessageSquare size={16} />}
          hint="Across all students"
        />
      </div>

      {students.length === 0 ? (
        <Card>
          <EmptyState
            title="No student data yet"
            description="Student engagement will appear here once classes are active."
          />
        </Card>
      ) : (
        <div className="engagement-grid">
          {students.map((student) => {
            const isOpen = openId === student.id;
            const isOnline = student.lastActive.includes('Now');
            const detailsId = `engagement-details-${student.id}`;
            return (
              <Card key={student.id} className="engagement-card" variants={staggerItem}>
                <div className="engagement-card__head">
                  <Avatar name={student.name} size="md" tone="solid" />
                  <div className="engagement-card__meta">
                    <h3>{student.name}</h3>
                    <span
                      className={`engagement-card__active${isOnline ? ' is-online' : ''}`}
                    >
                      <i className="engagement-status-dot" aria-hidden="true" />
                      {student.lastActive}
                    </span>
                  </div>
                  <Badge tone={statusTone(student.status)}>{student.status}</Badge>
                </div>

                <div className="engagement-metrics">
                  <div className="engagement-metric">
                    <span className="engagement-metric__icon engagement-metric__icon--warning">
                      <Zap size={16} />
                    </span>
                    <span className="engagement-metric__value">{student.engagement}%</span>
                    <span className="engagement-metric__label">Activity score</span>
                  </div>
                  <div className="engagement-metric">
                    <span className="engagement-metric__icon engagement-metric__icon--accent">
                      <MessageSquare size={16} />
                    </span>
                    <span className="engagement-metric__value">{student.chat}</span>
                    <span className="engagement-metric__label">Chat interactions</span>
                  </div>
                </div>

                {isOpen && (
                  <div className="engagement-card__details" id={detailsId}>
                    <div className="engagement-detail">
                      <span>Average grade</span>
                      <strong>{student.grade}</strong>
                    </div>
                    <div className="engagement-detail">
                      <span>Attendance</span>
                      <strong>{student.att}</strong>
                    </div>
                    <div className="engagement-detail">
                      <span>Assignment completion</span>
                      <strong>{student.comp}%</strong>
                    </div>
                    <div className="engagement-detail">
                      <span>Support tickets</span>
                      <strong>{student.issues}</strong>
                    </div>
                    <div className="engagement-detail">
                      <span>Student ID</span>
                      <strong>{student.id}</strong>
                    </div>
                    <div className="engagement-detail">
                      <span>Last active</span>
                      <strong>{student.lastActive}</strong>
                    </div>
                  </div>
                )}

                <Button
                  variant="secondary"
                  fullWidth
                  iconRight={<ChevronDown size={15} />}
                  className={`engagement-card__toggle${isOpen ? ' is-open' : ''}`}
                  aria-expanded={isOpen}
                  aria-controls={detailsId}
                  onClick={() => setOpenId(isOpen ? null : student.id)}
                >
                  {isOpen ? 'Hide student snapshot' : 'View student snapshot'}
                </Button>
              </Card>
            );
          })}
        </div>
      )}
    </Motion.div>
  );
};

export const Performance = () => (
  <Motion.div variants={staggerContainer} initial="hidden" animate="show">
    <PageHeader
      eyebrow="Student Insights"
      title="Student achievement matrix"
      subtitle="Compare grades, assignment completion, subject mastery, and support needs."
    />

    <Card className="insights-table-card">
      {students.length === 0 ? (
        <EmptyState
          title="No performance data yet"
          description="Grades and completion metrics will appear once assignments are graded."
        />
      ) : (
        <div className="table-responsive">
          <table className="insights-table">
            <thead>
              <tr>
                <th>Student</th>
                <th>Average grade</th>
                <th>Assignment completion</th>
                <th>Subject mastery</th>
                <th>Support tickets</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {students.map((student) => (
                <tr key={student.id}>
                  <td>
                    <div className="insights-table__person">
                      <Avatar name={student.name} size="sm" tone="solid" />
                      <div>
                        <strong>{student.name}</strong>
                        <span>ID {student.id}</span>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span className="insights-table__grade">{student.grade}</span>
                  </td>
                  <td>
                    <div className="insights-table__progress">
                      <div className="insights-table__track">
                        <span style={{ width: `${student.comp}%` }} />
                      </div>
                      <span className="insights-table__percent">{student.comp}%</span>
                    </div>
                  </td>
                  <td>
                    <span className="insights-table__mastery">{student.comp}%</span>
                  </td>
                  <td>
                    <span className={`insights-table__issues${student.issues > 1 ? ' is-high' : ''}`}>
                      {student.issues}
                    </span>
                  </td>
                  <td>
                    <Badge tone={statusTone(student.status)}>{student.status}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  </Motion.div>
);
