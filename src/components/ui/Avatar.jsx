import React from 'react';

const AVATAR_COLORS = ['#2563eb', '#0f8a8a', '#6d5bd0', '#b45309', '#be185d', '#0f766e'];

const colorForName = (name = '') => {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
};

const getInitials = (name = '') => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
};

const Avatar = ({ name = '', size = 'md', tone = 'soft', src, className = '', style }) => {
  const classes = [
    'ui-avatar',
    `ui-avatar--${size}`,
    src ? 'ui-avatar--image' : tone === 'solid' ? 'ui-avatar--solid' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const dynamicStyle = src
    ? style
    : {
        ...(tone === 'solid' ? { background: colorForName(name), color: '#ffffff' } : {}),
        ...style,
      };

  return (
    <span className={classes} style={dynamicStyle} aria-hidden="true">
      {src ? <img src={src} alt="" /> : getInitials(name)}
    </span>
  );
};

export default Avatar;
