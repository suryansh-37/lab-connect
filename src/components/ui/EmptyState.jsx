import React from 'react';

const EmptyState = ({ media, title, description, actions, className = '' }) => (
  <div className={['ui-empty', className].filter(Boolean).join(' ')}>
    {media && <div className="ui-empty__media">{media}</div>}
    {title && <h3 className="ui-empty__title">{title}</h3>}
    {description && <p className="ui-empty__description">{description}</p>}
    {actions && <div className="ui-empty__actions">{actions}</div>}
  </div>
);

export default EmptyState;
