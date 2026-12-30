import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion as Motion, useReducedMotion } from 'framer-motion';
import { LogOut, X } from 'lucide-react';
import Avatar from '../ui/Avatar';
import IconButton from '../ui/IconButton';
import { tapScale } from '../../lib/motion';

const SIDEBAR_WIDTH_STORAGE_KEY = 'labconnect:portal-sidebar-width';
const DEFAULT_SIDEBAR_WIDTH = 264;
const MINI_SIDEBAR_WIDTH = 72;
const MIN_EXPANDED_SIDEBAR_WIDTH = 180;
const MAX_SIDEBAR_WIDTH = 360;
const COLLAPSE_SNAP_THRESHOLD = 150;

const snapSidebarWidth = (value) => {
  const width = Math.round(value);
  if (width <= COLLAPSE_SNAP_THRESHOLD) return MINI_SIDEBAR_WIDTH;
  return Math.min(Math.max(width, MIN_EXPANDED_SIDEBAR_WIDTH), MAX_SIDEBAR_WIDTH);
};

const readStoredSidebarWidth = () => {
  try {
    const stored = Number(window.localStorage.getItem(SIDEBAR_WIDTH_STORAGE_KEY));
    if (!Number.isFinite(stored) || stored <= 0) return DEFAULT_SIDEBAR_WIDTH;
    return snapSidebarWidth(stored);
  } catch (err) {
    console.error('Unable to read saved sidebar width', err);
    return DEFAULT_SIDEBAR_WIDTH;
  }
};

const saveSidebarWidth = (value) => {
  try {
    window.localStorage.setItem(SIDEBAR_WIDTH_STORAGE_KEY, String(value));
  } catch (err) {
    console.error('Unable to save sidebar width', err);
  }
};

const PortalSidebar = ({
  portalLabel,
  fullName,
  groups,
  activeSection,
  onNavigate,
  onLogout,
  isOpen = false,
  isHidden = false,
  onClose,
}) => {
  const reduceMotion = useReducedMotion();
  const [sidebarWidth, setSidebarWidth] = useState(readStoredSidebarWidth);
  const [isResizing, setIsResizing] = useState(false);
  const resizerRef = useRef(null);
  const isMini = sidebarWidth <= MINI_SIDEBAR_WIDTH;

  const applySidebarWidth = useCallback((value, persist = true) => {
    const next = snapSidebarWidth(value);
    setSidebarWidth(next);
    if (persist) saveSidebarWidth(next);
    return next;
  }, []);

  const handleResizeStart = (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    const target = event.currentTarget;
    const startX = event.clientX;
    const startWidth = sidebarWidth;
    let latest = startWidth;
    try {
      target.setPointerCapture(event.pointerId);
    } catch (err) {
      console.error('Unable to capture pointer for sidebar resize', err);
    }
    setIsResizing(true);

    const handleMove = (moveEvent) => {
      const raw = startWidth + (moveEvent.clientX - startX);
      latest = snapSidebarWidth(Math.min(Math.max(raw, MINI_SIDEBAR_WIDTH), MAX_SIDEBAR_WIDTH));
      setSidebarWidth(latest);
    };
    const finish = () => {
      target.removeEventListener('pointermove', handleMove);
      target.removeEventListener('pointerup', finish);
      target.removeEventListener('pointercancel', finish);
      setIsResizing(false);
      saveSidebarWidth(latest);
    };
    target.addEventListener('pointermove', handleMove);
    target.addEventListener('pointerup', finish);
    target.addEventListener('pointercancel', finish);
  };

  const handleResizeReset = () => {
    applySidebarWidth(DEFAULT_SIDEBAR_WIDTH);
  };

  const handleResizeKeyDown = (event) => {
    const step = event.shiftKey ? 48 : 16;
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      if (isMini) return;
      applySidebarWidth(sidebarWidth - step);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      if (isMini) {
        applySidebarWidth(MIN_EXPANDED_SIDEBAR_WIDTH);
      } else {
        applySidebarWidth(sidebarWidth + step);
      }
    } else if (event.key === 'Home') {
      event.preventDefault();
      applySidebarWidth(MINI_SIDEBAR_WIDTH);
    } else if (event.key === 'End') {
      event.preventDefault();
      applySidebarWidth(MAX_SIDEBAR_WIDTH);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      applySidebarWidth(isMini ? DEFAULT_SIDEBAR_WIDTH : MINI_SIDEBAR_WIDTH);
    }
  };

  useEffect(() => {
    if (!isResizing) return undefined;
    document.body.classList.add('portal-sidebar-resizing');
    return () => document.body.classList.remove('portal-sidebar-resizing');
  }, [isResizing]);

  return (
    <>
      <aside
        className={`portal-sidebar${isOpen ? ' is-open' : ''}${isHidden ? ' is-hidden' : ''}${isMini ? ' is-mini' : ''}${isResizing ? ' is-resizing' : ''}`}
        aria-label={`${portalLabel} navigation`}
        style={{ '--portal-sidebar-width': `${sidebarWidth}px` }}
      >
      <div className="portal-sidebar__mobile-head">
        <span className="portal-sidebar__mobile-title">{portalLabel} Portal</span>
        {onClose && (
          <IconButton label="Close navigation" size="sm" onClick={onClose}>
            <X size={16} />
          </IconButton>
        )}
      </div>

      <nav className="portal-nav">
        {groups.map((group) => (
          <div className="portal-nav__group" key={group.label}>
            <p className="portal-nav__label">{group.label}</p>
            <div className="portal-nav__items">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`portal-nav__item${isActive ? ' is-active' : ''}`}
                    aria-current={isActive ? 'page' : undefined}
                    title={isMini ? item.label : undefined}
                    onClick={() => {
                      onNavigate(item.id);
                      if (onClose) onClose();
                    }}
                  >
                    <Icon size={17} strokeWidth={isActive ? 2.2 : 1.8} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="portal-sidebar__footer">
        <div className="portal-user" title={isMini ? fullName : undefined}>
          <Avatar name={fullName} size="md" tone="solid" />
          <div className="portal-user__meta">
            <span className="portal-user__name truncate">{fullName}</span>
            <span className="portal-user__role">{portalLabel}</span>
          </div>
        </div>
        <Motion.button
          type="button"
          className="portal-logout"
          onClick={onLogout}
          title={isMini ? 'Log out' : undefined}
          whileTap={reduceMotion ? undefined : tapScale}
        >
          <LogOut size={16} />
          <span>Log out</span>
        </Motion.button>
      </div>

      </aside>

      <div
        ref={resizerRef}
        className={`portal-sidebar__resizer${isResizing ? ' is-dragging' : ''}`}
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize navigation sidebar"
        aria-valuemin={MINI_SIDEBAR_WIDTH}
        aria-valuemax={MAX_SIDEBAR_WIDTH}
        aria-valuenow={sidebarWidth}
        tabIndex={0}
        title="Drag to resize - double-click to reset"
        onPointerDown={handleResizeStart}
        onDoubleClick={handleResizeReset}
        onKeyDown={handleResizeKeyDown}
      >
        <span className="portal-sidebar__resizer-grip" aria-hidden="true" />
      </div>
    </>
  );
};

export default PortalSidebar;
