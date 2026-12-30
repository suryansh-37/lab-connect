import React, { useState, useEffect, useRef, useContext, useCallback } from 'react';
import { Moon, Sun } from 'lucide-react';
import { Routes, Route, useNavigate } from 'react-router-dom';
import { AppContext } from './context/AppContext';
import Logo from './components/ui/Logo';
import Button from './components/ui/Button';
import IconButton from './components/ui/IconButton';
import { useConfirm } from './context/ConfirmContext';

import Home from './components/Home';
import AuthPage from './components/AuthPage';
import StudentDashboard from './components/StudentDashboard';
import TeacherDashboard from './components/TeacherDashboard';
import VideoConference from './components/VideoConference';
import GroupChat from './components/GroupChat';
import ClassStream from './components/ClassStream';
import QuickJoin from './components/QuickJoin';

function App() {
  const { currentUser, setCurrentUser } = useContext(AppContext);
  const confirm = useConfirm();
  const navigate = useNavigate();
  const [currentView, setCurrentView] = useState(() => {
    if (window.location.pathname.startsWith('/teacher-dashboard')) {
      return 'teacher-dashboard';
    }
    if (window.location.pathname.startsWith('/student-dashboard')) {
      return 'student-dashboard';
    }
    return sessionStorage.getItem('currentView') || 'home';
  });
  const [userRole, setUserRole] = useState(() => sessionStorage.getItem('userRole') || null);
  const [activeSubject, setActiveSubject] = useState(() => sessionStorage.getItem('activeSubject') || null);
  const [userName, setUserName] = useState(() => sessionStorage.getItem('userName') || '');
  const [isDarkMode, setIsDarkMode] = useState(() => sessionStorage.getItem('isDarkMode') === 'true');

  useEffect(() => {
    if (currentUser) {
      setUserRole(currentUser.role);
      setUserName(currentUser.fullName);
    }
  }, [currentUser]);

  useEffect(() => {
    sessionStorage.setItem('currentView', currentView);
    if (userRole) sessionStorage.setItem('userRole', userRole); else sessionStorage.removeItem('userRole');
    if (activeSubject) sessionStorage.setItem('activeSubject', activeSubject); else sessionStorage.removeItem('activeSubject');
    if (userName) sessionStorage.setItem('userName', userName); else sessionStorage.removeItem('userName');
    sessionStorage.setItem('isDarkMode', isDarkMode);
  }, [currentView, userRole, activeSubject, userName, isDarkMode]);

  const stateRef = useRef({ currentView, userRole, activeSubject });
  useEffect(() => {
    stateRef.current = { currentView, userRole, activeSubject };
  }, [currentView, userRole, activeSubject]);

  useEffect(() => {
    if (isDarkMode) document.documentElement.setAttribute('data-theme', 'dark');
    else document.documentElement.removeAttribute('data-theme');
  }, [isDarkMode]);

  const toggleTheme = () => setIsDarkMode(!isDarkMode);
  useEffect(() => {
    const isDashboard = window.location.pathname.startsWith('/student-dashboard') || window.location.pathname.startsWith('/teacher-dashboard');
    const path = isDashboard ? window.location.pathname : `#${currentView}`;
    window.history.replaceState({ view: currentView, userRole, activeSubject }, '', path);
    
    const handlePopState = async (event) => {
      if (event.state) {
        const { userRole: prevRole, currentView: prevView, activeSubject: prevSubject } = stateRef.current;

        // Prevent accidental logout on browser back button
        if ((prevRole === 'Student' || prevRole === 'Teacher') && (!event.state || !event.state.userRole)) {
           const confirmLogout = await confirm({
             title: 'Leave LabConnect?',
             message: 'Going back will log you out of your portal. Do you want to continue?',
             confirmLabel: 'Log out and leave',
             cancelLabel: 'Stay',
             tone: 'danger',
           });
           if (!confirmLogout) {
              const isDashboardView = prevView === 'student-dashboard' || prevView === 'teacher-dashboard';
              const backPath = isDashboardView ? `/${prevView}` : `#${prevView}`;
              window.history.pushState({ view: prevView, userRole: prevRole, activeSubject: prevSubject }, '', backPath);
              return;
           }
        }

        // Prevent accidental exit for Quick Join guest sessions
        if (prevRole === 'Guest' && event.state.view === 'home') {
           const confirmLeave = await confirm({
             title: 'Leave this session?',
             message: 'You will leave the current guest session and return to the home page.',
             confirmLabel: 'Leave session',
             cancelLabel: 'Stay',
             tone: 'danger',
           });
           if (!confirmLeave) {
              window.history.pushState({ view: prevView, userRole: prevRole, activeSubject: prevSubject }, '', `#${prevView}`);
              return;
           }
        }

        if (event.state.userRole !== undefined) setUserRole(event.state.userRole);
        if (event.state.activeSubject !== undefined) setActiveSubject(event.state.activeSubject);
        setCurrentView(event.state.view || 'home');
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [confirm]); // Run only on mount

  const updateView = (view, newRole = userRole, newSubject = activeSubject) => {
    setCurrentView(view);
    const isDashboard = view === 'student-dashboard' || view === 'teacher-dashboard';
    const path = isDashboard ? `/${view}` : `#${view}`;
    window.history.pushState({ view, userRole: newRole, activeSubject: newSubject }, '', path);
  };

  const handleNavigate = (view) => updateView(view);
  
  const handleLoginSuccess = (userOrRole) => {
    let role = userOrRole;
    if (typeof userOrRole === 'object' && userOrRole !== null) {
      setCurrentUser(userOrRole);
      role = userOrRole.role;
      setUserRole(role);
      setUserName(userOrRole.fullName);
    } else {
      setUserRole(role);
    }
    const dashboardView = role === 'Student' ? 'student-dashboard' : 'teacher-dashboard';
    const dashboardPath = role === 'Student' ? '/student-dashboard' : '/teacher-dashboard';
    setCurrentView(dashboardView);
    navigate(dashboardPath);
  };

  const handleOpenRoom = useCallback((roomType, subject) => {
    setActiveSubject(subject);
    setCurrentView(roomType);
    const isDashboard = roomType === 'student-dashboard' || roomType === 'teacher-dashboard';
    const path = isDashboard ? `/${roomType}` : `#${roomType}`;
    window.history.pushState({ view: roomType, userRole, activeSubject: subject }, '', path);
  }, [userRole]);

  const handleBackToDashboard = useCallback(async () => {
    if (userRole === 'Guest') {
      const confirmLeave = await confirm({
        title: 'Leave this session?',
        message: 'You will leave the current guest session and return to the home page.',
        confirmLabel: 'Leave session',
        cancelLabel: 'Stay',
        tone: 'danger',
      });
      if (confirmLeave) {
        setUserRole(null);
        setUserName('');
        setCurrentView('home');
        setActiveSubject(null);
        navigate('/');
      }
    } else {
      const dashboardView = userRole === 'Student' ? 'student-dashboard' : 'teacher-dashboard';
      const dashboardPath = userRole === 'Student' ? '/student-dashboard' : '/teacher-dashboard';
      setCurrentView(dashboardView);
      setActiveSubject(null);
      navigate(dashboardPath);
    }
  }, [userRole, navigate, confirm]);

  const handleLogout = useCallback(async () => {
    const confirmLogout = await confirm({
      title: 'Log out?',
      message: 'You will be returned to the home page and need to sign in again to access your portal.',
      confirmLabel: 'Log out',
      cancelLabel: 'Stay signed in',
      tone: 'danger',
    });
    if (confirmLogout) {
      setUserRole(null);
      setUserName('');
      if (setCurrentUser) setCurrentUser(null);
      setCurrentView('home');
      setActiveSubject(null);
      navigate('/');
    }
  }, [navigate, setCurrentUser, confirm]);

  const handleQuickJoinSubmit = (name, session) => {
    const title = typeof session === 'string' ? session : session?.title;
    const link = typeof session === 'object' && session && !session.isTempChat ? session.link : '';
    const isMeeting = Boolean(link && /^https?:\/\//i.test(link));
    const subject = isMeeting ? link : title;
    setUserRole('Guest');
    setUserName(name);
    setActiveSubject(subject);
    updateView(isMeeting ? 'video' : 'chat', 'Guest', subject);
  };

  const handleForceLogout = useCallback(() => {
    localStorage.removeItem('token');
    localStorage.removeItem('role');
    setUserRole(null);
    setUserName('');
    if (setCurrentUser) setCurrentUser(null);
    setActiveSubject(null);
    setCurrentView('student-auth');
    navigate('/student-auth');
  }, [navigate, setCurrentUser]);

  return (
    <div className={`app-container ${currentView !== 'home' ? 'locked' : ''}`}>
      <header className="app-navbar">
        <Logo onClick={() => (userRole ? handleBackToDashboard() : handleNavigate('home'))} />
        <div className="app-navbar__actions">
          {!userRole && currentView === 'home' && (
            <Button variant="secondary" size="sm" onClick={() => handleNavigate('quick-join')}>
              Quick Join
            </Button>
          )}
          <IconButton
            label={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            onClick={toggleTheme}
          >
            {isDarkMode ? <Sun size={18} /> : <Moon size={18} />}
          </IconButton>
        </div>
      </header>

      <div className={`main-wrapper ${currentView !== 'home' ? 'locked' : ''}`}>
        <Routes>
          <Route path="/teacher-dashboard/class/:classId" element={<ClassStream onBack={handleBackToDashboard} onOpenRoom={handleOpenRoom} />} />
          <Route path="*" element={
            <>
              {currentView === 'home' && <Home onNavigate={handleNavigate} />}
              {currentView === 'quick-join' && <QuickJoin onJoin={handleQuickJoinSubmit} onBack={() => handleNavigate('home')} />}
              {currentView === 'student-auth' && <div className="centered-view"><AuthPage role="Student" onBack={() => handleNavigate('home')} onLoginSuccess={handleLoginSuccess} /></div>}
              {currentView === 'teacher-auth' && <div className="centered-view"><AuthPage role="Teacher" onBack={() => handleNavigate('home')} onLoginSuccess={handleLoginSuccess} /></div>}
              
              {currentView === 'student-dashboard' && <StudentDashboard onOpenRoom={handleOpenRoom} onLogout={handleLogout} onForceLogout={handleForceLogout} />}
              {currentView === 'teacher-dashboard' && <TeacherDashboard onOpenRoom={handleOpenRoom} onLogout={handleLogout} onForceLogout={handleForceLogout} />}
              
              {currentView === 'video' && <VideoConference subject={activeSubject} userName={userName} onBack={handleBackToDashboard} />}
              {currentView === 'chat' && <GroupChat subject={activeSubject} userName={userName} userRole={userRole} onBack={handleBackToDashboard} />}
              {currentView === 'stream' && <ClassStream subject={activeSubject} onBack={handleBackToDashboard} onOpenRoom={handleOpenRoom} />}
            </>
          } />
        </Routes>
      </div>
    </div>
  );
}

export default App;