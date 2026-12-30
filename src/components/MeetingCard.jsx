import React, { useEffect, useRef, useState } from 'react';
import { motion as Motion } from 'framer-motion';
import { CalendarDays, Check, Clock, Copy, ExternalLink, Pencil, Trash2, Video } from 'lucide-react';
import { staggerItem } from '../lib/motion';
import { isSessionLive } from '../lib/sessions';
import Badge from './ui/Badge';
import IconButton from './ui/IconButton';

const parseMeetingDate = (value) => {
  if (!value) return null;
  const text = String(value);
  let match = /^(\d{4})-(\d{2})-(\d{2})/.exec(text);
  if (match) {
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  }
  match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text);
  if (match) {
    return new Date(Number(match[3]), Number(match[1]) - 1, Number(match[2]));
  }
  const parsed = new Date(text);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const formatMeetingDate = (value) => {
  const date = parseMeetingDate(value);
  if (!date) return value || 'Date TBA';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

const MeetingCard = ({ meeting, role, onDelete, onEdit, onJoin, isDeleting = false }) => {
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef(null);
  const live = isSessionLive(meeting);

  useEffect(
    () => () => {
      if (copyTimer.current) window.clearTimeout(copyTimer.current);
    },
    []
  );

  const handleCopyOtp = async () => {
    if (!meeting.otp) return;
    try {
      await navigator.clipboard.writeText(String(meeting.otp));
      setCopied(true);
      if (copyTimer.current) window.clearTimeout(copyTimer.current);
      copyTimer.current = window.setTimeout(() => setCopied(false), 1600);
    } catch (err) {
      console.error('Failed to copy guest pass:', err);
    }
  };

  return (
    <Motion.div
      layout
      variants={staggerItem}
      className={`ui-card meeting-card${live ? ' is-live' : ''}`}
    >
      <div className="meeting-card__main">
        <span className="meeting-card__icon">
          <Video size={20} />
        </span>
        <div className="meeting-card__body">
          <div className="meeting-card__title-row">
            <h3>{meeting.title}</h3>
            <span className="meeting-card__badges">
              {live && (
                <Badge tone="success" dot>
                  Live now
                </Badge>
              )}
              <Badge tone="neutral">{meeting.classGroup || 'General'}</Badge>
            </span>
          </div>

          <div className="meeting-card__meta">
            <span>
              <CalendarDays size={14} />
              {formatMeetingDate(meeting.date)}
            </span>
            <span>
              <Clock size={14} />
              {meeting.time || 'Time TBA'}
            </span>
          </div>

          {meeting.otp && (
            <div className="meeting-card__otp">
              <span>Guest pass</span>
              <code>{meeting.otp}</code>
              <IconButton
                label={copied ? 'Guest pass copied' : 'Copy guest pass'}
                size="sm"
                onClick={handleCopyOtp}
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
              </IconButton>
            </div>
          )}
        </div>
      </div>

      <div className="meeting-card__actions">
        {meeting.link && onJoin && (
          <button
            type="button"
            className="ui-btn ui-btn--primary ui-btn--sm"
            onClick={() => onJoin(meeting)}
          >
            Join live
            <Video size={14} />
          </button>
        )}
        {meeting.link && (
          <a
            className="ui-btn ui-btn--secondary ui-btn--sm ui-btn--icon"
            href={meeting.link}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Open ${meeting.title} in a new tab`}
            title="Open link in a new tab"
          >
            <ExternalLink size={15} />
          </a>
        )}
        {role === 'Teacher' && onEdit && (
          <IconButton
            label={`Edit ${meeting.title}`}
            size="sm"
            onClick={() => onEdit(meeting)}
          >
            <Pencil size={15} />
          </IconButton>
        )}
        {role === 'Teacher' && onDelete && (
          <IconButton
            label={`Delete ${meeting.title}`}
            size="sm"
            className="icon-btn--danger"
            disabled={isDeleting}
            onClick={() => onDelete(meeting)}
          >
            <Trash2 size={16} />
          </IconButton>
        )}
      </div>
    </Motion.div>
  );
};

export default MeetingCard;
