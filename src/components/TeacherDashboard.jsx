import React, { useState, useEffect, useContext } from 'react';
import { motion as Motion } from 'framer-motion';
import { useLocation, useNavigate } from 'react-router-dom';
import { API_BASE_URL } from '../config/api';
import { EASE } from '../lib/motion';
import Sidebar from './teacher/Sidebar';
import TopNav from './teacher/TopNav';
import Overview from './teacher/Overview';
import { AppContext } from '../context/AppContext';
import MyClasses from './teacher/MyClasses';
import CalendarView from './teacher/CalendarView';
import AssignmentsView from './teacher/AssignmentsView';
import Grading from './teacher/Grading';
import MeetingsView from './teacher/MeetingsView';
import Attendance from './teacher/Attendance';
import { Engagement, Performance } from './teacher/StudentInsights';
import { Analytics, Reports } from './teacher/AnalyticsReports';
import AIAssistant from './teacher/AIAssistant';
import Communications from './teacher/Communications';
import ResourceRoom from './teacher/ResourceRoom';
import TempLabSession from './teacher/TempLabSession';
import GroupChat from './GroupChat';
import { PortalError, PortalLoading } from './dashboard/PortalStates';
import usePortalSidebar from '../lib/usePortalSidebar';

const TeacherDashboard = ({ onOpenRoom, onLogout, onForceLogout }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { currentUser } = useContext(AppContext);
  const {
    isOpen: isSidebarOpen,
    isHidden: isSidebarHidden,
    toggleSidebar,
    closeSidebar,
  } = usePortalSidebar();
  const [activeSection, setActiveSection] = useState(() => {
    if (window.location.pathname.startsWith('/teacher-dashboard/')) {
      const section = window.location.pathname.split('/teacher-dashboard/')[1];
      if (section) return section;
    }
    return 'overview';
  }); 
  const [activeChatSubject, setActiveChatSubject] = useState(null);
  const [profileData, setProfileData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (location.pathname.startsWith('/teacher-dashboard/')) {
      const section = location.pathname.split('/teacher-dashboard/')[1];
      if (section && section !== activeSection) {
        setActiveSection(section);
      }
    } else if (location.pathname === '/teacher-dashboard' || location.pathname === '/teacher-dashboard/') {
      if (activeSection !== 'overview') {
        setActiveSection('overview');
      }
    }
  }, [location.pathname]);

  useEffect(() => {
    const currentPath = `/teacher-dashboard/${activeSection}`;
    if (location.pathname !== currentPath) {
      navigate(currentPath);
    }
  }, [activeSection, navigate, location.pathname]);

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        setIsLoading(true);
        const token = localStorage.getItem('token');
        if (!token) {
          onForceLogout('Teacher');
          return;
        }

        const res = await fetch(`${API_BASE_URL}/api/users/profile`, {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });

        if (!res.ok) {
          if (res.status === 401 || res.status === 403) {
            onForceLogout('Teacher');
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

  const handleOpenInternalChat = (title) => {
      setActiveChatSubject(title);
      setActiveSection('active-chat');
  };

  const renderSection = () => {
    switch(activeSection) {
      case 'overview': return <Overview setActiveSection={setActiveSection} onOpenRoom={onOpenRoom} profileData={profileData} />;
      case 'my-classes': return <MyClasses />;
      case 'calendar': return <CalendarView setActiveSection={setActiveSection} />;
      case 'assignments': return <AssignmentsView profileData={profileData} />;
      case 'grading': return <Grading setActiveSection={setActiveSection} />;
      case 'meetings': return <MeetingsView onOpenRoom={onOpenRoom} />;
      case 'temp-lab': return <TempLabSession onOpenInternalChat={handleOpenInternalChat} onOpenRoom={onOpenRoom} />;
      case 'active-chat': return <GroupChat subject={activeChatSubject} userName={currentUser?.fullName || profileData?.fullName || "Teacher"} userRole="Teacher" onBack={() => setActiveSection('temp-lab')} isEmbedded={true} />;
      case 'resources': return <ResourceRoom />;
      case 'attendance': return <Attendance />;
      case 'engagement': return <Engagement />;
      case 'performance': return <Performance />;
      case 'analytics': return <Analytics />;
      case 'reports': return <Reports />;
      case 'ai-assistant': return <AIAssistant />;
      case 'communications': return <Communications profileData={profileData} />;
      default: return <Overview setActiveSection={setActiveSection} onOpenRoom={onOpenRoom} profileData={profileData} />;
    }
  };

  const isImmersive = activeSection === 'communications' || activeSection === 'active-chat' || activeSection === 'ai-assistant';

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

export default TeacherDashboard;