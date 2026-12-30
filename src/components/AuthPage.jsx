import React, { useState } from 'react';
import { motion as Motion } from 'framer-motion';
import { Mail, Lock, ArrowLeft, ArrowRight, User, AlertCircle, Check, CheckCircle2 } from 'lucide-react';
import { API_BASE_URL } from '../config/api';
import Button from './ui/Button';
import Alert from './ui/Alert';
import { Field, Input } from './ui/Field';
import { EASE } from '../lib/motion';

const roleContent = {
  Student: {
    eyebrow: 'Student portal',
    title: 'Keep your classes, work, and study tools in one place.',
    art: '/biology_illustration.png',
    points: [
      'Join classes with a 6-character code',
      'Submit assignments and follow your grades',
      'Review attendance, resources, and class announcements',
    ],
  },
  Teacher: {
    eyebrow: 'Teacher portal',
    title: 'Run every class from one clear workspace.',
    art: '/physics_illustration.png',
    points: [
      'Create classes and share join codes',
      'Post assignments, collect work, and grade submissions',
      'Track attendance, resources, and class insights',
    ],
  },
};

const AuthPage = ({ role, onBack, onLoginSuccess }) => {
  const [isLogin, setIsLogin] = useState(true);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [notice, setNotice] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  const content = roleContent[role] || roleContent.Student;

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setNotice(null);
    setIsLoading(true);

    try {
      if (!isLogin) {
        if (password !== confirmPassword) {
          setNotice({ tone: 'danger', message: 'Passwords do not match.' });
          return;
        }

        const res = await fetch(`${API_BASE_URL}/api/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fullName, email, password, role }),
        });
        const data = await res.json();

        if (!res.ok) throw new Error(data.message || 'Could not create your account.');

        setIsLogin(true);
        setPassword('');
        setConfirmPassword('');
        setNotice({
          tone: 'success',
          message: 'Account created. Sign in with your new credentials.',
        });
      } else {
        const res = await fetch(`${API_BASE_URL}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password, role }),
        });
        const data = await res.json();

        if (!res.ok) throw new Error(data.message || 'Unable to sign in.');

        const loggedInUser = data.user || {};
        const loggedInRole = loggedInUser.role || role;

        if (data.token) localStorage.setItem('token', data.token);
        localStorage.setItem('userRole', loggedInRole);
        localStorage.setItem('user', JSON.stringify(loggedInUser));

        onLoginSuccess(loggedInUser);
      }
    } catch (err) {
      setNotice({
        tone: 'danger',
        message: err.message || 'Something went wrong. Please try again.',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const toggleMode = () => {
    setIsLogin((prev) => !prev);
    setNotice(null);
  };

  return (
    <Motion.div
      className="auth-shell"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: EASE }}
    >
      <aside className="auth-aside">
        <div className="auth-aside__brand">
          <span className="auth-aside__mark">
            <img src="/logo.png" alt="" />
          </span>
          LabConnect
        </div>

        <div className="auth-aside__copy">
          <span className="auth-aside__eyebrow">{content.eyebrow}</span>
          <h2 className="auth-aside__title">{content.title}</h2>
          <ul className="auth-aside__list">
            {content.points.map((point) => (
              <li key={point}>
                <Check size={15} />
                {point}
              </li>
            ))}
          </ul>
        </div>

        <img className="auth-aside__art" src={content.art} alt="" aria-hidden="true" />
      </aside>

      <div className="auth-main">
        <Button
          variant="ghost"
          size="sm"
          className="auth-back"
          iconLeft={<ArrowLeft size={16} />}
          onClick={onBack}
        >
          Back to home
        </Button>

        <Motion.div
          key={isLogin ? 'signin' : 'register'}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: EASE }}
        >
          <div className="auth-head">
            <span className="ui-eyebrow">{content.eyebrow}</span>
            <h1 className="auth-title">{isLogin ? 'Welcome back' : 'Create your account'}</h1>
            <p className="auth-subtitle">
              {isLogin
                ? `Sign in to open your ${role.toLowerCase()} dashboard.`
                : `Register as a ${role.toLowerCase()} to get started with LabConnect.`}
            </p>
          </div>

          {notice && (
            <Alert
              tone={notice.tone}
              icon={notice.tone === 'danger' ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
              style={{ marginBottom: '1rem' }}
            >
              {notice.message}
            </Alert>
          )}

          <form className="auth-form" onSubmit={handleAuthSubmit}>
            {!isLogin && (
              <Field label="Full name" htmlFor="auth-fullname">
                <Input
                  id="auth-fullname"
                  type="text"
                  icon={<User size={16} />}
                  placeholder="Ada Lovelace"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </Field>
            )}

            <Field label="Email address" htmlFor="auth-email">
              <Input
                id="auth-email"
                type="email"
                icon={<Mail size={16} />}
                placeholder="you@school.edu"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </Field>

            <Field label="Password" htmlFor="auth-password">
              <Input
                id="auth-password"
                type="password"
                icon={<Lock size={16} />}
                placeholder={isLogin ? 'Enter your password' : 'Create a password'}
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </Field>

            {!isLogin && (
              <Field label="Confirm password" htmlFor="auth-confirm-password">
                <Input
                  id="auth-confirm-password"
                  type="password"
                  icon={<Lock size={16} />}
                  placeholder="Re-enter your password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </Field>
            )}

            <Button
              type="submit"
              fullWidth
              size="lg"
              loading={isLoading}
              className="auth-submit"
              iconRight={isLoading ? undefined : <ArrowRight size={16} />}
            >
              {isLoading
                ? isLogin
                  ? 'Signing in…'
                  : 'Creating account…'
                : isLogin
                  ? `Sign in to ${role.toLowerCase()} portal`
                  : 'Create account'}
            </Button>
          </form>

          <div className="auth-footer">
            {isLogin ? "Don't have an account? " : 'Already have an account? '}
            <button type="button" className="auth-toggle" onClick={toggleMode}>
              {isLogin ? 'Create one' : 'Sign in instead'}
            </button>
          </div>
        </Motion.div>
      </div>
    </Motion.div>
  );
};

export default AuthPage;
