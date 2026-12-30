import React from 'react';
import { motion as Motion, useReducedMotion } from 'framer-motion';

const Card = ({
  children,
  interactive = false,
  inset = false,
  flat = false,
  className = '',
  onClick,
  variants,
  whileHover,
  ...props
}) => {
  const reduceMotion = useReducedMotion();
  const isInteractive = interactive || Boolean(onClick);
  const classes = [
    'ui-card',
    isInteractive ? 'ui-card--interactive' : '',
    inset ? 'ui-card--inset' : '',
    flat ? 'ui-card--flat' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <Motion.div
      className={classes}
      onClick={onClick}
      variants={variants}
      whileHover={whileHover || (isInteractive && !reduceMotion ? { y: -2 } : undefined)}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      {...props}
    >
      {children}
    </Motion.div>
  );
};

export default Card;
