import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion as Motion } from 'framer-motion';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  FileText,
  Image as ImageIcon,
  Paperclip,
  Send,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { API_BASE_URL, apiFetch } from '../config/api';
import Alert from './ui/Alert';
import Avatar from './ui/Avatar';
import Badge from './ui/Badge';
import Button from './ui/Button';
import IconButton from './ui/IconButton';

const formatFileSize = (bytes) => {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const TypingAnimation = () => (
  <span className="chat-typing" aria-label="Typing">
    {[0, 0.2, 0.4].map((delay) => (
      <Motion.span
        key={delay}
        className="chat-typing__dot"
        animate={{ y: [0, -4, 0] }}
        transition={{ repeat: Infinity, duration: 0.6, delay }}
      />
    ))}
  </span>
);

const MESSAGE_PAGE_SIZE = 30;

const mergeMessages = (existing, incoming) => {
  const byId = new Map();
  [...existing, ...incoming].forEach((message) => {
    const key = message?._id || `${message?.sender}-${message?.submittedAt || message?.time}-${message?.text}`;
    byId.set(key, message);
  });
  return Array.from(byId.values()).sort((a, b) => {
    const aTime = new Date(a.createdAt || 0).getTime();
    const bTime = new Date(b.createdAt || 0).getTime();
    if (aTime !== bTime) return aTime - bTime;
    return String(a._id || '').localeCompare(String(b._id || ''));
  });
};

const GroupChat = ({ subject, userName, userRole, onBack, isEmbedded }) => {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [previewImage, setPreviewImage] = useState(null);
  const [activeMembers, setActiveMembers] = useState({});
  const [isTyping, setIsTyping] = useState(false);
  const [showTerminateConfirm, setShowTerminateConfirm] = useState(false);
  const [sessionEnded, setSessionEnded] = useState(false);
  const [showMembersMobile, setShowMembersMobile] = useState(false);
  const [composerError, setComposerError] = useState('');
  const [hasMore, setHasMore] = useState(false);
  const [isLoadingOlder, setIsLoadingOlder] = useState(false);
  const chatBottomRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const isFirstLoadRef = useRef(true);

  const activeRoomId = subject || 'General';
  const isGuest = userRole === 'Guest';
  const displayName = userName || (userRole === 'Teacher' ? 'Professor' : 'Student');
  const activeSender = isGuest ? displayName : `${displayName} (${userRole || 'Student'})`;
  const isHostActive = userRole === 'Teacher';

  useEffect(() => {
    setMessages([]);
    setHasMore(false);
    isFirstLoadRef.current = true;
  }, [activeRoomId]);

  const fetchMessages = useCallback(async () => {
    try {
      const query = new URLSearchParams({
        sender: activeSender,
        isTyping: isTyping.toString(),
        isHost: isHostActive.toString(),
        limit: String(MESSAGE_PAGE_SIZE),
      });
      const res = await apiFetch(
        `/api/messages/${encodeURIComponent(activeRoomId)}?${query}`,
      );
      if (res.ok) {
        const data = await res.json();
        const incoming = Array.isArray(data.messages) ? data.messages : [];
        if (isFirstLoadRef.current) {
          setMessages(incoming);
          setHasMore(Boolean(data.hasMore));
          isFirstLoadRef.current = false;
        } else {
          setMessages((prev) => mergeMessages(prev, incoming));
        }
        setActiveMembers(data.members && typeof data.members === 'object' ? data.members : {});
      }
    } catch (err) {
      console.error('Failed to fetch messaging logs.', err);
    }
  }, [activeRoomId, activeSender, isTyping, isHostActive]);

  const loadOlderMessages = async () => {
    const oldest = messages[0];
    if (!oldest?._id || isLoadingOlder) return;
    setIsLoadingOlder(true);
    try {
      const query = new URLSearchParams({
        sender: activeSender,
        isTyping: 'false',
        isHost: isHostActive.toString(),
        limit: String(MESSAGE_PAGE_SIZE),
        before: oldest._id,
      });
      const res = await apiFetch(
        `/api/messages/${encodeURIComponent(activeRoomId)}?${query}`,
      );
      if (res.ok) {
        const data = await res.json();
        const older = Array.isArray(data.messages) ? data.messages : [];
        setMessages((prev) => mergeMessages(prev, older));
        setHasMore(Boolean(data.hasMore));
      }
    } catch (err) {
      console.error('Failed to load older messages.', err);
    } finally {
      setIsLoadingOlder(false);
    }
  };

  const checkSessionAlive = useCallback(async () => {
    if (isHostActive || sessionEnded) return;
    try {
      const res = await fetch(
        `${API_BASE_URL}/api/sessions/status/${encodeURIComponent(activeRoomId)}`,
      );
      if (res.ok) {
        const data = await res.json();
        if (!data.active) setSessionEnded(true);
      }
    } catch (err) {
      console.error('Unable to check session status.', err);
    }
  }, [activeRoomId, isHostActive, sessionEnded]);

  useEffect(() => {
    fetchMessages();
    const msgInterval = setInterval(fetchMessages, 2500);
    return () => clearInterval(msgInterval);
  }, [fetchMessages]);

  useEffect(() => {
    if (isHostActive || sessionEnded) return undefined;
    checkSessionAlive();
    const aliveInterval = setInterval(checkSessionAlive, 3000);
    return () => clearInterval(aliveInterval);
  }, [checkSessionAlive, sessionEnded, isHostActive]);

  useEffect(() => () => clearTimeout(typingTimeoutRef.current), []);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const pushMessageNative = async (payloadOverride) => {
    setComposerError('');
    const defaultPayload = {
      roomId: activeRoomId,
      sender: activeSender,
      text: input,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      isSystem: false,
    };
    try {
      const res = await apiFetch('/api/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...defaultPayload, ...payloadOverride }),
      });
      if (!res.ok) throw new Error('Message could not be delivered.');
      await fetchMessages();
    } catch (err) {
      console.error('Transmission blocked.', err);
      setComposerError('Message could not be delivered. Check your connection and try again.');
    }
  };

  const handleTerminateSession = async () => {
    try {
      const res = await apiFetch(
        `/api/sessions/by-title/${encodeURIComponent(activeRoomId)}`,
        { method: 'DELETE' },
      );
      if (!res.ok) throw new Error('Session could not be terminated.');
      setShowTerminateConfirm(false);
      onBack();
    } catch (err) {
      console.error('Failed to terminate session.', err);
      setShowTerminateConfirm(false);
      setComposerError('Session could not be terminated. Please try again.');
    }
  };

  const handleSend = (e) => {
    e.preventDefault();
    const textOverride = input.trim();
    if (!textOverride) return;
    setInput('');
    setIsTyping(false);
    clearTimeout(typingTimeoutRef.current);
    pushMessageNative({ text: textOverride });
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    setShowAttachMenu(false);
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      pushMessageNative({
        text: file.type.startsWith('image/') ? 'Shared a photograph.' : 'Shared an attachment.',
        file: file.name,
        fileSize: formatFileSize(file.size),
        fileData: reader.result,
      });
    };
    reader.readAsDataURL(file);
  };

  const handleInputChange = (value) => {
    setInput(value);
    setIsTyping(true);
    clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => setIsTyping(false), 2000);
  };

  const memberNames = Object.keys(activeMembers).sort((a, b) => {
    if (activeMembers[a]?.isHost && !activeMembers[b]?.isHost) return -1;
    if (!activeMembers[a]?.isHost && activeMembers[b]?.isHost) return 1;
    if (a === activeSender) return -1;
    if (b === activeSender) return 1;
    return a.localeCompare(b);
  });

  return (
    <Motion.div
      className={`group-chat${isEmbedded ? ' group-chat--embedded' : ''}`}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
    >
      <AnimatePresence>
        {sessionEnded && (
          <Motion.div
            className="chat-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <Motion.div
              className="chat-modal"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            >
              <span className="chat-modal__icon chat-modal__icon--danger">
                <XCircle size={28} />
              </span>
              <h2>Session Ended</h2>
              <p>The host has terminated this session. All chat messages have been cleared.</p>
              <div className="chat-modal__actions">
                <Button variant="primary" iconLeft={<ArrowLeft size={16} />} onClick={onBack}>
                  Go back
                </Button>
              </div>
            </Motion.div>
          </Motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showTerminateConfirm && (
          <Motion.div
            className="chat-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowTerminateConfirm(false)}
          >
            <Motion.div
              className="chat-modal"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              onClick={(event) => event.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-labelledby="terminate-session-title"
            >
              <span className="chat-modal__icon chat-modal__icon--warning">
                <AlertTriangle size={28} />
              </span>
              <h2 id="terminate-session-title">Terminate session?</h2>
              <p>
                This will permanently end the session and delete all chat messages. All connected
                students will be disconnected.
              </p>
              <div className="chat-modal__actions">
                <Button
                  variant="secondary"
                  onClick={() => setShowTerminateConfirm(false)}
                >
                  Cancel
                </Button>
                <Button variant="danger" onClick={handleTerminateSession}>
                  Terminate
                </Button>
              </div>
            </Motion.div>
          </Motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {previewImage && (
          <Motion.div
            className="chat-image-preview"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setPreviewImage(null)}
            role="dialog"
            aria-modal="true"
            aria-label="Image preview"
          >
            <button
              type="button"
              className="chat-image-preview__close"
              onClick={() => setPreviewImage(null)}
              aria-label="Close image preview"
            >
              <X size={22} />
            </button>
            <Motion.img
              initial={{ scale: 0.96 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.96 }}
              src={previewImage}
              alt="Fullscreen preview"
              onClick={(event) => event.stopPropagation()}
            />
          </Motion.div>
        )}
      </AnimatePresence>

      <div className="group-chat__body">
        <aside
          className={`group-chat__sidebar${showMembersMobile ? ' is-open' : ''}`}
          aria-label="Class members"
        >
          <div className="group-chat__sidebar-head">
            <h3>
              <Users size={17} />
              Class Members
            </h3>
            <Badge tone="accent">{memberNames.length}</Badge>
          </div>
          <ul className="group-chat__members">
            <AnimatePresence initial={false}>
              {memberNames.map((memberName) => {
                const memberDetails = activeMembers[memberName] || {};
                const isMe = memberName === activeSender;
                return (
                  <Motion.li
                    key={memberName}
                    className={`group-chat__member${isMe ? ' is-me' : ''}`}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -8 }}
                  >
                    <Avatar
                      name={memberName}
                      size="sm"
                      tone={isMe || memberDetails.isHost ? 'solid' : 'soft'}
                    />
                    <span className="group-chat__member-info">
                      <span className="group-chat__member-name">
                        {memberName}
                        {memberDetails.isHost && <Badge tone="warning">Host</Badge>}
                        {isMe && !memberDetails.isHost && <Badge tone="neutral">You</Badge>}
                      </span>
                      {memberDetails.isTyping && !isMe && (
                        <span className="group-chat__member-typing">typing...</span>
                      )}
                    </span>
                  </Motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
        </aside>

        {showMembersMobile && (
          <button
            type="button"
            className="group-chat__backdrop"
            aria-label="Close members panel"
            onClick={() => setShowMembersMobile(false)}
          />
        )}

        <section className="group-chat__main">
          <header className="group-chat__head">
            <div className="comms-head__left">
              <IconButton label="Back" onClick={onBack}>
                <ArrowLeft size={18} />
              </IconButton>
              <div>
                <h2 className="comms-head__title">{activeRoomId}</h2>
                <span className="comms-head__status">
                  <i className="comms-status-dot" aria-hidden="true" />
                  Live session
                </span>
              </div>
            </div>
            <div className="group-chat__head-actions">
              <Button
                variant="secondary"
                size="sm"
                iconLeft={<Users size={15} />}
                onClick={() => setShowMembersMobile((open) => !open)}
                aria-expanded={showMembersMobile}
              >
                {memberNames.length}
              </Button>
              {isHostActive && (
                <Button
                  variant="danger"
                  size="sm"
                  iconLeft={<XCircle size={15} />}
                  onClick={() => setShowTerminateConfirm(true)}
                >
                  End
                </Button>
              )}
            </div>
          </header>

          <div className="comms-messages group-chat__messages" role="log" aria-live="polite">
            {hasMore && (
              <div className="load-more-row load-more-row--chat">
                <Button
                  variant="secondary"
                  size="sm"
                  loading={isLoadingOlder}
                  onClick={loadOlderMessages}
                >
                  {isLoadingOlder ? 'Loading...' : 'Load older messages'}
                </Button>
              </div>
            )}
            {messages.length === 0 ? (
              <div className="comms-empty">
                <div className="comms-empty__icon">
                  <Users size={22} />
                </div>
                <h3>No messages yet</h3>
                <p>Share a message or a file to start the conversation.</p>
              </div>
            ) : (
              <AnimatePresence initial={false}>
                {messages.map((msg) => {
                  const isSelf = msg.sender === activeSender;
                  const imageData = msg.fileData && msg.fileData.startsWith('data:image/');
                  return (
                    <Motion.div
                      key={msg._id}
                      className={`comms-msg${isSelf ? ' is-self' : ''}`}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.18 }}
                    >
                      <Avatar name={msg.sender || activeSender} size="sm" tone="solid" />
                      <div className="comms-msg__body">
                        {!isSelf && <span className="comms-msg__sender">{msg.sender}</span>}
                        <div className="comms-msg__bubble">
                          {imageData && (
                            <img
                              src={msg.fileData}
                              alt={msg.file || 'Shared image'}
                              className="comms-msg__image group-chat__previewable"
                              onClick={() => setPreviewImage(msg.fileData)}
                              role="button"
                              tabIndex={0}
                              onKeyDown={(event) => {
                                if (event.key === 'Enter' || event.key === ' ') {
                                  event.preventDefault();
                                  setPreviewImage(msg.fileData);
                                }
                              }}
                            />
                          )}
                          {msg.text && (
                            <p className="comms-msg__text group-chat__text">{msg.text}</p>
                          )}
                          {msg.file && !imageData && (
                            <a
                              href={msg.fileData || '#'}
                              download={msg.file}
                              className="comms-file"
                            >
                              <span className="comms-file__icon">
                                <FileText size={18} />
                              </span>
                              <span className="comms-file__meta">
                                <span className="comms-file__name">{msg.file}</span>
                                <span className="comms-file__size">{msg.fileSize}</span>
                              </span>
                            </a>
                          )}
                          <span className="comms-msg__meta">{msg.time}</span>
                        </div>
                      </div>
                    </Motion.div>
                  );
                })}
              </AnimatePresence>
            )}

            {memberNames.map((memberName) => {
              if (memberName === activeSender || !activeMembers[memberName]?.isTyping) return null;
              return (
                <Motion.div
                  key={`typing-${memberName}`}
                  className="comms-msg"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                >
                  <Avatar name={memberName} size="sm" tone="solid" />
                  <div className="comms-msg__body">
                    <span className="comms-msg__sender">{memberName}</span>
                    <div className="comms-msg__bubble">
                      <TypingAnimation />
                    </div>
                  </div>
                </Motion.div>
              );
            })}
            <div ref={chatBottomRef} />
          </div>

          <div className="comms-composer">
            {composerError && (
              <Alert
                tone="danger"
                icon={<AlertCircle size={16} />}
                className="comms-composer__alert"
              >
                {composerError}
              </Alert>
            )}
            <form className="comms-composer__form" onSubmit={handleSend}>
              <div className="comms-attach">
                <IconButton
                  label="Attach a file"
                  onClick={() => setShowAttachMenu((open) => !open)}
                  aria-expanded={showAttachMenu}
                  className={`comms-attach__toggle${showAttachMenu ? ' is-open' : ''}`}
                >
                  <Paperclip size={19} />
                </IconButton>
                <AnimatePresence>
                  {showAttachMenu && (
                    <Motion.div
                      className="comms-attach__menu"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 8 }}
                      transition={{ duration: 0.15 }}
                    >
                      <label className="comms-attach__item">
                        <span className="comms-attach__icon comms-attach__icon--violet">
                          <FileText size={17} />
                        </span>
                        <span>
                          <strong>Document</strong>
                          <small>PDF, DOC, TXT</small>
                        </span>
                        <input
                          type="file"
                          accept=".pdf,.doc,.docx,.txt"
                          onChange={handleFileUpload}
                        />
                      </label>
                      <label className="comms-attach__item">
                        <span className="comms-attach__icon comms-attach__icon--accent">
                          <ImageIcon size={17} />
                        </span>
                        <span>
                          <strong>Photo or video</strong>
                          <small>PNG, JPG, MP4</small>
                        </span>
                        <input
                          type="file"
                          accept="image/*,video/*"
                          onChange={handleFileUpload}
                        />
                      </label>
                    </Motion.div>
                  )}
                </AnimatePresence>
              </div>

              <input
                type="text"
                value={input}
                onChange={(event) => handleInputChange(event.target.value)}
                placeholder="Type your broadcast message right here..."
                className="comms-composer__input"
                aria-label="Message"
              />

              <IconButton
                type="submit"
                label="Send message"
                variant="primary"
                className="comms-composer__send"
                disabled={!input.trim()}
              >
                <Send size={17} />
              </IconButton>
            </form>
          </div>
        </section>
      </div>
    </Motion.div>
  );
};

export default GroupChat;
