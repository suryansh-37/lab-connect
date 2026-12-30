import React from 'react';
import PortalTopNav from '../dashboard/PortalTopNav';

const SECTION_TITLES = {
  overview: 'Dashboard',
  'my-classes': 'My Classes',
  calendar: 'Calendar',
  assignments: 'Assignments',
  grading: 'Grading',
  meetings: 'Class Meetings',
  'temp-lab': 'Temp Lab (OTP)',
  'active-chat': 'Temp Lab Chat',
  resources: 'Resource Bank',
  attendance: 'Attendance',
  engagement: 'Engagement',
  performance: 'Performance',
  analytics: 'Analytics',
  reports: 'Reports',
  'ai-assistant': 'AI Assistant',
  communications: 'Communications',
};

const TopNav = ({ activeSection, setActiveSection, onLogout, profileData, onToggleSidebar }) => (
  <PortalTopNav
    portalLabel="Instructor Portal"
    sectionTitle={SECTION_TITLES[activeSection] || 'Dashboard'}
    onToggleSidebar={onToggleSidebar}
    profileData={profileData}
    onNavigate={setActiveSection}
    onLogout={onLogout}
  />
);

export default TopNav;
