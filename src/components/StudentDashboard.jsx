import React, { useState, useEffect } from 'react';
import { motion as Motion } from 'framer-motion';
import { API_BASE_URL } from '../config/api';
import { EASE } from '../lib/motion';
import Sidebar from './student/Sidebar';
import TopNav from './student/TopNav';
import Overview from './student/Overview';
import ResourceLibrary from './student/ResourceLibrary';
import AssignmentsView from './student/AssignmentsView';
import Gradebook from './student/Gradebook';
import Communications from './student/Communications';
import CalendarView from './student/CalendarView';
import MeetingsView from './student/MeetingsView';
import AttendanceInsights from './student/AttendanceInsights';
import HelpCenter from './student/HelpCenter';
import AIAssistant from './student/AIAssistant';
import { PortalError, PortalLoading } from './dashboard/PortalStates';
import usePortalSidebar from '../lib/usePortalSidebar';

const StudentDashboard = ({ onOpenRoom, onLogout, onForceLogout }) => {
  const [activeSection, setActiveSection] = useState('overview'); 
  const [profileData, setProfileData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const {
    isOpen: isSidebarOpen,
    isHidden: isSidebarHidden,
    toggleSidebar,
    closeSidebar,
  } = usePortalSidebar();

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        setIsLoading(true);
        const token = localStorage.getItem('token');
        if (!token) {
          onForceLogout('Student');
          return;
        }

        const res = await fetch(`${API_BASE_URL}/api/users/profile`, {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });

        if (!res.ok) {
          if (res.status === 401 || res.status === 403) {
            onForceLogout('Student');
            return;
          }
          throw new Error("Failed to retrieve profile data.");
        }

        const data = await res.json();
        setProfileData(data);
      } catch (err) {
        setError(err.message);
      } finally {
        setIsLoading(false);
      }
    };

    fetchProfile();
  }, [onForceLogout]);

  if (isLoading) return <PortalLoading label="Loading your portal..." />;

  if (error) {
    return (
      <PortalError
        title="We couldn't load your portal"
        message={error}
        actionLabel="Return to login"
        onAction={onLogout}
      />
    );
  }

  const renderSection = () => {
    switch(activeSection) {
      case 'overview': return <Overview setActiveSection={setActiveSection} onOpenRoom={onOpenRoom} profileData={profileData} />;
      case 'library': return <ResourceLibrary />;
      case 'assignments': return <AssignmentsView profileData={profileData} />;
      case 'gradebook': return <Gradebook />;
      case 'communications': return <Communications profileData={profileData} />;
      case 'calendar': return <CalendarView setActiveSection={setActiveSection} />;
      case 'meetings': return <MeetingsView onOpenRoom={onOpenRoom} />;
      case 'attendance': return <AttendanceInsights />;
      case 'support': return <HelpCenter setActiveSection={setActiveSection} />;
      case 'ai-assistant': return <AIAssistant />;
      default: return <Overview setActiveSection={setActiveSection} onOpenRoom={onOpenRoom} profileData={profileData} />;
    }
  };

  const isImmersive = activeSection === 'communications' || activeSection === 'ai-assistant';

  return (
    <div className="portal-layout">
      <div
        className={`portal-backdrop${isSidebarOpen ? ' is-visible' : ''}`}
        onClick={closeSidebar}
        aria-hidden="true"
      />
      <Sidebar
        activeSection={activeSection}
        setActiveSection={setActiveSection}
        onLogout={onLogout}
        profileData={profileData}
        isOpen={isSidebarOpen}
        isHidden={isSidebarHidden}
        onClose={closeSidebar}
      />

      <main className={`portal-main${isImmersive ? ' portal-main--flush' : ''}`}>
        <TopNav
          activeSection={activeSection}
          setActiveSection={setActiveSection}
          onLogout={onLogout}
          profileData={profileData}
          onToggleSidebar={toggleSidebar}
        />
        <div className={`portal-content${isImmersive ? ' portal-content--flush' : ''}`}>
          <Motion.div
            key={activeSection}
            className={`portal-section${isImmersive ? ' portal-section--flush' : ''}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, ease: EASE }}
          >
            {renderSection()}
          </Motion.div>
        </div>
      </main>
    </div>
  );
};

export default StudentDashboard;
