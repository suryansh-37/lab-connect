import React from 'react';
import { motion as Motion, useReducedMotion } from 'framer-motion';
import { LogOut, X } from 'lucide-react';
import Avatar from '../ui/Avatar';
import IconButton from '../ui/IconButton';
import { tapScale } from '../../lib/motion';

const PortalSidebar = ({
  portalLabel,
  fullName,
  groups,
  activeSection,
  onNavigate,
  onLogout,
  isOpen = false,
  onClose,
}) => {
  const reduceMotion = useReducedMotion();

  return (
    <aside className={`portal-sidebar${isOpen ? ' is-open' : ''}`} aria-label={`${portalLabel} navigation`}>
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
        <div className="portal-user">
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
          whileTap={reduceMotion ? undefined : tapScale}
        >
          <LogOut size={16} />
          Log out
        </Motion.button>
      </div>
    </aside>
  );
};

export default PortalSidebar;
