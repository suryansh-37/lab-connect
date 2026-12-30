import React from 'react';
import { motion as Motion, useReducedMotion } from 'framer-motion';

const IconButton = ({
  children,
  label,
  variant = 'ghost',
  size = 'md',
  className = '',
  type = 'button',
  ...props
}) => {
  const reduceMotion = useReducedMotion();
  const classes = ['ui-btn', `ui-btn--${variant}`, 'ui-btn--icon', size !== 'md' ? `ui-btn--${size}` : '', className]
    .filter(Boolean)
    .join(' ');

  return (
    <Motion.button
      type={type}
      aria-label={label}
      title={label}
      className={classes}
      whileTap={reduceMotion ? undefined : { scale: 0.96 }}
      transition={{ duration: 0.12 }}
      {...props}
    >
      {children}
    </Motion.button>
  );
};

export default IconButton;
