import React from 'react';
import { motion as Motion, useReducedMotion } from 'framer-motion';

const Button = ({
  children,
  variant = 'primary',
  size = 'md',
  iconLeft,
  iconRight,
  loading = false,
  fullWidth = false,
  rounded = false,
  className = '',
  disabled = false,
  type = 'button',
  ...props
}) => {
  const reduceMotion = useReducedMotion();
  const classes = [
    'ui-btn',
    `ui-btn--${variant}`,
    size !== 'md' ? `ui-btn--${size}` : '',
    fullWidth ? 'ui-btn--full' : '',
    rounded ? 'ui-btn--rounded' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <Motion.button
      type={type}
      className={classes}
      disabled={disabled || loading}
      whileTap={reduceMotion || disabled || loading ? undefined : { scale: 0.98 }}
      transition={{ duration: 0.12 }}
      {...props}
    >
      {loading ? <span className="ui-spinner" aria-hidden="true" /> : iconLeft}
      {children}
      {!loading && iconRight}
    </Motion.button>
  );
};

export default Button;
