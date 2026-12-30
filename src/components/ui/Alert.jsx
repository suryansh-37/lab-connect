import React from 'react';

const Alert = ({ tone = 'info', icon, children, className = '', ...props }) => (
  <div className={['ui-alert', `ui-alert--${tone}`, className].filter(Boolean).join(' ')} role="alert" {...props}>
    {icon}
    <div>{children}</div>
  </div>
);

export default Alert;
