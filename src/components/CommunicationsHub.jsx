import React, { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion as Motion } from 'framer-motion';
import {
  AlertCircle,
  Beaker,
  FileText,
  Image as ImageIcon,
  Paperclip,
  Pencil,
  Send,
  Sparkles,
  Users,
} from 'lucide-react';
import { API_BASE_URL, apiFetch } from '../config/api';
import { AppContext } from '../context/AppContext';
import { staggerContainer } from '../lib/motion';
import Alert from './ui/Alert';
import Avatar from './ui/Avatar';
import Badge from './ui/Badge';
import Button from './ui/Button';
import IconButton from './ui/IconButton';
import PageHeader from './ui/PageHeader';
import Skeleton from './ui/Skeleton';

const formatLine = (line) => {
  const parts = line.split(/(\*\*.*?\*\*|`.*?`)/g);
  return parts.map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={index}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code key={index} className="comms-md__code">
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
};

const MarkdownLite = ({ text }) => {
  const lines = text.split('\n');
  return (
    <div className="comms-md">
      {lines.map((line, index) => {
        const trimmed = line.trim();
        if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
          return (
            <ul key={index} className="comms-md__list">
              <li>{formatLine(trimmed.substring(2))}</li>
            </ul>
          );
        }
        return <p key={index}>{formatLine(line)}</p>;
      })}
    </div>
  );
};

