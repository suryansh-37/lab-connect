import React from 'react';

const Tabs = ({ items = [], activeId, onChange, className = '', ariaLabel = 'Tabs' }) => (
  <div className={['ui-tabs', className].filter(Boolean).join(' ')} role="tablist" aria-label={ariaLabel}>
    {items.map((item) => {
      const isActive = item.id === activeId;
      return (
        <button
          key={item.id}
          type="button"
          role="tab"
          aria-selected={isActive}
          className={['ui-tab', isActive ? 'ui-tab--active' : ''].filter(Boolean).join(' ')}
          onClick={() => onChange && onChange(item.id)}
        >
          {item.icon}
          {item.label}
          {typeof item.count === 'number' && (
            <span style={{ opacity: 0.65, fontVariantNumeric: 'tabular-nums' }}>{item.count}</span>
          )}
        </button>
      );
    })}
  </div>
);

export default Tabs;
