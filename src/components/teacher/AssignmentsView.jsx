import React, { useContext, useEffect, useRef, useState } from 'react';
import { motion as Motion } from 'framer-motion';
import {
  ClipboardList,
  FileText,
  Image as ImageIcon,
  Plus,
  UploadCloud,
  X,
} from 'lucide-react';
import { apiFetch } from '../../config/api';
import { AppContext } from '../../context/AppContext';
import { staggerContainer } from '../../lib/motion';
import AssignmentCard from '../AssignmentCard';
import Alert from '../ui/Alert';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import Card from '../ui/Card';
import EmptyState from '../ui/EmptyState';
import { Field, Input, Select, Textarea } from '../ui/Field';
import IconButton from '../ui/IconButton';
import PageHeader from '../ui/PageHeader';

const EMPTY_FORM = { title: '', description: '', dueDate: '', lab: '', classId: '' };

const formatFileSize = (bytes) => {
  if (!bytes && bytes !== 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const AssignmentsView = ({ profileData }) => {
  const { currentUser, assignments, setAssignments } = useContext(AppContext);
  const [teacherClasses, setTeacherClasses] = useState([]);
  const [newAssignment, setNewAssignment] = useState(EMPTY_FORM);
  const [isDragging, setIsDragging] = useState(false);
  const [attachedFile, setAttachedFile] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const fileInputRef = useRef(null);

  useEffect(() => {
    const fetchAssignments = async () => {
      try {
        const res = await apiFetch('/api/assignments');
        if (res.ok) {
          const data = await res.json();
          setAssignments(data);
        }
      } catch (err) {
        console.error('Failed to fetch assignments:', err);
      }
    };
    fetchAssignments();
  }, [setAssignments]);

  useEffect(() => {
    const fetchClasses = async () => {
      try {
      const res = await apiFetch('/api/classes/me');
        if (res.ok) {
          const data = await res.json();
          setTeacherClasses(data);
          if (data.length > 0) {
            setNewAssignment((prev) => ({
              ...prev,
              lab: prev.lab || data[0].courseName,
              classId: prev.classId || data[0]._id,
            }));
          }
        }
      } catch (err) {
        console.error('Failed to fetch teacher classes:', err);
      }
    };
    fetchClasses();
  }, []);

  const chooseFile = (file) => {
    if (!file) return;
    setAttachedFile({
      raw: file,
      name: file.name,
      size: formatFileSize(file.size),
      type: file.type || '',
    });
  };

  const onDrop = (event) => {
    event.preventDefault();
    setIsDragging(false);
    chooseFile(event.dataTransfer.files?.[0]);
  };

  const onFileSelect = (event) => {
    chooseFile(event.target.files?.[0]);
    event.target.value = '';
  };

  const handleSaveAssignment = async (event) => {
    event.preventDefault();
    if (!newAssignment.title.trim() || !newAssignment.classId) return;

    setIsSaving(true);
    setFormError('');

    try {
      let fileToUpload = null;
      if (attachedFile?.raw) {
        const reader = new FileReader();
        await new Promise((resolve, reject) => {
          reader.onloadend = () => {
            fileToUpload = {
              name: attachedFile.raw.name,
              type: attachedFile.raw.type.includes('pdf')
                ? 'PDF Document'
                : attachedFile.raw.name.endsWith('.docx')
                  ? 'Word Document'
                  : 'Document',
              size: `${(attachedFile.raw.size / (1024 * 1024)).toFixed(2)} MB`,
              data: reader.result,
            };
            resolve();
          };
          reader.onerror = () => reject(new Error('Could not read the selected file.'));
          reader.readAsDataURL(attachedFile.raw);
        });
      }

      const payload = {
        title: newAssignment.title.trim(),
        className: newAssignment.lab,
        classId: newAssignment.classId,
        description: newAssignment.description.trim(),
        dueDate: newAssignment.dueDate,
        uploadedBy: currentUser?.fullName || profileData?.fullName || 'Teacher',
        userId: currentUser?.id || currentUser?._id || undefined,
        ...(fileToUpload
          ? {
              fileName: fileToUpload.name,
              fileType: fileToUpload.type,
              fileSize: fileToUpload.size,
              fileData: fileToUpload.data,
            }
          : {}),
      };

      const res = await apiFetch('/api/assignments/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || errData.error || 'Failed to post assignment.');
      }

      const saved = await res.json();
      setAssignments((prev) => [saved, ...prev.filter((item) => (item._id || item.id) !== saved._id)]);
      setNewAssignment({
        ...EMPTY_FORM,
        lab: teacherClasses[0]?.courseName || '',
        classId: teacherClasses[0]?._id || '',
      });
      setAttachedFile(null);
    } catch (err) {
      console.error('Save failed:', err);
      setFormError(err.message || 'Failed to post assignment. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Motion.div variants={staggerContainer} initial="hidden" animate="show">
      <PageHeader
        eyebrow="Coursework"
        title="Assignments"
        subtitle="Post coursework, attach reference materials, and review student submissions."
      />

      <div className="workspace-grid">
        <Card className="panel-card">
          <div className="panel-card__head">
            <h2>Post an assignment</h2>
            <p>Share instructions and an optional material file with your class.</p>
          </div>

          <form className="form-stack" onSubmit={handleSaveAssignment}>
            <Field label="Title" htmlFor="assignment-title">
              <Input
                id="assignment-title"
                type="text"
                placeholder="e.g. Cellular Respiration Worksheet"
                value={newAssignment.title}
                onChange={(event) =>
                  setNewAssignment((prev) => ({ ...prev, title: event.target.value }))
                }
                required
              />
            </Field>

            <Field label="Description" htmlFor="assignment-description">
              <Textarea
                id="assignment-description"
                placeholder="Instructions and expectations for students..."
                value={newAssignment.description}
                onChange={(event) =>
                  setNewAssignment((prev) => ({ ...prev, description: event.target.value }))
                }
                rows={3}
                required
              />
            </Field>

            <div className="form-row">
              <Field label="Class" htmlFor="assignment-class">
                <Select
                  id="assignment-class"
                  value={newAssignment.classId}
                  onChange={(event) => {
                    const selectedClass = teacherClasses.find((cls) => cls._id === event.target.value);
                    setNewAssignment((prev) => ({
                      ...prev,
                      classId: event.target.value,
                      lab: selectedClass ? selectedClass.courseName : '',
                    }));
                  }}
                  required
                >
                  <option value="" disabled>
                    Select class
                  </option>
                  {teacherClasses.map((cls) => (
                    <option key={cls._id} value={cls._id}>
                      {cls.courseName}
                    </option>
                  ))}
                </Select>
              </Field>

              <Field label="Due date" htmlFor="assignment-due-date">
                <Input
                  id="assignment-due-date"
                  type="date"
                  value={newAssignment.dueDate}
                  onChange={(event) =>
                    setNewAssignment((prev) => ({ ...prev, dueDate: event.target.value }))
                  }
                  required
                />
              </Field>
            </div>

            {!newAssignment.classId && (
              <Alert tone="warning">
                Create a class first from My Classes so students can receive this assignment.
              </Alert>
            )}

            <Field label="Attach materials" htmlFor="assignment-file" optional>
              <input
                id="assignment-file"
                ref={fileInputRef}
                type="file"
                className="sr-only"
                accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                onChange={onFileSelect}
              />
              <div
                className={`upload-dropzone${isDragging ? ' is-dragging' : ''}`}
                role="button"
                tabIndex={0}
                onClick={() => fileInputRef.current?.click()}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                onDragOver={(event) => {
                  event.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={onDrop}
              >
                <UploadCloud size={24} />
                <span className="upload-dropzone__title">
                  Drag &amp; drop a file here, or click to browse
                </span>
                <span className="upload-dropzone__hint">PDF, DOCX, JPG, or PNG</span>
              </div>
            </Field>

            {attachedFile && (
              <div className="uploaded-file">
                <div className="uploaded-file__info">
                  {attachedFile.type.includes('image') ? (
                    <ImageIcon size={15} />
                  ) : (
                    <FileText size={15} />
                  )}
                  <span className="uploaded-file__name">{attachedFile.name}</span>
                  <span className="uploaded-file__size">{attachedFile.size}</span>
                </div>
                <IconButton
                  label="Remove attachment"
                  size="sm"
                  onClick={() => setAttachedFile(null)}
                >
                  <X size={15} />
                </IconButton>
              </div>
            )}

            {formError && <Alert tone="danger">{formError}</Alert>}

            <Button
              type="submit"
              variant="primary"
              fullWidth
              loading={isSaving}
              disabled={!newAssignment.classId}
              iconLeft={!isSaving ? <Plus size={16} /> : null}
            >
              {isSaving ? 'Posting...' : 'Post assignment'}
            </Button>
          </form>
        </Card>

        <section className="workspace-col" aria-labelledby="active-assignments-title">
          <div className="ui-section-head">
            <h2 className="ui-section-title" id="active-assignments-title">
              Active assignments
            </h2>
            <Badge tone="neutral">
              {assignments.length} {assignments.length === 1 ? 'assignment' : 'assignments'}
            </Badge>
          </div>

          {assignments.length === 0 ? (
            <EmptyState
              media={
                <span className="empty-state-icon">
                  <ClipboardList size={22} />
                </span>
              }
              title="No assignments posted yet"
              description="Post your first assignment using the form to share instructions and materials with your students."
            />
          ) : (
            <Motion.div
              className="assignment-list"
              variants={staggerContainer}
              initial="hidden"
              animate="show"
            >
              {assignments.map((assignment) => (
                <AssignmentCard
                  key={assignment._id || assignment.id}
                  assignment={assignment}
                  role="Teacher"
                  profileData={profileData}
                />
              ))}
            </Motion.div>
          )}
        </section>
      </div>
    </Motion.div>
  );
};

export default AssignmentsView;
