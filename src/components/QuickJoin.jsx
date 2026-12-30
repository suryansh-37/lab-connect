import React, { useState, useRef } from 'react';
import { motion as Motion } from 'framer-motion';
import { User, LogIn, ArrowLeft, AlertCircle } from 'lucide-react';
import { API_BASE_URL } from '../config/api';
import Button from './ui/Button';
import Alert from './ui/Alert';
import { Field, Input } from './ui/Field';
import { EASE } from '../lib/motion';

const QuickJoin = ({ onJoin, onBack }) => {
  const [name, setName] = useState('');
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [isJoining, setIsJoining] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const inputRefs = useRef([]);

  const handleChange = (e, index) => {
    const value = e.target.value;
    if (/[^0-9]/.test(value)) return;

    const newOtp = [...otp];
    newOtp[index] = value;
    setOtp(newOtp);

    if (value && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (e, index) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const fullOtp = otp.join('');
    if (fullOtp.length === 6 && name.trim()) {
      setIsJoining(true);
      setErrorMsg('');
      try {
        const res = await fetch(`${API_BASE_URL}/api/sessions/join/${fullOtp}`);
        const data = await res.json();
        if (!res.ok) {
          setErrorMsg(data.message || 'That room code was not recognized. Check it and try again.');
          setIsJoining(false);
          return;
        }
        onJoin(name.trim(), data);
      } catch {
        setErrorMsg('Could not reach the session service. Please try again.');
        setIsJoining(false);
      }
    }
  };

  return (
    <Motion.div
      className="centered-view"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: EASE }}
    >
      <div className="auth-shell auth-shell--single">
        <div className="auth-main quickjoin-body">
          {isJoining && (
            <Motion.div
              className="quickjoin-overlay"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.18 }}
            >
              <span className="ui-spinner ui-spinner--lg" aria-hidden="true" />
              <h3 className="auth-title" style={{ fontSize: '1.15rem' }}>
                Connecting to session…
              </h3>
              <p>Verifying the room code with your host.</p>
            </Motion.div>
          )}

          <Button
            variant="ghost"
            size="sm"
            className="auth-back"
            iconLeft={<ArrowLeft size={16} />}
            onClick={onBack}
          >
            Back to home
          </Button>

          <div className="auth-head">
            <span className="ui-eyebrow">Guest access</span>
            <h1 className="auth-title">Quick Join a session</h1>
            <p className="auth-subtitle">
              Enter your name and the 6-digit room code shared by your host. No account needed.
            </p>
          </div>

          {errorMsg && (
            <Alert
              tone="danger"
              icon={<AlertCircle size={16} />}
              style={{ marginBottom: '1rem' }}
            >
              {errorMsg}
            </Alert>
          )}

          <form className="auth-form" onSubmit={handleSubmit}>
            <Field label="Your name" htmlFor="quickjoin-name">
              <Input
                id="quickjoin-name"
                type="text"
                icon={<User size={16} />}
                placeholder="e.g. John Doe"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </Field>

            <Field label="Room code" hint="6-digit code from the session host">
              <div className="otp-row">
                {otp.map((digit, index) => (
                  <Motion.input
                    key={index}
                    ref={(el) => {
                      inputRefs.current[index] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    autoComplete={index === 0 ? 'one-time-code' : 'off'}
                    aria-label={`Room code digit ${index + 1}`}
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handleChange(e, index)}
                    onKeyDown={(e) => handleKeyDown(e, index)}
                    className="ui-input otp-input"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2, delay: index * 0.03, ease: EASE }}
                    required
                  />
                ))}
              </div>
            </Field>

            <Button
              type="submit"
              fullWidth
              size="lg"
              loading={isJoining}
              className="auth-submit"
              iconLeft={isJoining ? undefined : <LogIn size={16} />}
              disabled={otp.join('').length !== 6 || !name.trim()}
            >
              {isJoining ? 'Joining session…' : 'Join session'}
            </Button>
          </form>
        </div>
      </div>
    </Motion.div>
  );
};

export default QuickJoin;
