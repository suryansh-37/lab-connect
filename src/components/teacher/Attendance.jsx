import React, { useEffect, useState } from 'react';
import { motion as Motion } from 'framer-motion';
import {
  AlertCircle,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  RefreshCw,
  Save,
  Users,
  XCircle,
} from 'lucide-react';
import { API_BASE_URL } from '../../config/api';
import { staggerContainer } from '../../lib/motion';
import Alert from '../ui/Alert';
import Avatar from '../ui/Avatar';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import Card from '../ui/Card';
import EmptyState from '../ui/EmptyState';
import { Field, Input, Select } from '../ui/Field';
import PageHeader from '../ui/PageHeader';
import Skeleton from '../ui/Skeleton';

const Attendance = () => {
  const [classes, setClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [attendance, setAttendance] = useState({});
  const [targetDate, setTargetDate] = useState(new Date().toISOString().split('T')[0]);
  const [showSuccess, setShowSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const fetchClasses = async () => {
    setIsLoading(true);
    setErrorMsg('');
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE_URL}/api/classes/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Failed to load classes.');
      const data = await res.json();
      const list = Array.isArray(data) ? data : [];
      setClasses(list);
      setSelectedClassId((prev) => prev || list[0]?._id || '');
    } catch (err) {
      console.error('Error fetching classes:', err);
      setErrorMsg('Unable to load your classes right now.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchClasses();
  }, []);

  const selectedClass = classes.find((cls) => cls._id === selectedClassId);
  const students = selectedClass?.enrolledStudents || [];

  const markStudent = (studentId, status) => {
    setAttendance((prev) => ({ ...prev, [studentId]: status }));
    setShowSuccess(false);
  };

  const markAllAs = (status) => {
    const updated = {};
    students.forEach((student) => {
      updated[student._id] = status;
    });
    setAttendance(updated);
    setShowSuccess(false);
  };

  const handleSave = async () => {
    if (!selectedClassId || Object.keys(attendance).length === 0) return;
    setIsSaving(true);
    setErrorMsg('');
    setShowSuccess(false);
    try {
      const token = localStorage.getItem('token');
      const formattedRecords = Object.keys(attendance).map((studentId) => ({
        studentId,
        status: attendance[studentId],
      }));

      const res = await fetch(`${API_BASE_URL}/api/classes/${selectedClassId}/attendance`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          date: targetDate,
          records: formattedRecords,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || 'Failed to save attendance.');
      }

      setShowSuccess(true);
      window.setTimeout(() => setShowSuccess(false), 3500);
    } catch (err) {
      console.error('Error saving attendance:', err);
      setErrorMsg(err.message || 'Network error saving attendance.');
    } finally {
      setIsSaving(false);
    }
  };

  const presentCount = students.filter((student) => attendance[student._id] === 'present').length;
  const absentCount = students.filter((student) => attendance[student._id] === 'absent').length;
  const markedCount = presentCount + absentCount;

  return (
    <Motion.div variants={staggerContainer} initial="hidden" animate="show">
      <PageHeader
        eyebrow="Workspace"
        title="Attendance"
        subtitle="Mark daily attendance for a class and keep records in sync."
        actions={
          selectedClass ? (
            <Badge tone="neutral">
              {selectedClass.courseName} · {students.length} {students.length === 1 ? 'student' : 'students'}
            </Badge>
          ) : null
        }
      />

      {errorMsg && (
        <Alert
          tone="danger"
          icon={<AlertCircle size={16} />}
          className="screen-alert"
        >
          <div className="calendar-alert">
            <span>{errorMsg}</span>
            {classes.length === 0 && (
              <Button
                variant="secondary"
                size="sm"
                iconLeft={<RefreshCw size={14} />}
                onClick={fetchClasses}
              >
                Try again
              </Button>
            )}
          </div>
        </Alert>
      )}

      <Card className="attendance-panel">
        <div className="attendance-controls">
          <div className="attendance-controls__fields">
            <Field label="Date" htmlFor="attendance-date">
              <Input
                id="attendance-date"
                type="date"
                icon={<CalendarDays size={15} />}
                value={targetDate}
                onChange={(event) => {
                  setTargetDate(event.target.value);
                  setShowSuccess(false);
                }}
              />
            </Field>
            <Field label="Class" htmlFor="attendance-class">
              {isLoading ? (
                <Skeleton width="100%" height={40} radius="8px" />
              ) : classes.length === 0 ? (
                <Input id="attendance-class" value="No active classes" disabled />
              ) : (
                <Select
                  id="attendance-class"
                  icon={<BookOpen size={15} />}
                  value={selectedClassId}
                  onChange={(event) => {
                    setSelectedClassId(event.target.value);
                    setAttendance({});
                    setShowSuccess(false);
                  }}
                >
                  {classes.map((cls) => (
                    <option key={cls._id} value={cls._id}>
                      {cls.courseName}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </div>

          {students.length > 0 && (
            <div className="attendance-controls__bulk">
              <Button
                variant="secondary"
                size="sm"
                iconLeft={<CheckCircle2 size={14} />}
                onClick={() => markAllAs('present')}
              >
                Mark all present
              </Button>
              <Button
                variant="secondary"
                size="sm"
                iconLeft={<XCircle size={14} />}
                onClick={() => markAllAs('absent')}
              >
                Mark all absent
              </Button>
            </div>
          )}
        </div>

        {isLoading ? (
          <div className="attendance-list" aria-hidden="true">
            {[0, 1, 2].map((item) => (
              <div className="attendance-row" key={item}>
                <div className="attendance-row__person">
                  <Skeleton width={36} height={36} radius="50%" />
                  <div>
                    <Skeleton width={140} height={14} />
                    <Skeleton width={190} height={11} />
                  </div>
                </div>
                <Skeleton width={160} height={34} radius="8px" />
              </div>
            ))}
          </div>
        ) : classes.length === 0 ? (
          <EmptyState
            media={
              <span className="empty-state-icon">
                <BookOpen size={22} />
              </span>
            }
            title="No classes yet"
            description="Create a class from My Classes before marking attendance."
          />
        ) : students.length === 0 ? (
          <EmptyState
            media={
              <span className="empty-state-icon">
                <Users size={22} />
              </span>
            }
            title="No students enrolled"
            description={
              selectedClass?.joinCode
                ? `Share the join code ${selectedClass.joinCode} with your students so they can register.`
                : 'Share your class join code with students so they can register.'
            }
          />
        ) : (
          <>
            <div className="attendance-list">
              {students.map((student) => {
                const studentId = student?._id || student;
                const studentName = student?.fullName || student?.name || 'Unknown Student';
                const status = attendance[studentId];
                return (
                  <div
                    key={studentId}
                    className={`attendance-row${status ? ` is-${status}` : ''}`}
                  >
                    <div className="attendance-row__person">
                      <Avatar name={studentName} size="md" />
                      <div>
                        <strong>{studentName}</strong>
                        {student?.email && <span>{student.email}</span>}
                      </div>
                    </div>
                    <div className="attendance-row__actions">
                      <button
                        type="button"
                        className={`attendance-toggle attendance-toggle--present${status === 'present' ? ' is-active' : ''}`}
                        onClick={() => markStudent(studentId, 'present')}
                        aria-pressed={status === 'present'}
                        aria-label={`Mark ${studentName} present`}
                      >
                        <CheckCircle2 size={15} />
                        Present
                      </button>
                      <button
                        type="button"
                        className={`attendance-toggle attendance-toggle--absent${status === 'absent' ? ' is-active' : ''}`}
                        onClick={() => markStudent(studentId, 'absent')}
                        aria-pressed={status === 'absent'}
                        aria-label={`Mark ${studentName} absent`}
                      >
                        <XCircle size={15} />
                        Absent
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="attendance-footer">
              <p className="attendance-footer__summary">
                {markedCount === 0
                  ? 'No students marked yet. Choose present or absent for each row.'
                  : `${presentCount} present · ${absentCount} absent · ${students.length - markedCount} unmarked`}
              </p>
              <div className="attendance-footer__actions">
                {showSuccess && (
                  <Alert tone="success" icon={<CheckCircle2 size={16} />}>
                    Attendance saved for {selectedClass?.courseName}.
                  </Alert>
                )}
                <Button
                  variant="primary"
                  loading={isSaving}
                  disabled={markedCount === 0}
                  iconLeft={!isSaving ? <Save size={16} /> : null}
                  onClick={handleSave}
                >
                  {isSaving ? 'Saving...' : 'Save attendance'}
                </Button>
              </div>
            </div>
          </>
        )}
      </Card>
    </Motion.div>
  );
};

export default Attendance;
