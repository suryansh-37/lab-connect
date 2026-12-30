import React, { useContext } from 'react';
import {
  Bot,
  Calendar,
  ClipboardList,
  Folder,
  GraduationCap,
  HelpCircle,
  Home,
  MessageSquare,
  UserCheck,
  Video,
} from 'lucide-react';
import { AppContext } from '../../context/AppContext';
import PortalSidebar from '../dashboard/PortalSidebar';

const NAV_GROUPS = [
  {
    label: 'Learning',
    items: [
      { id: 'overview', label: 'Dashboard', icon: Home },
      { id: 'calendar', label: 'Calendar', icon: Calendar },
      { id: 'assignments', label: 'Assignments', icon: ClipboardList },
      { id: 'gradebook', label: 'Gradebook', icon: GraduationCap },
      { id: 'library', label: 'Resource Library', icon: Folder },
      { id: 'meetings', label: 'Live Classes', icon: Video },
      { id: 'attendance', label: 'Attendance', icon: UserCheck },
    ],
  },
  {
    label: 'Support',
    items: [
      { id: 'communications', label: 'Communications', icon: MessageSquare },
      { id: 'ai-assistant', label: 'AI Assistant', icon: Bot },
      { id: 'support', label: 'Help Center', icon: HelpCircle },
    ],
  },
];

const Sidebar = ({ activeSection, setActiveSection, onLogout, profileData, isOpen, isHidden, onClose }) => {
  const { currentUser } = useContext(AppContext);
  const fullName = currentUser?.fullName || profileData?.fullName || 'Student';

  return (
    <PortalSidebar
      portalLabel="Student"
      fullName={fullName}
      groups={NAV_GROUPS}
      activeSection={activeSection}
      onNavigate={setActiveSection}
      onLogout={onLogout}
      isOpen={isOpen}
      isHidden={isHidden}
      onClose={onClose}
    />
  );
};

export default Sidebar;
