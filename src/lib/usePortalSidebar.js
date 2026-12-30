import { useCallback, useState } from 'react';

const SIDEBAR_HIDDEN_STORAGE_KEY = 'labconnect:portal-sidebar-hidden';
const DESKTOP_QUERY = '(min-width: 1025px)';

const readSidebarHidden = () => {
  try {
    return window.localStorage.getItem(SIDEBAR_HIDDEN_STORAGE_KEY) === 'true';
  } catch (err) {
    console.error('Unable to read saved sidebar visibility', err);
    return false;
  }
};

const usePortalSidebar = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [isHidden, setIsHidden] = useState(readSidebarHidden);

  const toggleSidebar = useCallback(() => {
    if (window.matchMedia(DESKTOP_QUERY).matches) {
      setIsHidden((prev) => {
        const next = !prev;
        try {
          window.localStorage.setItem(SIDEBAR_HIDDEN_STORAGE_KEY, String(next));
        } catch (err) {
          console.error('Unable to save sidebar visibility', err);
        }
        return next;
      });
      return;
    }
    setIsOpen((open) => !open);
  }, []);

  const closeSidebar = useCallback(() => setIsOpen(false), []);

  return {
    isOpen,
    isHidden,
    toggleSidebar,
    closeSidebar,
  };
};

export default usePortalSidebar;
