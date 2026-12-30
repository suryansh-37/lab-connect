import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { AnimatePresence, motion as Motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  ChevronRight,
  CalendarDays,
  Check,
  Copy,
  Download,
  FileText,
  Info,
  Plus,
  Send,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import { API_BASE_URL, apiFetch } from '../config/api';
import { JITSI_DOMAIN } from '../config/jitsi';
import { isTemporarySession } from '../lib/sessions';
import { staggerContainer } from '../lib/motion';
import Alert from './ui/Alert';
import Avatar from './ui/Avatar';
import Badge from './ui/Badge';
import Button from './ui/Button';
import Card from './ui/Card';
import { useConfirm } from '../context/ConfirmContext';
import EmptyState from './ui/EmptyState';
import { Field, Input, Textarea } from './ui/Field';
import IconButton from './ui/IconButton';
import Skeleton from './ui/Skeleton';
import Tabs from './ui/Tabs';

const getStoredUser = () => {
  try {
    const raw = localStorage.getItem('user');
    return raw ? JSON.parse(raw) : null;
  } catch (err) {
    console.error('Unable to read stored user', err);
    return null;
  }
};

const parseDate = (value) => {
  if (!value) return null;
  const date = new Date(typeof value === 'string' && value.length === 10 ? `${value}T00:00:00` : value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const formatDate = (value) => {
  const date = parseDate(value);
  return date ? date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '';
};

const formatFileSize = (bytes) => {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const detectFileType = (file) => {
  if (file.type.includes('pdf')) return 'PDF Document';
  if (file.name.endsWith('.docx') || file.name.endsWith('.doc')) return 'Microsoft Word';
  if (file.name.endsWith('.pptx') || file.name.endsWith('.ppt')) return 'PowerPoint';
  if (file.name.endsWith('.xlsx') || file.name.endsWith('.xls')) return 'Spreadsheet';
  return 'Document';
};

const readFileAsDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('File could not be read.'));
    reader.readAsDataURL(file);
  });

const hasRealAttachment = (post) =>
  Boolean(post?.attachment && post?.fileData && post.fileData !== 'No Data');

const ClassStream = ({ subject, onBack, onOpenRoom }) => {
  const { classId } = useParams();
  const confirm = useConfirm();
  const [classData, setClassData] = useState(null);
  const [activeTab, setActiveTab] = useState('stream');
  const [uploadedPosts, setUploadedPosts] = useState([]);
  const [streamPosts, setStreamPosts] = useState([]);
  const [announcementText, setAnnouncementText] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isPosting, setIsPosting] = useState(false);
  const [feedNotice, setFeedNotice] = useState(null);
  const [deletingPostId, setDeletingPostId] = useState(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newAssignTitle, setNewAssignTitle] = useState('');
  const [newAssignDesc, setNewAssignDesc] = useState('');
  const [newAssignDueDate, setNewAssignDueDate] = useState('');
  const [newAssignFile, setNewAssignFile] = useState(null);
  const [isCreatingAssignment, setIsCreatingAssignment] = useState(false);
  const [classworkError, setClassworkError] = useState('');
  const [submittingId, setSubmittingId] = useState(null);
  const [peopleError, setPeopleError] = useState('');
  const [removingStudentId, setRemovingStudentId] = useState(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const fileInputRef = useRef(null);
  const copyTimeoutRef = useRef(null);

  const userRole = (localStorage.getItem('role') || localStorage.getItem('userRole') || '').toLowerCase();
  const isTeacher = userRole === 'teacher';
  const isStudent = userRole === 'student';
  const loggedInUser = getStoredUser();
  const currentUserId = loggedInUser?.id || loggedInUser?._id;

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      let activeSub = subject;
      let targetClassId = classId;
      const token = localStorage.getItem('token');

      if (classId) {
        const res = await fetch(`${API_BASE_URL}/api/classes/${classId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) throw new Error('Failed to fetch class details');
        const data = await res.json();
        setClassData(data);
        activeSub = data?.courseName || subject;
        targetClassId = classId;
      } else if (subject) {
        const res = await fetch(`${API_BASE_URL}/api/classes/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const classes = await res.json();
          const matchingClass = (classes || []).find((cls) => cls?.courseName === subject);
          if (matchingClass) {
            setClassData(matchingClass);
            activeSub = matchingClass.courseName || subject;
            targetClassId = matchingClass._id;
          }
        }
      }

      if (activeSub) {
        const announcementsRes = await apiFetch('/api/announcements');
        let classAnnouncements = [];
        if (announcementsRes.ok) {
          const announcementsData = await announcementsRes.json();
          classAnnouncements = Array.isArray(announcementsData)
            ? announcementsData.filter((a) => a?.className === activeSub)
            : [];
        }

        let classAssignments = [];
        if (targetClassId) {
          const assignmentsRes = await fetch(
            `${API_BASE_URL}/api/classes/${targetClassId}/assignments`,
            { headers: { Authorization: `Bearer ${token}` } },
          );
          if (assignmentsRes.ok) classAssignments = await assignmentsRes.json();
        } else {
          const assignmentsRes = await apiFetch('/api/assignments');
          if (assignmentsRes.ok) {
            const assignmentsData = await assignmentsRes.json();
            classAssignments = Array.isArray(assignmentsData)
              ? assignmentsData.filter((a) => a?.className === activeSub)
              : [];
          }
        }

        setUploadedPosts(
          (Array.isArray(classAssignments) ? classAssignments : []).map((a) => ({
            id: a?._id,
            author: a?.uploadedBy || 'Instructor',
            date: formatDate(a?.createdAt),
            text: a?.title || '',
            description: a?.description || '',
            dueDate: a?.dueDate || '',
            attachment: a?.fileName || '',
            type: a?.fileType || '',
            fileSize: a?.fileSize || '',
            fileData: a?.fileData || '',
            timestamp: a?.createdAt ? new Date(a.createdAt).getTime() : 0,
            isAnnouncement: false,
            submissions: a?.submissions || [],
          })),
        );

        setStreamPosts(
          classAnnouncements.map((a) => ({
            id: a?._id,
            author: a?.author || 'Instructor',
            date: formatDate(a?.createdAt),
            text: a?.text || '',
            timestamp: a?.createdAt ? new Date(a.createdAt).getTime() : 0,
            isAnnouncement: true,
          })),
        );
      }
    } catch (err) {
      console.error('Error fetching stream data:', err);
      setError(err.message || 'Unable to load class stream.');
    } finally {
      setIsLoading(false);
    }
  }, [classId, subject]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!feedNotice) return undefined;
    const timer = setTimeout(() => setFeedNotice(null), 4200);
    return () => clearTimeout(timer);
  }, [feedNotice]);

  useEffect(() => () => clearTimeout(copyTimeoutRef.current), []);

  const activeSubject = classData?.courseName || subject || '';
  const teacherInfo = classData?.teacherId;
  const teacherName = teacherInfo?.fullName || teacherInfo?.name || 'Instructor';
  const teacherEmail = teacherInfo?.email || '';

  const enrolledStudents = classData?.enrolledStudents || [];
  let enrolledStudentsList = enrolledStudents;
  if (isStudent && loggedInUser) {
    const isSelfEnrolled = enrolledStudentsList.some(
      (student) =>
        student.email === loggedInUser.email ||
        student._id === loggedInUser.id ||
        student._id === loggedInUser._id,
    );
    if (!isSelfEnrolled) {
      enrolledStudentsList = [
        ...enrolledStudentsList,
        {
          _id: loggedInUser.id || loggedInUser._id || 'self-id',
          fullName: loggedInUser.fullName || loggedInUser.name || 'You',
          name: loggedInUser.name || loggedInUser.fullName || 'You',
          email: loggedInUser.email || '',
          isSelf: true,
        },
      ];
    }
  }

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const upcomingAssignments = uploadedPosts
    .map((post) => ({ ...post, due: parseDate(post.dueDate) }))
    .filter((post) => post.due && post.due >= todayStart)
    .sort((a, b) => a.due - b.due)
    .slice(0, 3);

  const combinedFeed = [...streamPosts, ...uploadedPosts].sort(
    (a, b) => (b.timestamp || 0) - (a.timestamp || 0),
  );

  const handleCopyJoinCode = async () => {
    if (!classData?.joinCode) return;
    try {
      await navigator.clipboard.writeText(classData.joinCode);
      setCopiedCode(true);
      clearTimeout(copyTimeoutRef.current);
      copyTimeoutRef.current = setTimeout(() => setCopiedCode(false), 1800);
    } catch (err) {
      console.error('Unable to copy join code', err);
    }
  };

  const openClassMeeting = async () => {
    if (!isTeacher || !activeSubject) {
      onOpenRoom('video', activeSubject);
      return;
    }
    const slug =
      activeSubject
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 40) || 'class';
    const roomLink = `https://${JITSI_DOMAIN}/labconnect-class-${slug}`;
    try {
      const sessionsRes = await apiFetch('/api/sessions');
      const sessions = sessionsRes.ok ? await sessionsRes.json() : [];
      const existing = Array.isArray(sessions)
        ? sessions.find((session) => !isTemporarySession(session) && session.link === roomLink)
        : null;
      if (existing?.link) {
        onOpenRoom('video', existing.link);
        return;
      }
      const createRes = await apiFetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: `${activeSubject} Live`,
          classGroup: activeSubject,
          link: roomLink,
        }),
      });
      if (createRes.ok) {
        const session = await createRes.json();
        if (session?.link) {
          onOpenRoom('video', session.link);
          return;
        }
      }
    } catch (err) {
      console.error('Unable to start the class meeting:', err);
    }
    onOpenRoom('video', roomLink);
  };

  const handlePostAnnouncement = async (event) => {
    event.preventDefault();
    const text = announcementText.trim();
    if (!text || isPosting) return;
    const targetClassId = classId || classData?._id;
    if (!targetClassId) {
      setFeedNotice({ tone: 'danger', text: 'Unable to find this class. Refresh and try again.' });
      return;
    }
    setIsPosting(true);
    setFeedNotice(null);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE_URL}/api/classes/${targetClassId}/announcements`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ text }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || data.error || 'Announcement could not be posted.');
      }
      const saved = await res.json();
      setStreamPosts((prev) => [
        {
          id: saved._id,
          author: saved.author || teacherName,
          date: formatDate(saved.createdAt || new Date()),
          text: saved.text || text,
          timestamp: saved.createdAt ? new Date(saved.createdAt).getTime() : Date.now(),
          isAnnouncement: true,
        },
        ...prev,
      ]);
      setAnnouncementText('');
      setActiveTab('stream');
      setFeedNotice({ tone: 'success', text: 'Announcement posted to the class stream.' });
    } catch (err) {
      console.error('Error posting announcement:', err);
      setFeedNotice({ tone: 'danger', text: err.message || 'Announcement could not be posted.' });
    } finally {
      setIsPosting(false);
    }
  };

  const handleDeletePost = async (id, isAnnouncement) => {
    const confirmDelete = await confirm({
      title: isAnnouncement ? 'Delete announcement?' : 'Delete assignment?',
      message: isAnnouncement
        ? 'This announcement will be removed from the class stream.'
        : 'This assignment will be removed. Student submissions will also be deleted.',
      confirmLabel: isAnnouncement ? 'Delete announcement' : 'Delete assignment',
      cancelLabel: 'Cancel',
      tone: 'danger',
    });
    if (!confirmDelete) return;
    setDeletingPostId(id);
    setFeedNotice(null);
    try {
      const endpoint = isAnnouncement
        ? `${API_BASE_URL}/api/announcements/${id}`
        : `${API_BASE_URL}/api/assignments/${id}`;
      const token = localStorage.getItem('token');
      const res = await fetch(endpoint, {
        method: 'DELETE',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error('Post could not be deleted.');
      if (isAnnouncement) {
        setStreamPosts((prev) => prev.filter((post) => post.id !== id));
      } else {
        setUploadedPosts((prev) => prev.filter((post) => post.id !== id));
      }
      setFeedNotice({
        tone: 'success',
        text: isAnnouncement ? 'Announcement deleted.' : 'Assignment deleted.',
      });
    } catch (err) {
      console.error('Error deleting post:', err);
      setFeedNotice({ tone: 'danger', text: err.message || 'Post could not be deleted.' });
    } finally {
      setDeletingPostId(null);
    }
  };

  const handleRemoveStudent = async (studentId) => {
    const confirmRemove = await confirm({
      title: 'Remove student?',
      message: 'This student will be removed from the class and lose access to its stream, assignments, and resources.',
      confirmLabel: 'Remove student',
      cancelLabel: 'Cancel',
      tone: 'danger',
    });
    if (!confirmRemove) return;
    const targetClassId = classId || classData?._id;
    if (!targetClassId || !studentId) return;
    setRemovingStudentId(studentId);
    setPeopleError('');
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE_URL}/api/classes/${targetClassId}/remove-student`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ studentId }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || 'Failed to remove student.');
      }
      const updatedClass = await res.json();
      setClassData(updatedClass);
    } catch (err) {
      console.error('Error removing student:', err);
      setPeopleError(err.message || 'Failed to remove student.');
    } finally {
      setRemovingStudentId(null);
    }
  };

  const handleStudentSubmitWork = async (assignmentId, event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setSubmittingId(assignmentId);
    setFeedNotice(null);
    setClassworkError('');
    try {
      const fileUrl = await readFileAsDataUrl(file);
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE_URL}/api/assignments/${assignmentId}/submit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ fileUrl, fileName: file.name }),
      });
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.message || 'Failed to submit work.');
      }
      setFeedNotice({ tone: 'success', text: 'Work submitted successfully.' });
      await loadData();
    } catch (err) {
      console.error('Error submitting student work:', err);
      setFeedNotice({ tone: 'danger', text: err.message || 'Error submitting work.' });
    } finally {
      setSubmittingId(null);
    }
  };

  const resetAssignmentForm = () => {
    setNewAssignTitle('');
    setNewAssignDesc('');
    setNewAssignDueDate('');
    setNewAssignFile(null);
    setClassworkError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const closeCreateForm = () => {
    setShowCreateForm(false);
    resetAssignmentForm();
  };

  const handleCreateClassworkAssignment = async (event) => {
    event.preventDefault();
    const title = newAssignTitle.trim();
    if (!title || isCreatingAssignment) return;
    const targetClassId = classId || classData?._id;
    if (!targetClassId) {
      setClassworkError('Unable to find this class. Refresh and try again.');
      return;
    }
    setIsCreatingAssignment(true);
    setClassworkError('');
    try {
      const token = localStorage.getItem('token');
      const payload = {
        title,
        description: newAssignDesc.trim(),
        dueDate: newAssignDueDate,
        classId: targetClassId,
        className: classData?.courseName || subject || '',
        uploadedBy: teacherName || 'Instructor',
      };
      if (newAssignFile) {
        const fileData = await readFileAsDataUrl(newAssignFile);
        payload.fileName = newAssignFile.name;
        payload.fileType = detectFileType(newAssignFile);
        payload.fileSize = formatFileSize(newAssignFile.size);
        payload.fileData = fileData;
      }

      const res = await fetch(`${API_BASE_URL}/api/assignments/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || data.error || 'Assignment could not be created.');
      }
      const saved = await res.json();
      setUploadedPosts((prev) => [
        {
          id: saved._id,
          author: saved.uploadedBy || teacherName || 'Instructor',
          date: formatDate(saved.createdAt || new Date()),
          text: saved.title || title,
          description: saved.description || payload.description,
          dueDate: saved.dueDate || newAssignDueDate,
          attachment: saved.fileName || payload.fileName || '',
          type: saved.fileType || payload.fileType || '',
          fileSize: saved.fileSize || payload.fileSize || '',
          fileData: saved.fileData || payload.fileData || '',
          timestamp: saved.createdAt ? new Date(saved.createdAt).getTime() : Date.now(),
          isAnnouncement: false,
          submissions: saved.submissions || [],
        },
        ...prev,
      ]);
      resetAssignmentForm();
      setShowCreateForm(false);
      setFeedNotice({ tone: 'success', text: 'Assignment posted to classwork.' });
    } catch (err) {
      console.error('Error creating classwork assignment:', err);
      setClassworkError(err.message || 'Assignment could not be created.');
    } finally {
      setIsCreatingAssignment(false);
    }
  };

  const tabItems = [
    { id: 'stream', label: 'Stream' },
    { id: 'classwork', label: 'Classwork', count: uploadedPosts.length },
    { id: 'people', label: 'People', count: enrolledStudentsList.length },
  ];

  if (isLoading) {
    return (
      <div className="class-stream">
        <div className="class-stream__loading" aria-busy="true">
          <div className="class-stream__loading-top">
            <Skeleton width={36} height={36} radius="10px" />
            <Skeleton width={220} height={34} radius="10px" />
            <Skeleton width={90} height={34} radius="999px" />
          </div>
          <Skeleton width="100%" height={110} radius="18px" />
          <div className="class-stream__layout">
            <div className="class-stream__sidebar">
              <Skeleton width="100%" height={150} radius="16px" />
              <Skeleton width="100%" height={130} radius="16px" />
            </div>
            <div className="class-stream__feed">
              <Skeleton width="100%" height={74} radius="16px" />
              <Skeleton width="100%" height={180} radius="16px" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="class-stream">
        <Card className="class-stream__error">
          <EmptyState
            media={
              <span className="empty-state-icon">
                <AlertCircle size={24} />
              </span>
            }
            title="Could not load this class"
            description={error}
            actions={
              <Button variant="secondary" iconLeft={<ArrowLeft size={15} />} onClick={onBack}>
                Go back
              </Button>
            }
          />
        </Card>
      </div>
    );
  }

  const classworkList = [...uploadedPosts].sort(
    (a, b) => (b.timestamp || 0) - (a.timestamp || 0),
  );

  return (
    <Motion.div
      className="class-stream"
      variants={staggerContainer}
      initial="hidden"
      animate="show"
    >
      <div className="class-stream__top">
        <div className="class-stream__top-left">
          <IconButton label="Back to dashboard" onClick={onBack}>
            <ArrowLeft size={18} />
          </IconButton>
          <Tabs
            items={tabItems}
            activeId={activeTab}
            onChange={(tabId) => {
              setActiveTab(tabId);
              setFeedNotice(null);
            }}
            ariaLabel="Class sections"
            className="class-stream__tabs"
          />
        </div>
        <div className="class-stream__top-actions">
          <Button
            variant="secondary"
            size="sm"
            iconLeft={<Video size={15} />}
            onClick={openClassMeeting}
          >
            {isTeacher ? 'Start live' : 'Join live'}
          </Button>
        </div>
      </div>

      <div className="class-stream__banner">
        <div className="class-stream__banner-main">
          <span className="class-stream__banner-icon">
            <BookOpen size={22} />
          </span>
          <div>
            <h1>{activeSubject || 'Class'}</h1>
            <p>
              {teacherName}
              {enrolledStudentsList.length > 0
                ? ` \u00b7 ${enrolledStudentsList.length} ${enrolledStudentsList.length === 1 ? 'student' : 'students'}`
                : ''}
            </p>
          </div>
        </div>
        {classData?.joinCode && (
          <button
            type="button"
            className="class-stream__code"
            onClick={handleCopyJoinCode}
            aria-label={`Copy join code ${classData.joinCode}`}
          >
            {copiedCode ? <Check size={14} /> : <Copy size={14} />}
            <span>Code {classData.joinCode}</span>
          </button>
        )}
      </div>

      {activeTab === 'stream' && (
        <div className="class-stream__layout">
          <aside className="class-stream__sidebar">
            <Card className="stream-side-card">
              <div className="stream-side-card__head">
                <span className="stream-side-card__icon">
                  <Video size={18} />
                </span>
                <div>
                  <h3>Class meeting</h3>
                  <p>Video room</p>
                </div>
              </div>
              <p className="stream-side-card__text">
                {isTeacher
                  ? 'Start the live video room for this class. Students can join it from here or from Live Classes.'
                  : 'Join your class video room when your instructor is live.'}
              </p>
              <Button
                variant="secondary"
                fullWidth
                iconLeft={<Video size={15} />}
                onClick={openClassMeeting}
              >
                {isTeacher ? 'Start class meeting' : 'Join class meeting'}
              </Button>
            </Card>

            <Card className="stream-side-card">
              <div className="stream-side-card__head">
                <span className="stream-side-card__icon stream-side-card__icon--warning">
                  <CalendarDays size={18} />
                </span>
                <div>
                  <h3>Upcoming</h3>
                  <p>Due soon</p>
                </div>
              </div>
              {upcomingAssignments.length === 0 ? (
                <p className="stream-side-card__text">No work due soon.</p>
              ) : (
                <ul className="stream-upcoming">
                  {upcomingAssignments.map((post) => (
                    <li key={post.id}>
                      <span className="stream-upcoming__dot" aria-hidden="true" />
                      <div>
                        <strong>{post.text}</strong>
                        <span>Due {post.due.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              <Button
                variant="ghost"
                size="sm"
                iconRight={<ChevronRight size={15} />}
                onClick={() => setActiveTab('classwork')}
              >
                View classwork
              </Button>
            </Card>
          </aside>

          <div className="class-stream__feed">
            <AnimatePresence>
              {feedNotice && (
                <Motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                >
                  <Alert
                    tone={feedNotice.tone === 'success' ? 'success' : 'danger'}
                    icon={
                      feedNotice.tone === 'success' ? (
                        <Check size={16} />
                      ) : (
                        <AlertCircle size={16} />
                      )
                    }
                  >
                    {feedNotice.text}
                  </Alert>
                </Motion.div>
              )}
            </AnimatePresence>

            {isTeacher && (
              <Card className="stream-composer">
                <form className="stream-composer__form" onSubmit={handlePostAnnouncement}>
                  <Avatar name={teacherName} size="md" tone="solid" />
                  <input
                    type="text"
                    placeholder="Announce something to your class"
                    value={announcementText}
                    onChange={(event) => setAnnouncementText(event.target.value)}
                    className="stream-composer__input"
                    aria-label="Announce something to your class"
                    maxLength={500}
                  />
                  {announcementText.trim() && (
                    <div className="stream-composer__actions">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setAnnouncementText('')}
                        disabled={isPosting}
                      >
                        Cancel
                      </Button>
                      <Button
                        type="submit"
                        variant="primary"
                        size="sm"
                        iconLeft={!isPosting ? <Send size={14} /> : undefined}
                        loading={isPosting}
                        disabled={!announcementText.trim()}
                      >
                        Post
                      </Button>
                    </div>
                  )}
                </form>
              </Card>
            )}

            {isTeacher && (
              <Card className="stream-teacher-tools">
                <div className="stream-teacher-tools__text">
                  <span className="stream-teacher-tools__icon">
                    <FileText size={18} />
                  </span>
                  <div>
                    <h3>Classwork</h3>
                    <p>Post an assignment with instructions, due date, and optional materials.</p>
                  </div>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  iconLeft={<Plus size={15} />}
                  onClick={() => {
                    setActiveTab('classwork');
                    setShowCreateForm(true);
                    setClassworkError('');
                  }}
                >
                  New assignment
                </Button>
              </Card>
            )}

            {combinedFeed.length === 0 ? (
              <Card>
                <EmptyState
                  media={
                    <span className="empty-state-icon">
                      <Info size={22} />
                    </span>
                  }
                  title="No announcements yet"
                  description="This is where you'll see announcements, assignments, and updates for this class."
                />
              </Card>
            ) : (
              <div className="stream-feed__list">
                <AnimatePresence>
                  {combinedFeed.map((post) => {
                    const mySubmission = post.isAnnouncement
                      ? null
                      : post.submissions?.find(
                          (sub) => (sub.studentId?._id || sub.studentId) === currentUserId,
                        );
                    return (
                      <Motion.div
                        key={`${post.isAnnouncement ? 'announcement' : 'assignment'}-${post.id}`}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.2 }}
                      >
                        <Card className="stream-post">
                          <div className="stream-post__head">
                            <div className="stream-post__author">
                              <Avatar name={post.author} size="sm" tone="solid" />
                              <div>
                                <h3>{post.author}</h3>
                                {post.date && <span>{post.date}</span>}
                              </div>
                            </div>
                            <div className="stream-post__head-actions">
                              <Badge tone={post.isAnnouncement ? 'neutral' : 'accent'}>
                                {post.isAnnouncement ? 'Post' : 'Assignment'}
                              </Badge>
                              {isTeacher && (
                                <IconButton
                                  label={post.isAnnouncement ? 'Delete announcement' : 'Delete assignment'}
                                  className="icon-btn--danger"
                                  disabled={deletingPostId === post.id}
                                  onClick={() => handleDeletePost(post.id, post.isAnnouncement)}
                                >
                                  {deletingPostId === post.id ? (
                                    <span className="ui-spinner" aria-hidden="true" />
                                  ) : (
                                    <Trash2 size={15} />
                                  )}
                                </IconButton>
                              )}
                            </div>
                          </div>

                          <div className="stream-post__body">
                            <p className="stream-post__text">{post.text}</p>
                            {!post.isAnnouncement && post.description && (
                              <p className="stream-post__desc">{post.description}</p>
                            )}
                            {!post.isAnnouncement && parseDate(post.dueDate) && (
                              <div className="stream-post__meta">
                                <Badge tone="warning">Due {formatDate(post.dueDate)}</Badge>
                              </div>
                            )}
                            {!post.isAnnouncement && hasRealAttachment(post) && (
                              <a
                                href={post.fileData}
                                download={post.attachment}
                                className="stream-attachment"
                              >
                                <span className="stream-attachment__icon">
                                  <FileText size={19} />
                                </span>
                                <span className="stream-attachment__meta">
                                  <strong>{post.attachment}</strong>
                                  <small>{[post.type, post.fileSize].filter(Boolean).join(' \u00b7 ')}</small>
                                </span>
                                <Download size={16} />
                              </a>
                            )}

                            {isStudent && !post.isAnnouncement && (
                              <div className="stream-submission">
                                <div className="stream-submission__head">
                                  <span className="stream-submission__label">Your work</span>
                                  {mySubmission ? (
                                    <Badge tone="success" dot>
                                      Submitted
                                    </Badge>
                                  ) : (
                                    <Badge tone="warning" dot>
                                      Assigned
                                    </Badge>
                                  )}
                                </div>
                                {mySubmission && (
                                  <p className="stream-submission__file">
                                    File:{' '}
                                    <a
                                      href={mySubmission.fileUrl}
                                      download={mySubmission.fileName || 'Submission.pdf'}
                                      className="stream-link"
                                    >
                                      {mySubmission.fileName || 'Submission.pdf'}
                                    </a>
                                  </p>
                                )}
                                <label
                                  className={`ui-btn ui-btn--primary ui-btn--sm stream-submit-btn${submittingId === post.id ? ' is-disabled' : ''}`}
                                  aria-disabled={submittingId === post.id}
                                >
                                  {submittingId === post.id ? (
                                    <span className="ui-spinner" aria-hidden="true" />
                                  ) : (
                                    <Upload size={14} />
                                  )}
                                  {submittingId === post.id
                                    ? 'Submitting...'
                                    : mySubmission
                                      ? 'Resubmit work'
                                      : 'Choose file & submit'}
                                  <input
                                    type="file"
                                    className="stream-submit-btn__input"
                                    disabled={submittingId === post.id}
                                    onChange={(event) => handleStudentSubmitWork(post.id, event)}
                                  />
                                </label>
                              </div>
                            )}
                          </div>
                        </Card>
                      </Motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'classwork' && (
        <div className="stream-panel">
          <div className="stream-panel__head">
            <div>
              <h2>Classwork</h2>
              <p>Assignments and learning materials for this class.</p>
            </div>
            {isTeacher && (
              <Button
                variant={showCreateForm ? 'secondary' : 'primary'}
                size="sm"
                iconLeft={showCreateForm ? <X size={15} /> : <Plus size={15} />}
                onClick={() => (showCreateForm ? closeCreateForm() : setShowCreateForm(true))}
              >
                {showCreateForm ? 'Cancel' : 'New assignment'}
              </Button>
            )}
          </div>

          {isTeacher && showCreateForm && (
            <Card className="stream-classwork-form">
              <form className="form-stack" onSubmit={handleCreateClassworkAssignment}>
                <div className="stream-classwork-form__head">
                  <h3>New assignment</h3>
                  <p>Students will see this immediately in the class stream and classwork.</p>
                </div>
                <Field label="Title" htmlFor="classwork-title">
                  <Input
                    id="classwork-title"
                    type="text"
                    placeholder="Assignment title"
                    value={newAssignTitle}
                    onChange={(event) => setNewAssignTitle(event.target.value)}
                    maxLength={120}
                    required
                  />
                </Field>
                <Field label="Instructions" htmlFor="classwork-description" optional>
                  <Textarea
                    id="classwork-description"
                    placeholder="Add instructions or context for students"
                    value={newAssignDesc}
                    onChange={(event) => setNewAssignDesc(event.target.value)}
                    rows={3}
                  />
                </Field>
                <div className="form-row">
                  <Field label="Due date" htmlFor="classwork-due-date">
                    <Input
                      id="classwork-due-date"
                      type="date"
                      icon={<CalendarDays size={15} />}
                      value={newAssignDueDate}
                      onChange={(event) => setNewAssignDueDate(event.target.value)}
                      required
                    />
                  </Field>
                  <Field label="Material" optional hint="PDF, DOC, PPT, TXT, or XLSX">
                    <label className="stream-file-picker">
                      <Upload size={16} />
                      <span>{newAssignFile ? newAssignFile.name : 'Choose a file to attach'}</span>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.xlsx"
                        className="stream-file-picker__input"
                        onChange={(event) => setNewAssignFile(event.target.files?.[0] || null)}
                      />
                    </label>
                  </Field>
                </div>
                {newAssignFile && (
                  <div className="stream-file-picker__selected">
                    <span>{newAssignFile.name} \u00b7 {formatFileSize(newAssignFile.size)}</span>
                    <Button
                      variant="ghost"
                      size="sm"
                      iconLeft={<X size={13} />}
                      onClick={() => {
                        setNewAssignFile(null);
                        if (fileInputRef.current) fileInputRef.current.value = '';
                      }}
                    >
                      Remove
                    </Button>
                  </div>
                )}
                {classworkError && (
                  <Alert tone="danger" icon={<AlertCircle size={16} />}>
                    {classworkError}
                  </Alert>
                )}
                <div className="stream-classwork-form__actions">
                  <Button variant="secondary" onClick={closeCreateForm} disabled={isCreatingAssignment}>
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    iconLeft={!isCreatingAssignment ? <Send size={15} /> : undefined}
                    loading={isCreatingAssignment}
                    disabled={!newAssignTitle.trim()}
                  >
                    Post assignment
                  </Button>
                </div>
              </form>
            </Card>
          )}

          {classworkList.length === 0 ? (
            <Card>
              <EmptyState
                media={
                  <span className="empty-state-icon">
                    <FileText size={22} />
                  </span>
                }
                title="No assignments yet"
                description={
                  isTeacher
                    ? 'Create your first assignment to share instructions and materials with students.'
                    : 'When your teacher posts classwork, it will appear here.'
                }
                actions={
                  isTeacher && !showCreateForm ? (
                    <Button
                      variant="primary"
                      size="sm"
                      iconLeft={<Plus size={15} />}
                      onClick={() => setShowCreateForm(true)}
                    >
                      New assignment
                    </Button>
                  ) : null
                }
              />
            </Card>
          ) : (
            <div className="stream-work-list">
              {classworkList.map((post) => {
                const mySubmission = post.submissions?.find(
                  (sub) => (sub.studentId?._id || sub.studentId) === currentUserId,
                );
                return (
                  <Card key={post.id} className="stream-work-card">
                    <div className="stream-work-card__head">
                      <span className="stream-work-card__icon">
                        <FileText size={18} />
                      </span>
                      <div className="stream-work-card__title">
                        <h3>{post.text}</h3>
                        <span>
                          Assigned {post.date || 'recently'}
                          {parseDate(post.dueDate) ? ` \u00b7 Due ${formatDate(post.dueDate)}` : ''}
                        </span>
                      </div>
                      {isTeacher && (
                        <Badge tone="accent">
                          {post.submissions?.length || 0} submitted
                        </Badge>
                      )}
                      {isStudent && (
                        <div className="stream-work-card__student-actions">
                          {mySubmission ? (
                            <Badge tone="success" dot>
                              Submitted
                            </Badge>
                          ) : (
                            <Badge tone="warning" dot>
                              Assigned
                            </Badge>
                          )}
                          <label
                            className={`ui-btn ui-btn--primary ui-btn--sm stream-submit-btn${submittingId === post.id ? ' is-disabled' : ''}`}
                            aria-disabled={submittingId === post.id}
                          >
                            {submittingId === post.id ? (
                              <span className="ui-spinner" aria-hidden="true" />
                            ) : (
                              <Upload size={14} />
                            )}
                            {submittingId === post.id
                              ? 'Submitting...'
                              : mySubmission
                                ? 'Resubmit'
                                : 'Submit'}
                            <input
                              type="file"
                              className="stream-submit-btn__input"
                              disabled={submittingId === post.id}
                              onChange={(event) => handleStudentSubmitWork(post.id, event)}
                            />
                          </label>
                        </div>
                      )}
                    </div>

                    {post.description && (
                      <p className="stream-work-card__desc">{post.description}</p>
                    )}

                    {hasRealAttachment(post) && (
                      <a
                        href={post.fileData}
                        download={post.attachment}
                        className="stream-attachment stream-attachment--compact"
                      >
                        <span className="stream-attachment__icon">
                          <FileText size={17} />
                        </span>
                        <span className="stream-attachment__meta">
                          <strong>{post.attachment}</strong>
                          <small>{[post.type, post.fileSize].filter(Boolean).join(' \u00b7 ')}</small>
                        </span>
                        <Download size={15} />
                      </a>
                    )}

                    {isStudent && mySubmission && (
                      <p className="stream-work-card__submission">
                        Submitted file:{' '}
                        <a
                          href={mySubmission.fileUrl}
                          download={mySubmission.fileName || 'Submission.pdf'}
                          className="stream-link"
                        >
                          {mySubmission.fileName || 'Submission.pdf'}
                        </a>
                      </p>
                    )}

                    {isTeacher && (
                      <div className="stream-submissions">
                        <h4>Student submissions ({post.submissions?.length || 0})</h4>
                        {!post.submissions || post.submissions.length === 0 ? (
                          <p className="stream-submissions__empty">No submissions yet.</p>
                        ) : (
                          <div className="stream-submissions__list">
                            {post.submissions.map((sub, index) => {
                              const studentName =
                                sub.studentId?.fullName || sub.studentId?.name || 'Unknown Student';
                              const studentEmail = sub.studentId?.email || '';
                              return (
                                <div
                                  key={sub.studentId?._id || sub.studentId || index}
                                  className="stream-submission-row"
                                >
                                  <div className="stream-submission-row__person">
                                    <Avatar name={studentName} size="sm" tone="solid" />
                                    <div>
                                      <strong>{studentName}</strong>
                                      <span>
                                        {studentEmail}
                                        {sub.submittedAt
                                          ? `${studentEmail ? ' \u00b7 ' : ''}Submitted ${formatDate(sub.submittedAt)}`
                                          : ''}
                                      </span>
                                    </div>
                                  </div>
                                  <a
                                    href={sub.fileUrl}
                                    download={sub.fileName || 'Submission.pdf'}
                                    className="ui-btn ui-btn--secondary ui-btn--sm stream-download"
                                  >
                                    <Download size={14} />
                                    Download
                                  </a>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === 'people' && (
        <div className="stream-panel">
          {peopleError && (
            <Alert tone="danger" icon={<AlertCircle size={16} />}>
              {peopleError}
            </Alert>
          )}
          <Card className="stream-people-card">
            <section className="stream-people__section">
              <div className="stream-people__head">
                <h2>Teacher</h2>
              </div>
              <div className="stream-person">
                <Avatar name={teacherName} size="md" tone="solid" />
                <div className="stream-person__body">
                  <strong>{teacherName}</strong>
                  {teacherEmail && <span>{teacherEmail}</span>}
                </div>
                <Badge tone="accent">Instructor</Badge>
              </div>
            </section>

            <section className="stream-people__section">
              <div className="stream-people__head">
                <h2>Classmates</h2>
                <Badge tone="neutral">{enrolledStudentsList.length} students</Badge>
              </div>
              {enrolledStudentsList.length === 0 ? (
                <EmptyState
                  media={
                    <span className="empty-state-icon">
                      <Info size={22} />
                    </span>
                  }
                  title="No students enrolled"
                  description={
                    classData?.joinCode
                      ? `Share the join code ${classData.joinCode} with students so they can join.`
                      : 'No students have joined this class yet.'
                  }
                />
              ) : (
                <div className="stream-people__list">
                  {enrolledStudentsList.map((student) => {
                    const studentName = student.name || student.fullName || 'Unknown Student';
                    const isSelf =
                      student.isSelf ||
                      (isStudent &&
                        loggedInUser &&
                        (student.email === loggedInUser.email ||
                          student._id === loggedInUser.id ||
                          student._id === loggedInUser._id));
                    return (
                      <div key={student._id} className="stream-person">
                        <Avatar name={studentName} size="sm" tone="solid" />
                        <div className="stream-person__body">
                          <strong>
                            {studentName}
                            {isSelf ? ' (You)' : ''}
                          </strong>
                          {student.email && <span>{student.email}</span>}
                        </div>
                        {isSelf && <Badge tone="neutral">You</Badge>}
                        {isTeacher && (
                          <Button
                            variant="danger"
                            size="sm"
                            loading={removingStudentId === student._id}
                            disabled={removingStudentId === student._id}
                            onClick={() => handleRemoveStudent(student._id)}
                          >
                            Remove
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </Card>
        </div>
      )}
    </Motion.div>
  );
};

export default ClassStream;
