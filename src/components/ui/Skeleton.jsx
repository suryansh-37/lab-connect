import React from 'react';

const Skeleton = ({ width = '100%', height = 14, radius, className = '', style }) => (
  <span
    className={['ui-skeleton', className].filter(Boolean).join(' ')}
    style={{ width, height, borderRadius: radius, ...style }}
    aria-hidden="true"
  />
);

export const SkeletonText = ({ lines = 3, width = '100%' }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', width }}>
    {Array.from({ length: lines }).map((_, index) => (
      <Skeleton key={index} width={index === lines - 1 ? '65%' : '100%'} height={12} />
    ))}
  </div>
);

export default Skeleton;
