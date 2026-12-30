import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion as Motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  Bot,
  BookOpen,
  Check,
  ClipboardList,
  Copy,
  FileText,
  GraduationCap,
  HelpCircle,
  Lightbulb,
  MessageSquare,
  Send,
  Sparkles,
} from 'lucide-react';
import { staggerContainer } from '../lib/motion';
import Alert from './ui/Alert';
import Badge from './ui/Badge';
import Card from './ui/Card';
import IconButton from './ui/IconButton';
import PageHeader from './ui/PageHeader';

const formatLine = (line) => {
  const parts = line.split(/(\*\*.*?\*\*|`.*?`)/g);
  return parts.map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={index}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code key={index} className="ai-md__code">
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
    <div className="ai-md">
      {lines.map((line, index) => {
        const trimmed = line.trim();
        if (line.startsWith('```')) return null;
        if (trimmed.startsWith('|') && trimmed.includes('---')) {
          return <hr key={index} className="ai-md__divider" />;
        }
        if (trimmed.startsWith('|')) {
          const cells = trimmed.split('|').filter((cell) => cell.trim() !== '');
          return (
            <div
              key={index}
              className={`ai-md__row${index === 0 ? ' is-header' : ''}`}
              style={{ gridTemplateColumns: `repeat(${Math.max(cells.length, 1)}, minmax(0, 1fr))` }}
            >
              {cells.map((cell, cellIndex) => (
                <div key={cellIndex} className="ai-md__cell">
                  {formatLine(cell.trim())}
                </div>
              ))}
            </div>
          );
        }
        if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
          return (
            <ul key={index} className="ai-md__list">
              <li>{formatLine(trimmed.substring(2))}</li>
            </ul>
          );
        }
        if (/^\d+\./.test(trimmed)) {
          return (
            <ol key={index} className="ai-md__list ai-md__list--ordered">
              <li>{formatLine(trimmed.replace(/^\d+\.\s*/, ''))}</li>
            </ol>
          );
        }
        if (line.startsWith('### ')) {
          return (
            <h4 key={index} className="ai-md__heading ai-md__heading--sub">
              {formatLine(line.substring(4))}
            </h4>
          );
        }
        if (line.startsWith('## ')) {
          return (
            <h3 key={index} className="ai-md__heading">
              {formatLine(line.substring(3))}
            </h3>
          );
        }
        if (trimmed === '') return <span key={index} className="ai-md__spacer" aria-hidden="true" />;
        return <p key={index}>{formatLine(line)}</p>;
      })}
    </div>
  );
};

const TypewriterText = ({ text }) => {
  const reduceMotion = useReducedMotion();
  const [visibleLength, setVisibleLength] = useState(0);

  useEffect(() => {
    if (reduceMotion) return undefined;
    const reset = setTimeout(() => setVisibleLength(0), 0);
    let index = 0;
    const interval = setInterval(() => {
      index += 1;
      setVisibleLength(index);
      if (index >= text.length) clearInterval(interval);
    }, 10);
    return () => {
      clearTimeout(reset);
      clearInterval(interval);
    };
  }, [text, reduceMotion]);

  return <MarkdownLite text={reduceMotion ? text : text.slice(0, visibleLength)} />;
};

