import React from 'react';
import Card from './Card';
import { staggerItem } from '../../lib/motion';

const StatCard = ({ label, value, suffix, icon, hint, tone, className = '', style }) => (
  <Card variants={staggerItem} className={['ui-stat', className].filter(Boolean).join(' ')} style={style}>
    <div className="ui-stat__top">
      <span className="ui-stat__label">{label}</span>
      {icon && (
        <span className="ui-stat__icon" style={tone ? { color: tone, background: 'color-mix(in srgb, currentColor 10%, transparent)' } : undefined}>
          {icon}
        </span>
      )}
    </div>
    <div className="ui-stat__value">
      {value}
      {suffix && <small> {suffix}</small>}
    </div>
    {hint && <div className="ui-stat__foot">{hint}</div>}
  </Card>
);

export default StatCard;
