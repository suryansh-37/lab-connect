import React, { useContext, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion as Motion } from 'framer-motion';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  MessageCircle,
  RefreshCw,
  Trash2,
  Users,
  Zap,
} from 'lucide-react';
import { apiFetch } from '../../config/api';
import { JITSI_DOMAIN } from '../../config/jitsi';
import { AppContext } from '../../context/AppContext';
import { staggerContainer, staggerItem } from '../../lib/motion';
import { isTemporarySession, normalizeSessionTitle } from '../../lib/sessions';
import Alert from '../ui/Alert';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import { useConfirm } from '../../context/ConfirmContext';
import Card from '../ui/Card';
import EmptyState from '../ui/EmptyState';
import { Field, Input } from '../ui/Field';
import IconButton from '../ui/IconButton';
import PageHeader from '../ui/PageHeader';
import Skeleton from '../ui/Skeleton';

const cleanTitle = normalizeSessionTitle;

const TempLabSession = ({ onOpenInternalChat, onOpenRoom }) => {
  const { currentUser } = useContext(AppContext);
  const confirm = useConfirm();
  const [sessions, setSessions] = useState([]);
  const [isFetching, setIsFetching] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [creatingKind, setCreatingKind] = useState(null);
  const [createError, setCreateError] = useState('');
  const [newlyGeneratedOtp, setNewlyGeneratedOtp] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [actionError, setActionError] = useState('');
  const [copiedTarget, setCopiedTarget] = useState(null);
  const copyTimeoutRef = useRef(null);

  const fetchTempSessions = async () => {
    try {
      setIsFetching(true);
      setFetchError('');
      const res = await apiFetch('/api/sessions');
      if (!res.ok) throw new Error('Failed to load active sessions.');
      const data = await res.json();
      const list = Array.isArray(data) ? data : [];
      setSessions(list.filter(isTemporarySession));
    } catch (err) {
      console.error('Failed to synchronize active sessions.', err);
      setFetchError('Unable to load temporary lab sessions right now.');
    } finally {
      setIsFetching(false);
    }
  };

  useEffect(() => {
    fetchTempSessions();
    return () => clearTimeout(copyTimeoutRef.current);
  }, []);

  const handleCreateTempSession = async (isChat) => {
    const title = newTitle.trim();
    if (!title || creatingKind) return;
    setCreatingKind(isChat ? 'chat' : 'link');
    setCreateError('');
    setActionError('');

    const payload = {
      title,
      isTempChat: isChat,
      classGroup: 'General',
      date: new Date().toLocaleDateString(),
      time: new Date().toLocaleTimeString(),
      link: isChat
        ? 'live-chat-internal'
        : `https://${JITSI_DOMAIN}/labconnect-temp-${Math.random().toString(36).substring(2, 10)}`,
      createdBy: currentUser?.fullName || 'Instructor',
    };

    try {
      const res = await apiFetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || data.error || 'Could not generate the session.');
      setNewTitle('');
      setNewlyGeneratedOtp({
        otp: data.otp,
        title: data.title,
        displayTitle: title,
        isChat,
        link: payload.link,
      });
      await fetchTempSessions();
    } catch (err) {
      console.error('Generation failed.', err);
      setCreateError(err.message || 'Session generation failed. Please try again.');
    } finally {
      setCreatingKind(null);
    }
  };

  const handleDelete = async (session) => {
    const confirmed = await confirm({
      title: 'Delete temporary session?',
      message: `"${cleanTitle(session.title)}" will be removed. Students will no longer be able to join with this OTP.`,
      confirmLabel: 'Delete session',
      cancelLabel: 'Cancel',
      tone: 'danger',
    });
    if (!confirmed) return;
    setDeletingId(session._id);
    setActionError('');
    try {
      const res = await apiFetch(`/api/sessions/${session._id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Session could not be deleted.');
      setSessions((prev) => prev.filter((item) => item._id !== session._id));
      if (newlyGeneratedOtp?.title === session.title) setNewlyGeneratedOtp(null);
    } catch (err) {
      console.error('Failed to delete session.', err);
      setActionError(err.message || 'Session could not be deleted. Please try again.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleCopy = async (key, value) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedTarget(key);
      clearTimeout(copyTimeoutRef.current);
      copyTimeoutRef.current = setTimeout(() => setCopiedTarget(null), 1800);
    } catch (err) {
      console.error('Unable to copy value', err);
    }
  };

  const isCreating = creatingKind !== null;

  return (
    <Motion.div variants={staggerContainer} initial="hidden" animate="show">
      <PageHeader
        eyebrow="Workspace"
        title="Temporary lab sessions"
        subtitle="Separate from Class Meetings: create short-lived chat rooms or ad-hoc meeting links secured with a 6-digit OTP passcode. Students join from Quick Join."
        actions={
          <Badge tone="neutral">
            {sessions.length} active {sessions.length === 1 ? 'session' : 'sessions'}
          </Badge>
        }
      />

      <div className="temp-lab-layout">
        <Card className="temp-lab-create">
          <div className="temp-lab-create__head">
            <div className="temp-lab-create__title">
              <span className="temp-lab-create__icon">
                <Zap size={18} />
              </span>
              <div>
                <h2>Generate session</h2>
                <p>Choose a chat room or a meeting link.</p>
              </div>
            </div>
            {newlyGeneratedOtp && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setNewlyGeneratedOtp(null)}
              >
                Dismiss
              </Button>
            )}
          </div>

          <AnimatePresence initial={false}>
            {newlyGeneratedOtp && (
              <Motion.div
                className="otp-panel"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
              >
                <span className="otp-panel__icon">
                  <CheckCircle2 size={20} />
                </span>
                <span className="otp-panel__eyebrow">Session ready · {newlyGeneratedOtp.displayTitle}</span>
                <span className="otp-panel__code">{newlyGeneratedOtp.otp}</span>
                <p className="otp-panel__hint">Share this 6-digit OTP with your students for Quick Join.</p>
                <div className="otp-panel__actions">
                  <Button
                    variant="secondary"
                    size="sm"
                    iconLeft={copiedTarget === 'new-otp' ? <Check size={14} /> : <Copy size={14} />}
                    onClick={() => handleCopy('new-otp', newlyGeneratedOtp.otp)}
                  >
                    {copiedTarget === 'new-otp' ? 'Copied' : 'Copy OTP'}
                  </Button>
                  {newlyGeneratedOtp.isChat ? (
                    <Button
                      variant="primary"
                      size="sm"
                      iconLeft={<Users size={14} />}
                      onClick={() => onOpenInternalChat(newlyGeneratedOtp.title)}
                    >
                      Enter host chat
                    </Button>
                  ) : onOpenRoom ? (
                    <Button
                      variant="primary"
                      size="sm"
                      iconLeft={<ExternalLink size={14} />}
                      onClick={() => onOpenRoom('video', newlyGeneratedOtp.link)}
                    >
                      Join video room
                    </Button>
                  ) : (
                    <a
                      className="ui-btn ui-btn--primary ui-btn--sm"
                      href={newlyGeneratedOtp.link}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <ExternalLink size={14} />
                      Open meeting link
                    </a>
                  )}
                </div>
              </Motion.div>
            )}
          </AnimatePresence>

          {createError && (
            <Alert tone="danger" icon={<AlertCircle size={16} />}>
              {createError}
            </Alert>
          )}

          <form
            className="form-stack"
            onSubmit={(event) => {
              event.preventDefault();
              handleCreateTempSession(true);
            }}
          >
            <Field label="Session title" htmlFor="temp-session-title" hint="e.g. Physics Q&A or Lab Check-in">
              <Input
                id="temp-session-title"
                type="text"
                placeholder="Session title (e.g. Physics Q&A)"
                value={newTitle}
                onChange={(event) => setNewTitle(event.target.value)}
                maxLength={80}
              />
            </Field>

            <div className="temp-lab-create__actions">
              <Button
                type="submit"
                variant="primary"
                fullWidth
                iconLeft={<MessageCircle size={17} />}
                loading={creatingKind === 'chat'}
                disabled={isCreating || !newTitle.trim()}
              >
                Temp chat room
              </Button>
              <Button
                type="button"
                variant="secondary"
                fullWidth
                iconLeft={<Zap size={17} />}
                loading={creatingKind === 'link'}
                disabled={isCreating || !newTitle.trim()}
                onClick={() => handleCreateTempSession(false)}
              >
                Jitsi meeting room
              </Button>
            </div>
            <p className="temp-lab-create__note">
              A tracked 6-digit OTP passcode is generated automatically for every session.
            </p>
          </form>
        </Card>

        <section className="temp-lab-list" aria-label="Active temporary sessions">
          <div className="temp-lab-list__head">
            <h2>Active sessions</h2>
            {fetchError && (
              <Button
                variant="secondary"
                size="sm"
                iconLeft={<RefreshCw size={14} />}
                onClick={fetchTempSessions}
              >
                Try again
              </Button>
            )}
          </div>

          {actionError && (
            <Alert tone="danger" icon={<AlertCircle size={16} />}>
              {actionError}
            </Alert>
          )}

          {isFetching ? (
            <div className="temp-lab-list__stack" aria-hidden="true">
              {[0, 1, 2].map((item) => (
                <Card key={item} className="temp-session-card">
                  <Skeleton width={44} height={44} radius="10px" />
                  <div className="temp-session-card__loading">
                    <Skeleton width="45%" height={15} />
                    <Skeleton width="28%" height={22} radius="8px" />
                  </div>
                  <Skeleton width={140} height={36} radius="999px" />
                </Card>
              ))}
            </div>
          ) : fetchError ? (
            <Card>
              <EmptyState
                media={
                  <span className="empty-state-icon">
                    <AlertCircle size={22} />
                  </span>
                }
                title="Could not load sessions"
                description={fetchError}
              />
            </Card>
          ) : sessions.length === 0 ? (
            <Card>
              <EmptyState
                media={
                  <span className="empty-state-icon">
                    <MessageCircle size={22} />
                  </span>
                }
                title="No temporary sessions are active"
                description="Generate a chat room or meeting link and share the OTP so students can join instantly."
              />
            </Card>
          ) : (
            <AnimatePresence initial={false}>
              <div className="temp-lab-list__stack">
                {sessions.map((session) => {
                  const title = cleanTitle(session.title);
                  const isChat = Boolean(session.isTempChat);
                  return (
                    <Motion.div
                      key={session._id}
                      variants={staggerItem}
                      initial="hidden"
                      animate="show"
                      exit={{ opacity: 0, x: -12 }}
                      layout
                    >
                      <Card className={`temp-session-card${isChat ? ' is-chat' : ''}`}>
                        <span className="temp-session-card__icon">
                          {isChat ? <MessageCircle size={20} /> : <Zap size={20} />}
                        </span>
                        <div className="temp-session-card__body">
                          <div className="temp-session-card__title-row">
                            <h3>{title}</h3>
                            <Badge tone={isChat ? 'success' : 'accent'}>
                              {isChat ? 'Chat room' : 'Meeting link'}
                            </Badge>
                          </div>
                          <div className="temp-session-card__meta">
                            <span className="temp-session-card__otp">
                              <span className="temp-session-card__otp-label">OTP</span>
                              <strong>{session.otp}</strong>
                            </span>
                            <Button
                              variant="ghost"
                              size="sm"
                              iconLeft={copiedTarget === session._id ? <Check size={13} /> : <Copy size={13} />}
                              onClick={() => handleCopy(session._id, session.otp)}
                            >
                              {copiedTarget === session._id ? 'Copied' : 'Copy'}
                            </Button>
                          </div>
                          {(session.date || session.time) && (
                            <span className="temp-session-card__when">
                              {[session.date, session.time].filter(Boolean).join(' · ')}
                            </span>
                          )}
                        </div>
                        <div className="temp-session-card__actions">
                          {isChat ? (
                            <Button
                              variant="primary"
                              size="sm"
                              iconLeft={<Users size={15} />}
                              onClick={() => onOpenInternalChat(session.title)}
                            >
                              Enter host chat
                            </Button>
                          ) : (
                            <>
                              {onOpenRoom && (
                                <Button
                                  variant="primary"
                                  size="sm"
                                  iconLeft={<ExternalLink size={15} />}
                                  onClick={() => onOpenRoom('video', session.link)}
                                >
                                  Join video
                                </Button>
                              )}
                              <a
                                className="ui-btn ui-btn--secondary ui-btn--sm"
                                href={session.link}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                <ExternalLink size={15} />
                                Open link
                              </a>
                            </>
                          )}
                          <IconButton
                            label={`Delete ${title}`}
                            className="icon-btn--danger"
                            disabled={deletingId === session._id}
                            onClick={() => handleDelete(session)}
                          >
                            {deletingId === session._id ? (
                              <span className="ui-spinner" aria-hidden="true" />
                            ) : (
                              <Trash2 size={16} />
                            )}
                          </IconButton>
                        </div>
                      </Card>
                    </Motion.div>
                  );
                })}
              </div>
            </AnimatePresence>
          )}
        </section>
      </div>
    </Motion.div>
  );
};

export default TempLabSession;