const formatFileSize = (bytes) => {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const MESSAGE_PAGE_SIZE = 30;
const INBOX_WIDTH_STORAGE_KEY = 'labconnect:comms-inbox-width';
const MIN_INBOX_WIDTH = 200;
const MAX_INBOX_WIDTH = 420;

const clampInboxWidth = (value) => Math.min(Math.max(Math.round(value), MIN_INBOX_WIDTH), MAX_INBOX_WIDTH);

const readStoredInboxWidth = () => {
  try {
    const stored = Number(window.localStorage.getItem(INBOX_WIDTH_STORAGE_KEY));
    return Number.isFinite(stored) && stored > 0 ? clampInboxWidth(stored) : null;
  } catch (err) {
    console.error('Unable to read saved inbox width', err);
    return null;
  }
};

const saveInboxWidth = (value) => {
  try {
    window.localStorage.setItem(INBOX_WIDTH_STORAGE_KEY, String(value));
  } catch (err) {
    console.error('Unable to save inbox width', err);
  }
};

const clearStoredInboxWidth = () => {
  try {
    window.localStorage.removeItem(INBOX_WIDTH_STORAGE_KEY);
  } catch (err) {
    console.error('Unable to clear saved inbox width', err);
  }
};

const mergeMessages = (existing, incoming) => {
  const byId = new Map();
  [...existing, ...incoming].forEach((message) => {
    const key = message?._id || `${message?.sender}-${message?.time}-${message?.text}`;
    byId.set(key, message);
  });
  return Array.from(byId.values()).sort((a, b) => {
    const aTime = new Date(a.createdAt || 0).getTime();
    const bTime = new Date(b.createdAt || 0).getTime();
    if (aTime !== bTime) return aTime - bTime;
    return String(a._id || '').localeCompare(String(b._id || ''));
  });
};

const CommunicationsHub = ({ profileData, immersive = false }) => {
  const { currentUser } = useContext(AppContext);
  const resolvedRole = currentUser?.role || (immersive ? 'Teacher' : 'Student');
  const resolvedName = currentUser?.fullName || profileData?.fullName || resolvedRole;
  const senderName = `${resolvedName} (${resolvedRole})`;

  const [activeChatId, setActiveChatId] = useState('global-stream');
  const [messageInput, setMessageInput] = useState('');
  const [messages, setMessages] = useState([]);
  const [members, setMembers] = useState({});
  const [chatRooms, setChatRooms] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [isTypingAI, setIsTypingAI] = useState(false);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [composerError, setComposerError] = useState('');
  const [hasMore, setHasMore] = useState(false);
  const [isLoadingOlder, setIsLoadingOlder] = useState(false);
  const [inboxWidth, setInboxWidth] = useState(readStoredInboxWidth);
  const [isResizing, setIsResizing] = useState(false);
  const composerRef = useRef(null);
  const shellRef = useRef(null);
  const inboxRef = useRef(null);
  const isFirstLoadRef = useRef(true);

  const fetchMessages = useCallback(async () => {
    try {
      const query = new URLSearchParams({
        sender: senderName,
        limit: String(MESSAGE_PAGE_SIZE),
      });
      const res = await apiFetch(
        `/api/messages/${encodeURIComponent(activeChatId)}?${query}`,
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
        setMembers(data.members && typeof data.members === 'object' ? data.members : {});
      }
    } catch (err) {
      console.error('Failed to fetch messages', err);
    } finally {
      setIsLoading(false);
    }
  }, [activeChatId, senderName]);

  const fetchChatRooms = useCallback(async () => {
    try {
      const res = await apiFetch('/api/sessions');
      if (res.ok) {
        const data = await res.json();
        setChatRooms(Array.isArray(data) ? data.filter((session) => session.isTempChat) : []);
      }
    } catch (err) {
      console.error('Failed to fetch chat rooms', err);
    }
  }, []);

  useEffect(() => {
    setMessages([]);
    setHasMore(false);
    isFirstLoadRef.current = true;
  }, [activeChatId]);

  useEffect(() => {
    setIsLoading(true);
    setMembers({});
    fetchMessages();
    const interval = setInterval(fetchMessages, 3000);
    return () => clearInterval(interval);
  }, [fetchMessages]);

  const loadOlderMessages = async () => {
    const oldest = messages[0];
    if (!oldest?._id || isLoadingOlder) return;
    setIsLoadingOlder(true);
    try {
      const query = new URLSearchParams({
        sender: senderName,
        limit: String(MESSAGE_PAGE_SIZE),
        before: oldest._id,
      });
      const res = await apiFetch(
        `/api/messages/${encodeURIComponent(activeChatId)}?${query}`,
      );
      if (res.ok) {
        const data = await res.json();
        const older = Array.isArray(data.messages) ? data.messages : [];
        setMessages((prev) => mergeMessages(prev, older));
        setHasMore(Boolean(data.hasMore));
      }
    } catch (err) {
      console.error('Failed to load older messages', err);
    } finally {
      setIsLoadingOlder(false);
    }
  };

  useEffect(() => {
    fetchChatRooms();
    const interval = setInterval(fetchChatRooms, 5000);
    return () => clearInterval(interval);
  }, [fetchChatRooms]);

  const pushMessage = async (payload) => {
    setComposerError('');
    const res = await apiFetch('/api/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        roomId: activeChatId,
        sender: senderName,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        ...payload,
      }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.message || 'Message could not be delivered.');
    }
    const created = await res.json();
    setMessages((prev) => mergeMessages(prev, [created]));
    return created;
  };

  const handleSendMessage = async (event) => {
    event.preventDefault();
    const text = messageInput.trim();
    if (!text || isSending) return;
    setIsSending(true);
    try {
      await pushMessage({ text, isSystem: false });
      setMessageInput('');
    } catch (err) {
      console.error('Failed to send message', err);
      setComposerError(err.message || 'Message could not be delivered.');
    } finally {
      setIsSending(false);
    }
  };

  const handleFileUpload = (event, kind) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    setShowAttachMenu(false);
    if (!file) return;
    setComposerError('');
    const reader = new FileReader();
    reader.onloadend = async () => {
      try {
        await pushMessage({
          text: kind === 'image' ? 'Shared a photograph.' : 'Shared an attachment.',
          file: file.name,
          fileSize: formatFileSize(file.size),
          fileData: reader.result,
          isSystem: false,
        });
      } catch (err) {
        console.error('Failed to upload attachment', err);
        setComposerError(err.message || 'Attachment could not be sent.');
      }
    };
    reader.readAsDataURL(file);
  };

  const suggestAI = async () => {
    if (messages.length === 0 || isTypingAI) return;
    setIsTypingAI(true);
    setComposerError('');
    const lastMessage = messages[messages.length - 1];
    const prompt =
      resolvedRole === 'Teacher'
        ? `Suggest a short, professional teacher response to this student message: "${lastMessage.text}"`
        : `Suggest a short, professional response to this message: "${lastMessage.text}"`;
    try {
      const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
      if (!apiKey) throw new Error('AI helper is not configured.');
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
        },
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.error?.message || `API Error ${response.status}`);
      const suggestion = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (!suggestion) throw new Error('AI returned an empty suggestion.');
      setMessageInput(suggestion);
      composerRef.current?.focus();
    } catch (error) {
      console.error('AI Suggest Error', error);
      setComposerError(`AI helper unavailable: ${error.message}`);
    } finally {
      setIsTypingAI(false);
    }
  };

  const isGlobalStream = activeChatId === 'global-stream';
  const activeStatus = isGlobalStream ? 'Class-wide channel' : 'Temporary session';
  const onlineCount = Object.keys(members).length;

  const focusComposer = () => {
    composerRef.current?.focus();
  };

  const getMaxInboxWidth = useCallback(() => {
    const shell = shellRef.current;
    if (!shell) return MAX_INBOX_WIDTH;
    const width = shell.getBoundingClientRect().width;
    if (!width) return MAX_INBOX_WIDTH;
    return Math.max(MIN_INBOX_WIDTH, Math.min(MAX_INBOX_WIDTH, Math.floor(width * 0.55)));
  }, []);

  const applyInboxWidth = useCallback(
    (value) => {
      const next = Math.min(Math.max(Math.round(value), MIN_INBOX_WIDTH), getMaxInboxWidth());
      setInboxWidth(next);
      saveInboxWidth(next);
      return next;
    },
    [getMaxInboxWidth],
  );

  const handleResizeStart = (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const inbox = inboxRef.current;
    const shell = shellRef.current;
    if (!inbox || !shell) return;
    event.preventDefault();
    const target = event.currentTarget;
    const startX = event.clientX;
    const startWidth = Math.round(inbox.getBoundingClientRect().width);
    const maxWidth = getMaxInboxWidth();
    let latest = Math.min(Math.max(startWidth, MIN_INBOX_WIDTH), maxWidth);
    try {
      target.setPointerCapture(event.pointerId);
    } catch (err) {
      console.error('Unable to capture pointer for resize', err);
    }
    setIsResizing(true);

    const handleMove = (moveEvent) => {
      latest = Math.min(
        Math.max(Math.round(startWidth + (moveEvent.clientX - startX)), MIN_INBOX_WIDTH),
        maxWidth,
      );
      setInboxWidth(latest);
    };
    const finish = () => {
      target.removeEventListener('pointermove', handleMove);
      target.removeEventListener('pointerup', finish);
      target.removeEventListener('pointercancel', finish);
      setIsResizing(false);
      saveInboxWidth(latest);
    };
    target.addEventListener('pointermove', handleMove);
    target.addEventListener('pointerup', finish);
    target.addEventListener('pointercancel', finish);
  };

  const handleResizeReset = () => {
    setInboxWidth(null);
    clearStoredInboxWidth();
  };

  const handleResizeKeyDown = (event) => {
    const inbox = inboxRef.current;
    if (!inbox) return;
    const current = Math.round(inbox.getBoundingClientRect().width);
    const step = event.shiftKey ? 48 : 16;
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      applyInboxWidth(current - step);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      applyInboxWidth(current + step);
    } else if (event.key === 'Home') {
      event.preventDefault();
      applyInboxWidth(MIN_INBOX_WIDTH);
    } else if (event.key === 'End') {
      event.preventDefault();
      applyInboxWidth(getMaxInboxWidth());
    }
  };

  useEffect(() => {
    if (!isResizing) return undefined;
    document.body.classList.add('comms-is-resizing');
    return () => document.body.classList.remove('comms-is-resizing');
  }, [isResizing]);

  const shell = (
    <div
      ref={shellRef}
      className={`comms-shell${immersive ? ' comms-shell--flush' : ''}${isResizing ? ' is-resizing' : ''}`}
      style={inboxWidth != null ? { '--comms-inbox-width': `${inboxWidth}px` } : undefined}
    >
      <aside className="comms-inbox" ref={inboxRef}>
        <div className="comms-inbox__head">
          <div className="comms-inbox__title">
            <h2>Inbox</h2>
            <Badge tone="neutral">{chatRooms.length + 1}</Badge>
          </div>
          <Button variant="ghost" size="sm" iconLeft={<Pencil size={14} />} onClick={focusComposer}>
            New message
          </Button>
        </div>
        <div className="comms-inbox__list" role="tablist" aria-label="Conversations">
          <button
            type="button"
            role="tab"
            aria-selected={isGlobalStream}
            className={`comms-room${isGlobalStream ? ' is-active' : ''}`}
            onClick={() => setActiveChatId('global-stream')}
          >
            <span className="comms-room__icon comms-room__icon--global">
              <Beaker size={20} />
            </span>
            <span className="comms-room__body">
              <span className="comms-room__top">
                <span className="comms-room__title">Global Stream</span>
                <span className="comms-room__meta">Class-wide</span>
              </span>
              <span className="comms-room__desc">Active classroom communication channel</span>
            </span>
          </button>
          {chatRooms.map((room) => {
            const isActive = activeChatId === room.title;
            return (
              <button
                key={room._id}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`comms-room${isActive ? ' is-active' : ''}`}
                onClick={() => setActiveChatId(room.title)}
              >
                <span className="comms-room__icon">
                  <Users size={20} />
                </span>
                <span className="comms-room__body">
                  <span className="comms-room__top">
                    <span className="comms-room__title">{room.title}</span>
                    <span className="comms-room__meta">Temp</span>
                  </span>
                  <span className="comms-room__desc">Generated room · {room.classGroup || 'General'}</span>
                </span>
              </button>
            );
          })}
        </div>
      </aside>

      <div
        className={`comms-resizer${isResizing ? ' is-dragging' : ''}`}
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize conversation list"
        aria-valuemin={MIN_INBOX_WIDTH}
        aria-valuemax={MAX_INBOX_WIDTH}
        aria-valuenow={inboxWidth ?? 260}
        tabIndex={0}
        title="Drag to resize · double-click to reset"
        onPointerDown={handleResizeStart}
        onDoubleClick={handleResizeReset}
        onKeyDown={handleResizeKeyDown}
      >
        <span className="comms-resizer__grip" aria-hidden="true" />
      </div>

      <section className="comms-main">
        <header className="comms-head">
          <div className="comms-head__left">
            <span className={`comms-head__icon${isGlobalStream ? ' comms-head__icon--global' : ''}`}>
              {isGlobalStream ? <Beaker size={20} /> : <Users size={20} />}
            </span>
            <div>
              <h2 className="comms-head__title">{isGlobalStream ? 'Global Stream' : activeChatId}</h2>
              <span className="comms-head__status">
                <i className="comms-status-dot" aria-hidden="true" />
                {activeStatus}
                {onlineCount > 0
                  ? ` · ${onlineCount} online`
                  : ''}
              </span>
            </div>
          </div>
        </header>

        <div className="comms-messages" role="log" aria-live="polite">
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
          {isLoading ? (
            <div className="comms-skeleton" aria-hidden="true">
              {[0, 1, 2].map((item) => (
                <div key={item} className="comms-skeleton__row">
                  <Skeleton width={34} height={34} radius="50%" />
                  <div className="comms-skeleton__bubble">
                    <Skeleton width="72%" height={12} />
                    <Skeleton width="45%" height={10} />
                  </div>
                </div>
              ))}
            </div>
          ) : messages.length === 0 ? (
            <div className="comms-empty">
              <div className="comms-empty__icon">
                <Beaker size={22} />
              </div>
              <h3>No messages yet</h3>
              <p>Start the conversation by sending a message below.</p>
            </div>
          ) : (
            <AnimatePresence initial={false}>
              {messages.map((msg) => {
                const isSelf = msg.sender === senderName;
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
                    <Avatar name={msg.sender || senderName} size="sm" tone="solid" />
                    <div className="comms-msg__body">
                      {!isSelf && <span className="comms-msg__sender">{msg.sender}</span>}
                      <div className="comms-msg__bubble">
                        {imageData && (
                          <img
                            src={msg.fileData}
                            alt={msg.file || 'Shared image'}
                            className="comms-msg__image"
                          />
                        )}
                        {msg.text && (
                          <div className="comms-msg__text">
                            <MarkdownLite text={msg.text} />
                          </div>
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
                        <span className="comms-msg__meta">
                          {isSelf ? `${msg.sender} · ${msg.time}` : msg.time}
                        </span>
                      </div>
                    </div>
                  </Motion.div>
                );
              })}
            </AnimatePresence>
          )}
        </div>

        <div className="comms-composer">
          {composerError && (
            <Alert tone="danger" icon={<AlertCircle size={16} />} className="comms-composer__alert">
              {composerError}
            </Alert>
          )}
          <form className="comms-composer__form" onSubmit={handleSendMessage}>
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
                        onChange={(event) => handleFileUpload(event, 'document')}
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
                        onChange={(event) => handleFileUpload(event, 'image')}
                      />
                    </label>
                  </Motion.div>
                )}
              </AnimatePresence>
            </div>

            <input
              ref={composerRef}
              id="comms-message-input"
              type="text"
              value={messageInput}
              onChange={(event) => setMessageInput(event.target.value)}
              placeholder="Write a message..."
              className="comms-composer__input"
              aria-label="Message"
            />

            <Button
              variant="ghost"
              size="sm"
              className="comms-composer__ai"
              iconLeft={<Sparkles size={15} />}
              onClick={suggestAI}
              loading={isTypingAI}
              disabled={messages.length === 0}
            >
              {isTypingAI ? 'Thinking' : 'AI Suggest'}
            </Button>

            <IconButton
              type="submit"
              label="Send message"
              variant="primary"
              className="comms-composer__send"
              disabled={!messageInput.trim() || isSending}
            >
              {isSending ? <span className="ui-spinner" aria-hidden="true" /> : <Send size={17} />}
            </IconButton>
          </form>
        </div>
      </section>
    </div>
  );

  if (immersive) {
    return <div className="comms-page comms-page--flush">{shell}</div>;
  }

  return (
    <Motion.div className="comms-page" variants={staggerContainer} initial="hidden" animate="show">
      <PageHeader
        eyebrow="Communication"
        title="Scholar Stream Inbox"
        subtitle="Stay connected with class-wide updates and temporary session rooms."
      />
      {shell}
    </Motion.div>
  );
};

export default CommunicationsHub;
