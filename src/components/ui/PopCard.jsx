/* eslint-disable react-refresh/only-export-components */
import React from 'react';
import Card from './Card';
import { staggerContainer, staggerItem, hoverLift } from '../../lib/motion';

export const containerVariants = staggerContainer;
export const cardVariants = staggerItem;
export const hover3D = hoverLift;

export const PopCard = ({ children, style, onClick, className = '', ...props }) => (
  <Card
    variants={cardVariants}
    onClick={onClick}
    className={className}
    style={{ padding: '1.25rem', ...style }}
    {...props}
  >
    {children}
  </Card>
);

export default PopCard;
