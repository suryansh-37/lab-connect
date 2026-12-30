import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion as Motion } from 'framer-motion';
import { AlertTriangle, HelpCircle } from 'lucide-react';
import { ConfirmContext } from '../../context/ConfirmContext';
import Button from './Button';

export const ConfirmProvider = ({ children }) => {
  const [request, setRequest] = useState(null);
  const resolveRef = useRef(null);
  const previousFocusRef = useRef(null);

  const settle = useCallback((result) => {
    const resolve = resolveRef.current;
    resolveRef.current = null;
    if (resolve) resolve(result);
    setRequest(null);
    const previous = previousFocusRef.current;
    previousFocusRef.current = null;
    if (previous && typeof previous.focus === 'function') {
      window.setTimeout(() => previous.focus(), 0);
    }
  }, []);

  const confirm = useCallback((options) => {
    if (resolveRef.current) {
      resolveRef.current(false);
      resolveRef.current = null;
    }
    previousFocusRef.current = document.activeElement;
    return new Promise((resolve) => {
      resolveRef.current = resolve;
      setRequest({
        title: 'Are you sure?',
        message: '',
        confirmLabel: 'Confirm',
        cancelLabel: 'Cancel',
        tone: 'danger',
        ...options,
      });
    });
  }, []);

  useEffect(() => {
    if (!request) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        settle(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [request, settle]);

  const isDanger = (request?.tone || 'danger') === 'danger';

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {createPortal(
        <AnimatePresence>
          {request && (
            <Motion.div
              className="confirm-overlay"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={(event) => {
                if (event.target === event.currentTarget) settle(false);
              }}
            >
              <Motion.div
                className="confirm-dialog"
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="confirm-dialog-title"
                aria-describedby={request.message ? 'confirm-dialog-message' : undefined}
                initial={{ opacity: 0, y: 10, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.98 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              >
                <div className="confirm-dialog__header">
                  <span
                    className={`confirm-dialog__icon${isDanger ? ' is-danger' : ''}`}
                    aria-hidden="true"
                  >
                    {isDanger ? <AlertTriangle size={20} /> : <HelpCircle size={20} />}
                  </span>
                  <div className="confirm-dialog__copy">
                    <h2 className="confirm-dialog__title" id="confirm-dialog-title">
                      {request.title}
                    </h2>
                    {request.message && (
                      <p className="confirm-dialog__message" id="confirm-dialog-message">
                        {request.message}
                      </p>
                    )}
                  </div>
                </div>
                <div className="confirm-dialog__actions">
                  <Button variant="secondary" onClick={() => settle(false)} autoFocus>
                    {request.cancelLabel}
                  </Button>
                  <Button
                    variant={isDanger ? 'danger' : 'primary'}
                    onClick={() => settle(true)}
                  >
                    {request.confirmLabel}
                  </Button>
                </div>
              </Motion.div>
            </Motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </ConfirmContext.Provider>
  );
};
