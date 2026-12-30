import React, { useContext, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion as Motion } from 'framer-motion';
import {
  Bell,
  CheckCircle,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  FileText,
  FolderOpen,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  School,
  Search,
  Video,
} from 'lucide-react';
import { apiFetch } from '../../config/api';
import { AppContext } from '../../context/AppContext';
import Avatar from '../ui/Avatar';
import { menuVariants } from '../../lib/motion';
import { isSessionLive } from '../../lib/sessions';

const LIVE_MEETINGS_POLL_MS = 12000;

const NOTIFICATION_META = {
  meet: { icon: Video, tone: 'meet', target: 'meetings' },
  submit: { icon: CheckCircle, tone: 'submit', target: 'grading' },
  message: { icon: FileText, tone: 'message', target: 'communications' },
};

const SEARCH_ICON_MAP = {
  classes: School,
  assignments: ClipboardList,
  resources: FolderOpen,
  announcements: Megaphone,
  messages: MessageSquare,
};

const PortalTopNav = ({
  portalLabel,
  sectionTitle,
  onToggleSidebar,
  profileData,
  onNavigate,
  onLogout,
}) => {
  const { currentUser } = useContext(AppContext);
  const fullName = currentUser?.fullName || profileData?.fullName || portalLabel;
  const email = currentUser?.email || profileData?.email || '';
  const isTeacher = String(portalLabel || '').toLowerCase().includes('teacher');
  const [openMenu, setOpenMenu] = useState(null);
  const [notificationsCleared, setNotificationsCleared] = useState(false);
  const [liveMeetings, setLiveMeetings] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState(null);
  const [isSearching, setIsSearching] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchError, setSearchError] = useState('');
  const navRef = useRef(null);
  const searchRef = useRef(null);
  const liveIdsRef = useRef(new Set());
  const liveInitializedRef = useRef(false);

  const liveNotifications = liveMeetings.map((meeting) => ({
    id: `live-${meeting._id || meeting.title}`,
    type: 'meet',
    title: `Live now: ${meeting.title}`,
    desc: `${meeting.classGroup || 'General'} · Join from Live Classes`,
    time: 'Started by instructor',
    target: 'meetings',
  }));
  const notifications = notificationsCleared
    ? []
    : [...liveNotifications, ...(profileData?.notifications || [])];
  const trimmedSearch = searchQuery.trim();

  useEffect(() => {
    if (isTeacher) return undefined;
    let cancelled = false;

    const loadLiveMeetings = async () => {
      try {
        const res = await apiFetch('/api/sessions');
        if (!res.ok) return;
        const data = await res.json();
        if (cancelled) return;
        const live = (Array.isArray(data) ? data : []).filter((session) => isSessionLive(session));
        const nextIds = new Set(live.map((session) => String(session._id || session.title)));
        const hasNew = !liveInitializedRef.current
          || [...nextIds].some((id) => !liveIdsRef.current.has(id));
        liveIdsRef.current = nextIds;
        liveInitializedRef.current = true;
        if (hasNew) setNotificationsCleared(false);
        setLiveMeetings(live);
      } catch (err) {
        console.error('Failed to check live meetings:', err);
      }
    };

    loadLiveMeetings();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadLiveMeetings();
      }
    }, LIVE_MEETINGS_POLL_MS);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [isTeacher]);

  useEffect(() => {
    if (!openMenu && !searchOpen) return undefined;

    const handlePointerDown = (event) => {
      if (navRef.current && !navRef.current.contains(event.target)) {
        setOpenMenu(null);
      }
      if (searchRef.current && !searchRef.current.contains(event.target)) {
        setSearchOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setOpenMenu(null);
        setSearchOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openMenu, searchOpen]);

  useEffect(() => {
    if (trimmedSearch.length < 2) {
      setSearchResults(null);
      setSearchError('');
      setIsSearching(false);
      return undefined;
    }

    let cancelled = false;
    setIsSearching(true);
    setSearchError('');
    const timeout = setTimeout(async () => {
      try {
        const res = await apiFetch(`/api/search?q=${encodeURIComponent(trimmedSearch)}`);
        if (!res.ok) throw new Error('Search is unavailable right now.');
        const data = await res.json();
        if (!cancelled) setSearchResults(data);
      } catch (err) {
        console.error('Search failed:', err);
        if (!cancelled) {
          setSearchResults(null);
          setSearchError(err.message || 'Search is unavailable right now.');
        }
      } finally {
        if (!cancelled) setIsSearching(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [trimmedSearch]);

  const searchGroups = searchResults
    ? [
        {
          type: 'classes',
          label: 'Classes',
          target: isTeacher ? 'my-classes' : 'overview',
          items: searchResults.classes || [],
          title: (item) => item.courseName,
          meta: (item) => (isTeacher ? `Join code ${item.joinCode}` : 'Class'),
        },
        {
          type: 'assignments',
          label: 'Assignments',
          target: 'assignments',
          items: searchResults.assignments || [],
          title: (item) => item.title,
          meta: (item) => item.className || 'Assignment',
        },
        {
          type: 'resources',
          label: 'Resources',
          target: isTeacher ? 'resources' : 'library',
          items: searchResults.resources || [],
          title: (item) => item.title,
          meta: (item) => item.classGroup || 'Resource',
        },
        {
          type: 'announcements',
          label: 'Announcements',
          target: isTeacher ? 'communications' : 'overview',
          items: searchResults.announcements || [],
          title: (item) => item.text,
          meta: (item) => item.className || 'Announcement',
        },
        {
          type: 'messages',
          label: 'Messages',
          target: 'communications',
          items: searchResults.messages || [],
          title: (item) => item.text,
          meta: (item) => `${item.sender || 'Someone'} · ${item.roomId || 'Chat'}`,
        },
      ].filter((group) => group.items.length > 0)
    : [];

  const hasSearchResults = searchGroups.length > 0;

  const handleSearchResult = (target) => {
    setSearchOpen(false);
    setSearchQuery('');
    setSearchResults(null);
    if (onNavigate) onNavigate(target);
  };

  const toggleMenu = (menu) => {
    setOpenMenu((current) => (current === menu ? null : menu));
  };

  const handleNotification = (notification) => {
    const meta = NOTIFICATION_META[notification.type] || NOTIFICATION_META.message;
    setOpenMenu(null);
    if (onNavigate) onNavigate(notification.target || meta.target);
  };

  return (
    <header className="portal-topnav">
      <div className="portal-topnav__left">
        {onToggleSidebar && (
          <button
            type="button"
            className="portal-menu-btn"
            onClick={onToggleSidebar}
            aria-label="Toggle navigation"
            title="Toggle navigation"
          >
            <Menu size={18} />
          </button>
        )}
        <div className="portal-topnav__crumb">
          <span className="portal-topnav__portal">{portalLabel}</span>
          <ChevronRight size={14} aria-hidden="true" />
          <span className="portal-topnav__title">{sectionTitle}</span>
        </div>

        <div className="portal-search" ref={searchRef}>
          <span className="portal-search__icon" aria-hidden="true">
            <Search size={15} />
          </span>
          <input
            type="search"
            className="portal-search__input"
            value={searchQuery}
            onChange={(event) => {
              setSearchQuery(event.target.value);
              setSearchOpen(true);
            }}
            onFocus={() => setSearchOpen(true)}
            placeholder="Search classes, assignments, resources..."
            aria-label="Search LabConnect"
            aria-expanded={searchOpen && trimmedSearch.length >= 2}
            aria-haspopup="listbox"
          />

          <AnimatePresence>
            {searchOpen && trimmedSearch.length >= 2 && (
              <Motion.div
                className="ui-menu portal-search__menu"
                role="listbox"
                aria-label="Search results"
                variants={menuVariants}
                initial="hidden"
                animate="show"
                exit="exit"
              >
                {isSearching ? (
                  <p className="portal-search__state">Searching...</p>
                ) : searchError ? (
                  <p className="portal-search__state portal-search__state--error">{searchError}</p>
                ) : !hasSearchResults ? (
                  <p className="portal-search__state">No matches for &ldquo;{trimmedSearch}&rdquo;.</p>
                ) : (
                  <div className="portal-search__groups">
                    {searchGroups.map((group) => {
                      const Icon = SEARCH_ICON_MAP[group.type] || FileText;
                      return (
                        <div className="portal-search__group" key={group.type}>
                          <span className="portal-search__group-label">{group.label}</span>
                          {group.items.map((item) => (
                            <button
                              type="button"
                              key={item._id || `${group.type}-${group.title(item)}`}
                              className="portal-search__result"
                              role="option"
                              aria-selected="false"
                              onClick={() => handleSearchResult(group.target)}
                            >
                              <span className="portal-search__result-icon">
                                <Icon size={15} />
                              </span>
                              <span className="portal-search__result-body">
                                <span className="portal-search__result-title">{group.title(item)}</span>
                                <span className="portal-search__result-meta">{group.meta(item)}</span>
                              </span>
                            </button>
                          ))}
                        </div>
                      );
                    })}
                  </div>
                )}
              </Motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <div className="portal-topnav__actions" ref={navRef}>
        <div className="portal-menu-wrap">
          <button
            type="button"
            className="portal-icon-btn"
            aria-label={`Notifications${notifications.length ? ` (${notifications.length} unread)` : ''}`}
            aria-haspopup="menu"
            aria-expanded={openMenu === 'notifications'}
            onClick={() => toggleMenu('notifications')}
          >
            <Bell size={18} />
            {notifications.length > 0 && (
              <span className="portal-notify-count">{notifications.length}</span>
            )}
          </button>

          <AnimatePresence>
            {openMenu === 'notifications' && (
              <Motion.div
                className="ui-menu portal-menu portal-menu--notifications"
                role="menu"
                variants={menuVariants}
                initial="hidden"
                animate="show"
                exit="exit"
              >
                <div className="portal-menu__head">
                  <span className="portal-menu__head-title">Notifications</span>
                  {notifications.length > 0 && (
                    <button
                      type="button"
                      className="portal-menu__action"
                      onClick={() => setNotificationsCleared(true)}
                    >
                      Mark all read
                    </button>
                  )}
                </div>

                {notifications.length === 0 ? (
                  <p className="portal-notif-empty">You&rsquo;re all caught up.</p>
                ) : (
                  <div className="portal-notif-list">
                    {notifications.map((notification, index) => {
                      const meta = NOTIFICATION_META[notification.type] || NOTIFICATION_META.message;
                      const Icon = meta.icon;
                      return (
                        <button
                          type="button"
                          key={notification.id ?? `${notification.title}-${index}`}
                          className="portal-notif"
                          role="menuitem"
                          onClick={() => handleNotification(notification)}
                        >
                          <span className={`portal-notif__icon portal-notif__icon--${meta.tone}`}>
                            <Icon size={15} />
                          </span>
                          <span className="portal-notif__body">
                            <span className="portal-notif__title">{notification.title}</span>
                            {notification.desc && (
                              <span className="portal-notif__desc">{notification.desc}</span>
                            )}
                            {notification.time && (
                              <span className="portal-notif__time">{notification.time}</span>
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </Motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="portal-menu-wrap">
          <button
            type="button"
            className="portal-account"
            aria-label="Open account menu"
            aria-haspopup="menu"
            aria-expanded={openMenu === 'account'}
            onClick={() => toggleMenu('account')}
          >
            <Avatar name={fullName} size="sm" tone="solid" />
            <ChevronDown size={14} aria-hidden="true" />
          </button>

          <AnimatePresence>
            {openMenu === 'account' && (
              <Motion.div
                className="ui-menu portal-menu portal-menu--account"
                role="menu"
                variants={menuVariants}
                initial="hidden"
                animate="show"
                exit="exit"
              >
                <div className="portal-account-card">
                  <Avatar name={fullName} size="md" tone="solid" />
                  <div className="portal-user__meta">
                    <span className="portal-user__name truncate">{fullName}</span>
                    {email && <span className="portal-user__role truncate">{email}</span>}
                  </div>
                </div>
                <button
                  type="button"
                  className="ui-menu__item"
                  role="menuitem"
                  onClick={() => {
                    setOpenMenu(null);
                    if (onNavigate) onNavigate('overview');
                  }}
                >
                  <LayoutDashboard size={15} />
                  Overview
                </button>
                <div className="ui-menu__divider" />
                <button
                  type="button"
                  className="ui-menu__item ui-menu__item--danger"
                  role="menuitem"
                  onClick={() => {
                    setOpenMenu(null);
                    if (onLogout) onLogout();
                  }}
                >
                  <LogOut size={15} />
                  Log out
                </button>
              </Motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  );
};

export default PortalTopNav;
