import React from 'react';
import PortalTopNav from '../dashboard/PortalTopNav';

const SECTION_TITLES = {
  overview: 'Dashboard',
  calendar: 'Calendar',
  assignments: 'Assignments',
  gradebook: 'Gradebook',
  library: 'Resource Library',
  attendance: 'Attendance',
  meetings: 'Live Classes',
  communications: 'Communications',
  'ai-assistant': 'AI Assistant',
  support: 'Help Center',
};

const TopNav = ({ activeSection, setActiveSection, onLogout, profileData, onToggleSidebar }) => (
  <PortalTopNav
    portalLabel="Student Portal"
    sectionTitle={SECTION_TITLES[activeSection] || 'Dashboard'}
    onToggleSidebar={onToggleSidebar}
    profileData={profileData}
    onNavigate={setActiveSection}
    onLogout={onLogout}
  />
);

export default TopNav;
