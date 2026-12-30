import React from 'react';
import { motion as Motion } from 'framer-motion';
import { staggerContainer, staggerItem } from '../../lib/motion';

const PageHeader = ({ eyebrow, title, subtitle, actions, className = '' }) => (
  <Motion.header
    className={['ui-page-header', className].filter(Boolean).join(' ')}
    variants={staggerContainer}
    initial="hidden"
    animate="show"
  >
    <Motion.div className="ui-page-header__text" variants={staggerItem}>
      {eyebrow && <span className="ui-eyebrow">{eyebrow}</span>}
      <h1 className="ui-page-title">{title}</h1>
      {subtitle && <p className="ui-page-subtitle">{subtitle}</p>}
    </Motion.div>
    {actions && (
      <Motion.div className="ui-page-header__actions" variants={staggerItem}>
        {actions}
      </Motion.div>
    )}
  </Motion.header>
);

export default PageHeader;
