import React from 'react';

const Badge = ({ children, tone = 'neutral', dot = false, className = '', ...props }) => (
  <span className={['ui-badge', `ui-badge--${tone}`, className].filter(Boolean).join(' ')} {...props}>
    {dot && <span className="ui-badge__dot" aria-hidden="true" />}
    {children}
  </span>
);

export default Badge;
