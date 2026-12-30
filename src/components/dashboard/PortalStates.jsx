import React from 'react';
import { AlertTriangle } from 'lucide-react';
import Button from '../ui/Button';

export const PortalLoading = ({ label = 'Loading portal...' }) => (
  <div className="portal-state" role="status" aria-live="polite">
    <span className="ui-spinner ui-spinner--lg" aria-hidden="true" />
    <p className="portal-state__label">{label}</p>
  </div>
);

export const PortalError = ({
  title = 'Session expired',
  message,
  actionLabel = 'Return to login',
  onAction,
}) => (
  <div className="portal-state" role="alert">
    <div className="portal-state__card">
      <span className="portal-state__icon">
        <AlertTriangle size={22} />
      </span>
      <h1 className="portal-state__title">{title}</h1>
      {message && <p className="portal-state__message">{message}</p>}
      {onAction && (
        <Button variant="primary" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  </div>
);