const TypewriterDots = () => (
  <span className="chat-typing" aria-label="AI is thinking">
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

const ROLE_CONFIG = {
  Student: {
    eyebrow: 'AI Studio',
    title: 'AI Study Assistant',
    subtitle: 'Your personal tutor — ask questions, unpack concepts, and plan your study sessions.',
    panelTitle: 'AI Study Assistant',
    greeting:
      "Hello! I'm your study assistant. Ask me anything about your courses, assignments, or study tips — I'm here to help.",
    systemPrompt:
      'You are an expert AI Study Assistant for students. Structure your responses clearly with bolding (**text**), bullet points (-) or numbered lists (1.), and headers (## or ###). Keep explanations educational, professional, and clear.',
    introTitle: 'Quick prompts',
    introText: 'Click a prompt below to drop it into the message box, then add your own details.',
    icon: GraduationCap,
    prompts: [
      { label: 'Explain a concept', icon: BookOpen, tone: 'accent' },
      { label: 'Help with assignment', icon: HelpCircle, tone: 'violet' },
      { label: 'Study tips', icon: Lightbulb, tone: 'warning' },
      { label: 'Summarize notes', icon: Sparkles, tone: 'success' },
    ],
  },
  Teacher: {
    eyebrow: 'AI Studio',
    title: 'Teacher AI Workspace',
    subtitle: 'Plan lessons, build rubrics, and draft feedback with an assistant trained for educators.',
    panelTitle: 'Teacher AI Assistant',
    greeting:
      "Welcome! I'm your teaching assistant. I can help draft lesson plans, create grading rubrics, suggest assignment ideas, and write student feedback.",
    systemPrompt:
      'You are an expert instructional design assistant for teachers. Help create lesson plans, grading rubrics, assignment prompts, and constructive student feedback. Structure responses clearly with bolding (**text**), bullet points (-) or numbered lists (1.), and headers (## or ###). Keep guidance practical and aligned to clear learning outcomes.',
    introTitle: 'Teacher toolkit',
    introText: 'Pick a starting point below to add it to your prompt. Add subject and grade details for sharper results.',
    icon: Lightbulb,
    prompts: [
      { label: 'Draft a lesson plan', icon: ClipboardList, tone: 'accent' },
      { label: 'Create a grading rubric', icon: FileText, tone: 'violet' },
      { label: 'Suggest assignment ideas', icon: Sparkles, tone: 'success' },
      { label: 'Write student feedback', icon: MessageSquare, tone: 'warning' },
    ],
  },
};

const AIAssistantChat = ({ role = 'Student', immersive = false }) => {
  const config = ROLE_CONFIG[role] || ROLE_CONFIG.Student;
  const RoleIcon = config.icon;
  const [messageInput, setMessageInput] = useState('');
  const [chatMessages, setChatMessages] = useState([
    {
      id: 1,
      sender: 'AI Assistant',
      time: 'Just now',
      text: config.greeting,
      isSelf: false,
    },
  ]);
  const [isTyping, setIsTyping] = useState(false);
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const inputRef = useRef(null);
  const messagesEndRef = useRef(null);
  const copyTimeoutRef = useRef(null);

  useEffect(() => () => clearTimeout(copyTimeoutRef.current), []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages, isTyping]);

  const lastMessageId = useMemo(
    () => chatMessages[chatMessages.length - 1]?.id,
    [chatMessages],
  );

  const handleSendMessage = async (event) => {
    event.preventDefault();
    const userText = messageInput.trim();
    if (!userText || isTyping) return;

    const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const userMsg = {
      id: Date.now(),
      sender: 'You',
      time: now,
      text: userText,
      isSelf: true,
    };
    setChatMessages((prev) => [...prev, userMsg]);
    setMessageInput('');
    setError('');
    setIsTyping(true);

    try {
      const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
      if (!apiKey) throw new Error('AI assistant is not configured. Add VITE_GEMINI_API_KEY to your environment.');

      const promptWithSystem = `System: ${config.systemPrompt}\n\nUser Question: ${userText}`;
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ parts: [{ text: promptWithSystem }] }] }),
        },
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.error?.message || `API Error ${response.status}`);
      const aiText = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!aiText) throw new Error('No response was generated. Try rephrasing your question.');

      setChatMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          sender: 'AI Assistant',
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          text: aiText,
          isSelf: false,
        },
      ]);
    } catch (err) {
      console.error(`${role} AI error:`, err);
      setError(err.message || 'The assistant could not respond. Please try again.');
    } finally {
      setIsTyping(false);
    }
  };

  const handleQuickPrompt = (promptLabel) => {
    setMessageInput(promptLabel);
    setError('');
    inputRef.current?.focus();
  };

  const handleCopy = async (messageId, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(messageId);
      clearTimeout(copyTimeoutRef.current);
      copyTimeoutRef.current = setTimeout(() => setCopiedId(null), 1800);
    } catch (err) {
      console.error('Unable to copy response', err);
    }
  };

  return (
    <Motion.div
      className={`ai-page${immersive ? ' ai-page--flush' : ''}`}
      variants={staggerContainer}
      initial="hidden"
      animate="show"
    >
      {!immersive && (
        <PageHeader
          eyebrow={config.eyebrow}
          title={config.title}
          subtitle={config.subtitle}
          actions={
            <Badge tone="info" dot>
              Gemini 2.5 Flash
            </Badge>
          }
        />
      )}

      <div className={`ai-layout${immersive ? ' ai-layout--flush' : ''}`}>
        <Card className={`ai-chat${immersive ? ' ai-chat--flush' : ''}`} flat>
          <div className="ai-chat__head">
            <span className="ai-avatar">
              <Bot size={20} />
            </span>
            <div className="ai-chat__identity">
              <h2>{config.panelTitle}</h2>
              <span className={`ai-chat__status${isTyping ? ' is-thinking' : ''}`}>
                <i className="ai-status-dot" aria-hidden="true" />
                {isTyping ? 'Thinking...' : 'Online'}
              </span>
            </div>
            {immersive && (
              <Badge tone="info" dot className="ai-chat__badge">
                Gemini 2.5 Flash
              </Badge>
            )}
          </div>

          <div className="ai-messages" role="log" aria-live="polite">
            {chatMessages.map((msg) => (
              <Motion.div
                key={msg.id}
                className={`ai-msg${msg.isSelf ? ' is-self' : ''}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18 }}
              >
                <div className="ai-msg__bubble">
                  {msg.isSelf ? (
                    <p className="ai-msg__plain">{msg.text}</p>
                  ) : (
                    <div className="ai-msg__rich">
                      {msg.id === lastMessageId ? (
                        <TypewriterText text={msg.text} />
                      ) : (
                        <MarkdownLite text={msg.text} />
                      )}
                      <div className="ai-msg__footer">
                        <button
                          type="button"
                          className="ai-copy"
                          onClick={() => handleCopy(msg.id, msg.text)}
                          aria-label="Copy response"
                        >
                          {copiedId === msg.id ? <Check size={13} /> : <Copy size={13} />}
                          {copiedId === msg.id ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
                <span className="ai-msg__time">{msg.time}</span>
              </Motion.div>
            ))}

            {isTyping && (
              <div className="ai-msg">
                <div className="ai-msg__bubble">
                  <TypewriterDots />
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <div className="ai-composer">
            {error && (
              <Alert tone="danger" icon={<AlertCircle size={16} />} className="ai-composer__alert">
                {error}
              </Alert>
            )}
            <form className="ai-composer__form" onSubmit={handleSendMessage}>
              <input
                ref={inputRef}
                type="text"
                value={messageInput}
                onChange={(event) => setMessageInput(event.target.value)}
                placeholder={
                  role === 'Teacher'
                    ? 'Ask for a lesson plan, rubric, or feedback draft...'
                    : 'Ask me anything about your studies...'
                }
                className="comms-composer__input"
                aria-label="Ask the AI assistant"
              />
              <IconButton
                type="submit"
                label="Send message"
                variant="primary"
                className="comms-composer__send ai-send"
                disabled={!messageInput.trim() || isTyping}
              >
                {isTyping ? <span className="ui-spinner" aria-hidden="true" /> : <Send size={16} />}
              </IconButton>
            </form>
          </div>
        </Card>

        <aside className={`ai-sidebar${immersive ? ' ai-sidebar--flush' : ''}`}>
          <Card className="ai-intro-card">
            <span className="ai-intro-card__icon">
              <RoleIcon size={22} />
            </span>
            <h3>{config.introTitle}</h3>
            <p>{config.introText}</p>
          </Card>

          <div className="ai-prompts">
            {config.prompts.map((prompt) => {
              const PromptIcon = prompt.icon;
              return (
                <button
                  key={prompt.label}
                  type="button"
                  className="ai-prompt"
                  onClick={() => handleQuickPrompt(prompt.label)}
                >
                  <span className={`ai-prompt__icon ai-prompt__icon--${prompt.tone}`}>
                    <PromptIcon size={16} />
                  </span>
                  <span>{prompt.label}</span>
                </button>
              );
            })}
          </div>
        </aside>
      </div>
    </Motion.div>
  );
};

export default AIAssistantChat;
