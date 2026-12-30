import React, { useContext, useRef, useState } from 'react';
import { AnimatePresence, motion as Motion } from 'framer-motion';
import {
  CheckCircle,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  FileText,
  Pencil,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { apiFetch } from '../config/api';
import { AppContext } from '../context/AppContext';
import { useConfirm } from '../context/ConfirmContext';
import { staggerItem } from '../lib/motion';
import Avatar from './ui/Avatar';
import Button from './ui/Button';
import { Input, Textarea } from './ui/Field';
import IconButton from './ui/IconButton';
import Skeleton from './ui/Skeleton';

const formatDueDate = (value) => {
  if (!value) return 'No due date';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value));
  if (match) {
    const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }
  return String(value);
};

const toDateInputValue = (value) => {
  if (!value) return '';
  const raw = String(value);
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
};

const AssignmentCard = ({ assignment, role, profileData }) => {
  const { assignments, setAssignments } = useContext(AppContext);
  const confirm = useConfirm();
  const assignmentKey = assignment._id || assignment.id;
  const studentId = profileData?._id || profileData?.id;
  const maxPoints = assignment.points || 100;

  const existingSubmission = (assignment.submissions || []).find((sub) => {
    const subStudentId = sub.studentId?._id || sub.studentId;
    return Boolean(studentId && subStudentId) && String(subStudentId) === String(studentId);
  });

  const [showSubmissions, setShowSubmissions] = useState(false);
  const [submissionData, setSubmissionData] = useState([]);
  const [isLoadingSubmissions, setIsLoadingSubmissions] = useState(false);
  const [submissionsError, setSubmissionsError] = useState('');
  const [submittedFile, setSubmittedFile] = useState(existingSubmission?.fileName || null);
  const [justResubmitted, setJustResubmitted] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({
    title: assignment.title || '',
    description: assignment.description || '',
    dueDate: toDateInputValue(assignment.dueDate),
    points: assignment.points || 100,
  });
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [editError, setEditError] = useState('');
  const [gradeDrafts, setGradeDrafts] = useState({});
  const [savingGradeId, setSavingGradeId] = useState(null);
  const [gradeError, setGradeError] = useState('');
  const fileInputRef = useRef(null);

  const fetchSubmissions = async () => {
    try {
      setIsLoadingSubmissions(true);
      setSubmissionsError('');
      const res = await apiFetch(`/api/submissions/${assignmentKey}`);
      if (!res.ok) throw new Error('Failed to fetch submissions');
      const data = await res.json();
      setSubmissionData(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to fetch submissions:', err);
      setSubmissionsError('Unable to load submissions.');
    } finally {
      setIsLoadingSubmissions(false);
    }
  };

  const toggleSubmissions = () => {
    const next = !showSubmissions;
    setShowSubmissions(next);
    setGradeError('');
    if (next) fetchSubmissions();
  };

  const handleFileUpload = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setSubmitError('');
    const reader = new FileReader();

    reader.onloadend = async () => {
      try {
        const res = await apiFetch(`/api/assignments/${assignmentKey}/submit`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fileUrl: reader.result, fileName: file.name }),
        });

        if (res.ok) {
          setSubmittedFile(file.name);
          setJustResubmitted(true);
        } else {
          const errData = await res.json().catch(() => ({}));
          setSubmitError(errData.message || 'Upload failed. Please try again.');
        }
      } catch (err) {
        console.error('Upload failed:', err);
        setSubmitError('Upload failed. Please check your connection and try again.');
      } finally {
        setIsUploading(false);
      }
    };

    reader.onerror = () => {
      setSubmitError('Could not read the selected file.');
      setIsUploading(false);
    };

    reader.readAsDataURL(file);
    event.target.value = '';
  };

  const handleDeleteAssignment = async () => {
    const confirmed = await confirm({
      title: 'Delete assignment?',
      message: `"${assignment.title}" will be removed. Student submissions for this assignment will also be deleted.`,
      confirmLabel: 'Delete assignment',
      cancelLabel: 'Cancel',
      tone: 'danger',
    });
    if (!confirmed) return;
    try {
      setIsDeleting(true);
      const res = await apiFetch(`/api/assignments/${assignmentKey}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setAssignments(assignments.filter((item) => (item._id || item.id) !== assignmentKey));
      }
    } catch (err) {
      console.error('Failed to delete assignment:', err);
    } finally {
      setIsDeleting(false);
    }
  };

  const openEditForm = () => {
    setEditForm({
      title: assignment.title || '',
      description: assignment.description || '',
      dueDate: toDateInputValue(assignment.dueDate),
      points: assignment.points || 100,
    });
    setEditError('');
    setIsEditing(true);
  };

  const handleSaveEdit = async (event) => {
    event.preventDefault();
    if (!editForm.title.trim()) {
      setEditError('Title is required.');
      return;
    }
    setIsSavingEdit(true);
    setEditError('');
    try {
      const res = await apiFetch(`/api/assignments/${assignmentKey}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: editForm.title.trim(),
          description: editForm.description.trim(),
          dueDate: editForm.dueDate,
          points: Number(editForm.points),
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || 'Assignment could not be updated.');
      }
      const saved = await res.json();
      setAssignments(
        assignments.map((item) =>
          (item._id || item.id) === assignmentKey ? { ...item, ...saved } : item
        )
      );
      setIsEditing(false);
    } catch (err) {
      console.error('Failed to update assignment:', err);
      setEditError(err.message || 'Assignment could not be updated.');
    } finally {
      setIsSavingEdit(false);
    }
  };

  const getGradeDraft = (sub) => {
    const id = sub._id || String(sub.studentId?._id || sub.studentId);
    const draft = gradeDrafts[id];
    if (draft) return draft;
    return {
      score: sub.score !== undefined && sub.score !== null ? String(sub.score) : '',
      feedback: sub.feedback || '',
    };
  };

  const updateGradeDraft = (sub, field, value) => {
    const id = sub._id || String(sub.studentId?._id || sub.studentId);
    setGradeDrafts((prev) => ({
      ...prev,
      [id]: { ...getGradeDraft(sub), ...(prev[id] || {}), [field]: value },
    }));
  };

  const handleSaveGrade = async (sub) => {
    const studentIdValue = sub.studentId?._id || sub.studentId;
    const draft = getGradeDraft(sub);
    const scoreValue = Number(draft.score);
    if (draft.score === '' || !Number.isFinite(scoreValue)) {
      setGradeError('Enter a numeric score before saving.');
      return;
    }
    if (scoreValue < 0 || scoreValue > maxPoints) {
      setGradeError(`Score must be between 0 and ${maxPoints}.`);
      return;
    }
    const draftId = sub._id || String(studentIdValue);
    setSavingGradeId(draftId);
    setGradeError('');
    try {
      const res = await apiFetch(
        `/api/submissions/${assignmentKey}/students/${studentIdValue}/grade`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ score: scoreValue, feedback: draft.feedback || '' }),
        }
      );
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || 'Grade could not be saved.');
      }
      const saved = await res.json();
      setSubmissionData((prev) =>
        prev.map((item) =>
          (item._id || String(item.studentId?._id || item.studentId)) === draftId
            ? { ...item, score: saved.score, feedback: saved.feedback, graded: true, gradedAt: saved.gradedAt }
            : item
        )
      );
      setGradeDrafts((prev) => ({
        ...prev,
        [draftId]: { score: String(saved.score), feedback: saved.feedback || '' },
      }));
    } catch (err) {
      console.error('Failed to save grade:', err);
      setGradeError(err.message || 'Grade could not be saved.');
    } finally {
      setSavingGradeId(null);
    }
  };

  const submissionCount = isLoadingSubmissions
    ? assignment.submissions?.length || 0
    : submissionData.length || assignment.submissions?.length || 0;

  const gradedInfo =
    !justResubmitted &&
    existingSubmission &&
    (existingSubmission.graded ||
      (existingSubmission.score !== undefined && existingSubmission.score !== null))
      ? existingSubmission
      : null;
  const gradedPercent =
    gradedInfo && gradedInfo.score !== undefined && gradedInfo.score !== null
      ? Math.round((gradedInfo.score / maxPoints) * 100)
      : null;

  return (
    <Motion.div variants={staggerItem} className="ui-card assignment-card">
      <div className="assignment-card__head">
        <div className="assignment-card__identity">
          <span className="assignment-card__icon">
            <FileText size={18} />
          </span>
          <div className="assignment-card__heading">
            <h3 className="assignment-card__title">{assignment.title}</h3>
            <div className="assignment-card__meta">
              <span>{assignment.className || assignment.lab || 'General'}</span>
              <span>· {maxPoints} pts</span>
              {assignment.fileData && (
                <a
                  href={assignment.fileData}
                  download={assignment.fileName || 'Assignment materials'}
                >
                  <Download size={13} />
                  {assignment.fileName || 'Download materials'}
                </a>
              )}
            </div>
          </div>
        </div>

        {role === 'Teacher' && (
          <div className="assignment-card__actions">
            <IconButton
              label={`Edit ${assignment.title}`}
              size="sm"
              onClick={() => (isEditing ? setIsEditing(false) : openEditForm())}
            >
              <Pencil size={16} />
            </IconButton>
            <IconButton
              label={`Delete ${assignment.title}`}
              size="sm"
              className="icon-btn--danger"
              disabled={isDeleting}
              onClick={handleDeleteAssignment}
            >
              <Trash2 size={16} />
            </IconButton>
          </div>
        )}
      </div>

      {isEditing && (
        <form className="assignment-edit form-stack" onSubmit={handleSaveEdit}>
          <Input
            type="text"
            value={editForm.title}
            onChange={(event) => setEditForm((prev) => ({ ...prev, title: event.target.value }))}
            placeholder="Assignment title"
            aria-label="Assignment title"
            required
          />
          <Textarea
            rows={2}
            value={editForm.description}
            onChange={(event) =>
              setEditForm((prev) => ({ ...prev, description: event.target.value }))
            }
            placeholder="Instructions for students..."
            aria-label="Assignment description"
          />
          <div className="form-row">
            <Input
              type="date"
              value={editForm.dueDate}
              onChange={(event) =>
                setEditForm((prev) => ({ ...prev, dueDate: event.target.value }))
              }
              aria-label="Due date"
            />
            <Input
              type="number"
              min="1"
              max="10000"
              value={editForm.points}
              onChange={(event) =>
                setEditForm((prev) => ({ ...prev, points: event.target.value }))
              }
              aria-label="Points"
              placeholder="Points"
            />
          </div>
          {editError && (
            <p className="assignment-card__error" role="alert">
              {editError}
            </p>
          )}
          <div className="assignment-edit__actions">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              iconLeft={<X size={14} />}
              onClick={() => setIsEditing(false)}
              disabled={isSavingEdit}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={isSavingEdit}
              iconLeft={!isSavingEdit ? <Save size={14} /> : null}
            >
              {isSavingEdit ? 'Saving...' : 'Save changes'}
            </Button>
          </div>
        </form>
      )}

      {assignment.description && (
        <p className="assignment-card__desc">{assignment.description}</p>
      )}

      {role === 'Student' && gradedInfo && (
        <div className="assignment-grade">
          <div className="assignment-grade__head">
            <CheckCircle size={15} />
            <strong>
              Graded: {gradedInfo.score}/{maxPoints}
            </strong>
            {gradedPercent !== null && (
              <span className="assignment-grade__pct">{gradedPercent}%</span>
            )}
          </div>
          {gradedInfo.feedback && (
            <p className="assignment-grade__feedback">
              <span>Instructor feedback:</span> {gradedInfo.feedback}
            </p>
          )}
        </div>
      )}

      {role === 'Student' && justResubmitted && submittedFile && (
        <p className="assignment-grade__resubmitted">Resubmitted — awaiting grade.</p>
      )}

      <div className="assignment-card__footer">
        <span className="assignment-card__due">
          <Clock size={15} />
          Due {formatDueDate(assignment.dueDate)}
        </span>

        {role === 'Student' && (
          <div className="assignment-card__footer-actions">
            {submittedFile && (
              <span className="assignment-upload-state">
                <CheckCircle size={15} />
                <span>{submittedFile}</span>
              </span>
            )}
            <input
              ref={fileInputRef}
              type="file"
              className="sr-only"
              accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
              onChange={handleFileUpload}
            />
            <Button
              variant={submittedFile ? 'secondary' : 'primary'}
              size="sm"
              loading={isUploading}
              iconLeft={!isUploading ? <Upload size={14} /> : null}
              onClick={() => fileInputRef.current?.click()}
            >
              {isUploading ? 'Uploading...' : submittedFile ? 'Resubmit' : 'Submit work'}
            </Button>
          </div>
        )}

        {role === 'Teacher' && (
          <Button
            variant="secondary"
            size="sm"
            iconRight={showSubmissions ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            onClick={toggleSubmissions}
          >
            {showSubmissions
              ? 'Hide submissions'
              : `View submissions${submissionCount ? ` (${submissionCount})` : ''}`}
          </Button>
        )}
      </div>

      {submitError && (
        <p className="assignment-card__error" role="alert">
          {submitError}
        </p>
      )}

      <AnimatePresence initial={false}>
        {role === 'Teacher' && showSubmissions && (
          <Motion.div
            className="submissions-panel"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="submissions-panel__inner">
              <h4 className="submissions-panel__title">Submissions</h4>

              {gradeError && (
                <p className="assignment-card__error" role="alert">
                  {gradeError}
                </p>
              )}

              {isLoadingSubmissions ? (
                <div className="assignment-list">
                  {[0, 1].map((item) => (
                    <Skeleton key={item} height={44} radius="8px" />
                  ))}
                </div>
              ) : submissionsError ? (
                <p className="assignment-card__error" role="alert">
                  {submissionsError}
                </p>
              ) : submissionData.length === 0 ? (
                <p className="submissions-panel__empty">No submissions yet.</p>
              ) : (
                submissionData.map((sub) => {
                  const fileLink = sub.fileData || sub.fileUrl;
                  const rowId = sub._id || String(sub.studentId?._id || sub.studentId);
                  const draft = getGradeDraft(sub);
                  const isGraded =
                    sub.graded || (sub.score !== undefined && sub.score !== null);
                  return (
                    <div className="submission-item" key={rowId}>
                      <div className="submission-row">
                        <div className="submission-row__person">
                          <Avatar name={sub.studentName || 'Student'} size="sm" tone="solid" />
                          <div className="submission-row__meta">
                            <strong>{sub.studentName || 'Student'}</strong>
                            <span>{sub.fileName}</span>
                          </div>
                        </div>
                        <div className="submission-row__side">
                          <span>
                            {sub.submittedAt
                              ? new Date(sub.submittedAt).toLocaleString('en-US', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                  month: 'short',
                                  day: 'numeric',
                                })
                              : ''}
                          </span>
                          {isGraded && (
                            <span className="submission-graded-tag">
                              {sub.score}/{maxPoints}
                            </span>
                          )}
                          {fileLink && (
                            <a
                              className="submission-download"
                              href={fileLink}
                              download={sub.fileName || 'submission'}
                              aria-label={`Download ${sub.fileName || 'submission'}`}
                              title={`Download ${sub.fileName || 'submission'}`}
                            >
                              <Download size={15} />
                            </a>
                          )}
                        </div>
                      </div>
                      <div className="submission-grade">
                        <Input
                          type="number"
                          min="0"
                          max={maxPoints}
                          value={draft.score}
                          onChange={(event) => updateGradeDraft(sub, 'score', event.target.value)}
                          placeholder={`Score /${maxPoints}`}
                          aria-label={`Score for ${sub.studentName || 'student'}`}
                          className="submission-grade__score"
                        />
                        <Input
                          type="text"
                          value={draft.feedback}
                          onChange={(event) =>
                            updateGradeDraft(sub, 'feedback', event.target.value)
                          }
                          placeholder="Feedback for the student..."
                          aria-label={`Feedback for ${sub.studentName || 'student'}`}
                          className="submission-grade__feedback"
                        />
                        <Button
                          variant="primary"
                          size="sm"
                          loading={savingGradeId === rowId}
                          onClick={() => handleSaveGrade(sub)}
                        >
                          {savingGradeId === rowId ? 'Saving...' : isGraded ? 'Update grade' : 'Save grade'}
                        </Button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </Motion.div>
        )}
      </AnimatePresence>
    </Motion.div>
  );
};

export default AssignmentCard;
