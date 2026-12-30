export const EASE = [0.16, 1, 0.3, 1];

export const easeOut = [0.16, 1, 0.3, 1];
export const easeInOut = [0.45, 0, 0.55, 1];

export const springSoft = {
  type: 'spring',
  stiffness: 320,
  damping: 32,
  mass: 0.8,
};

export const pageVariants = {
  hidden: { opacity: 0, y: 8 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.28, ease: EASE },
  },
};

export const staggerContainer = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.045, delayChildren: 0.02 },
  },
};

export const staggerItem = {
  hidden: { opacity: 0, y: 10 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.24, ease: EASE },
  },
};

export const fadeIn = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { duration: 0.24, ease: EASE } },
};

export const menuVariants = {
  hidden: { opacity: 0, y: -6, scale: 0.98 },
  show: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.14, ease: EASE },
  },
  exit: {
    opacity: 0,
    y: -4,
    scale: 0.98,
    transition: { duration: 0.1, ease: EASE },
  },
};

export const hoverLift = { y: -2 };
export const tapScale = { scale: 0.98 };
export const viewportOnce = { once: true, margin: '0px 0px -80px 0px' };
