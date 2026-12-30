import React, { useContext } from 'react';
import {
  BookOpen,
  BrainCircuit,
  Calendar,
  CheckCircle,
  ClipboardCheck,
  ClipboardList,
  Download,
  FolderUp,
  Home,
  MessageSquare,
  MessagesSquare,
  PieChart,
  Smile,
  Target,
  Video,
} from 'lucide-react';
import { AppContext } from '../../context/AppContext';
import PortalSidebar from '../dashboard/PortalSidebar';

const NAV_GROUPS = [
  {
    label: 'Workspace',
    items: [
      { id: 'overview', label: 'Dashboard', icon: Home },
      { id: 'my-classes', label: 'My Classes', icon: BookOpen },
      { id: 'calendar', label: 'Calendar', icon: Calendar },
      { id: 'assignments', label: 'Assignments', icon: ClipboardList },
      { id: 'grading', label: 'Grading', icon: ClipboardCheck },
      { id: 'attendance', label: 'Attendance', icon: CheckCircle },
    ],
  },
  {
    label: 'Classroom',
    items: [
      { id: 'meetings', label: 'Class Meetings', icon: Video },
      { id: 'temp-lab', label: 'Temp Lab (OTP)', icon: MessageSquare },
      { id: 'resources', label: 'Resource Bank', icon: FolderUp },
      { id: 'communications', label: 'Communications', icon: MessagesSquare },
    ],
  },
  {
    label: 'Insights',
    items: [
      { id: 'engagement', label: 'Engagement', icon: Smile },
      { id: 'performance', label: 'Performance', icon: Target },
      { id: 'analytics', label: 'Analytics', icon: PieChart },
      { id: 'reports', label: 'Reports', icon: Download },
      { id: 'ai-assistant', label: 'AI Assistant', icon: BrainCircuit },
    ],
  },
];

const Sidebar = ({ activeSection, setActiveSection, onLogout, profileData, isOpen, isHidden, onClose }) => {
  const { currentUser } = useContext(AppContext);
  const fullName = currentUser?.fullName || profileData?.fullName || 'Instructor';

  return (
    <PortalSidebar
      portalLabel="Instructor"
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
