import React, { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { motion as Motion } from 'framer-motion';
import { AlertCircle, ArrowLeft, ExternalLink, Loader2, RefreshCw, Video } from 'lucide-react';
import { JITSI_DOMAIN, JITSI_DOMAINS, isJitsiHost } from '../config/jitsi';
import { AppContext } from '../context/AppContext';
import Badge from './ui/Badge';
import Button from './ui/Button';
import Card from './ui/Card';

const SLOW_CONNECTION_MS = 12000;
const jitsiScriptPromises = new Map();
const jitsiConstructors = new Map();

const loadJitsiScript = (domain) => {
  if (typeof window === 'undefined') return Promise.reject(new Error('No browser environment.'));
  if (!domain) return Promise.reject(new Error('No video server is configured.'));
  if (jitsiConstructors.has(domain)) return Promise.resolve(jitsiConstructors.get(domain));
  if (jitsiScriptPromises.has(domain)) return jitsiScriptPromises.get(domain);

  const promise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = `https://${domain}/external_api.js`;
    script.async = true;
    script.dataset.jitsiDomain = domain;
    script.onload = () => {
      script.onload = null;
      script.onerror = null;
      const JitsiMeetExternalAPI = window.JitsiMeetExternalAPI;
      if (!JitsiMeetExternalAPI) {
        reject(new Error(`The video service at ${domain} did not initialize.`));
        return;
      }
      jitsiConstructors.set(domain, JitsiMeetExternalAPI);
      resolve(JitsiMeetExternalAPI);
    };
    script.onerror = () => {
      script.onload = null;
      script.onerror = null;
      script.remove();
      reject(new Error(`Unable to reach the video service at ${domain}. Check your connection or try another server.`));
    };
    document.head.appendChild(script);
  });

  promise.catch(() => {
    jitsiScriptPromises.delete(domain);
  });

  jitsiScriptPromises.set(domain, promise);
  return promise;
};

const resolveMeetingTarget = (subject) => {
  const raw = String(subject || '').trim();
  if (!raw) {
    return { kind: 'error', message: 'No meeting room was specified.' };
  }

  if (/^https?:\/\//i.test(raw)) {
    try {
      const url = new URL(raw);
      if (isJitsiHost(url.hostname)) {
        const roomName = decodeURIComponent(url.pathname.replace(/^\/+/, '').split('/')[0] || '');
        if (roomName) {
          return { kind: 'jitsi', roomName, domain: url.hostname.toLowerCase() };
        }
      }
      return { kind: 'external', externalUrl: raw };
    } catch {
      return { kind: 'error', message: 'The meeting link is not valid.' };
    }
  }

  const slug = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'class';
  return {
    kind: 'jitsi',
    roomName: `labconnect-class-${slug}`,
    label: raw,
  };
};

const VideoConference = ({ subject, onBack, userName }) => {
  const { currentUser } = useContext(AppContext);
  const target = useMemo(() => resolveMeetingTarget(subject), [subject]);
  const [activeDomain, setActiveDomain] = useState(() =>
    target.kind === 'jitsi' && target.domain ? target.domain : JITSI_DOMAIN
  );
  const [status, setStatus] = useState(target.kind === 'jitsi' ? 'loading' : 'idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [attempt, setAttempt] = useState(0);
  const stageRef = useRef(null);
  const apiRef = useRef(null);

  const displayName = currentUser?.fullName || userName || 'LabConnect User';
  const email = currentUser?.email || '';
  const jitsiRoomUrl = target.kind === 'jitsi'
    ? `https://${activeDomain}/${encodeURIComponent(target.roomName)}`
    : '';
  const openUrl = target.kind === 'jitsi' ? jitsiRoomUrl : target.externalUrl || '';
  const nextDomain = useMemo(() => {
    const index = JITSI_DOMAINS.indexOf(activeDomain);
    return JITSI_DOMAINS[(index + 1) % JITSI_DOMAINS.length] || activeDomain;
  }, [activeDomain]);

  useEffect(() => {
    const stageNode = stageRef.current;
    if (target.kind !== 'jitsi' || !stageNode) return undefined;

    let cancelled = false;
    let slowTimer = null;

    const disposeCurrent = () => {
      if (!apiRef.current) return;
      try {
        apiRef.current.executeCommand('hangup');
      } catch {
        // ignore hangup errors during teardown
      }
      try {
        apiRef.current.dispose();
      } catch {
        // ignore disposal errors from a stale instance
      }
      apiRef.current = null;
    };

    const mount = async () => {
      try {
        const JitsiMeetExternalAPI = await loadJitsiScript(activeDomain);
        if (cancelled) return;
        disposeCurrent();
        stageNode.innerHTML = '';

        const api = new JitsiMeetExternalAPI(activeDomain, {
          roomName: target.roomName,
          parentNode: stageNode,
          userInfo: email ? { displayName, email } : { displayName },
          configOverwrite: {
            startWithAudioMuted: false,
            startWithVideoMuted: false,
            prejoinConfig: { enabled: false },
            disableDeepLinking: true,
          },
          interfaceConfigOverwrite: {
            DISABLE_JOIN_LEAVE_NOTIFICATIONS: true,
            SHOW_JITSI_WATERMARK: false,
          },
        });

        apiRef.current = api;
        api.addListener('videoConferenceJoined', () => {
          if (cancelled) return;
          if (slowTimer) {
            window.clearTimeout(slowTimer);
            slowTimer = null;
          }
          setStatus('ready');
        });
        api.addListener('readyToClose', () => {
          if (!cancelled && onBack) onBack();
        });

        if (!cancelled) setStatus('ready');
        slowTimer = window.setTimeout(() => {
          if (!cancelled) setStatus('slow');
        }, SLOW_CONNECTION_MS);
      } catch (err) {
        console.error('Failed to start Jitsi meeting:', err);
        if (!cancelled) {
          setErrorMessage(err.message || 'Unable to start the video call.');
          setStatus('error');
        }
      }
    };

    mount();

    return () => {
      cancelled = true;
      if (slowTimer) window.clearTimeout(slowTimer);
      disposeCurrent();
      stageNode.innerHTML = '';
    };
  }, [target, activeDomain, displayName, email, onBack, attempt]);

  const handleRetry = () => {
    setErrorMessage('');
    setStatus('loading');
    setAttempt((value) => value + 1);
  };

  const handleSwitchDomain = () => {
    setActiveDomain(nextDomain);
    setErrorMessage('');
    setStatus('loading');
    setAttempt((value) => value + 1);
  };

  if (target.kind === 'external') {
    return (
      <Motion.div
        className="video-placeholder"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
      >
        <Card className="video-placeholder__card">
          <span className="video-placeholder__icon">
            <Video size={28} />
          </span>
          <Badge tone="info">External meeting</Badge>
          <h1>This meeting uses an external provider</h1>
          <p>
            Built-in video rooms run on Jitsi. The host shared a link from another provider
            (for example Google Meet), so open it in a new tab to join.
          </p>
          <div className="video-placeholder__actions">
            <Button variant="secondary" iconLeft={<ArrowLeft size={16} />} onClick={onBack}>
              Go back
            </Button>
            <a
              className="ui-btn ui-btn--primary"
              href={target.externalUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Open meeting link
              <ExternalLink size={15} />
            </a>
          </div>
        </Card>
      </Motion.div>
    );
  }

  if (target.kind === 'error') {
    return (
      <Motion.div className="video-placeholder">
        <Card className="video-placeholder__card">
          <span className="video-placeholder__icon">
            <AlertCircle size={28} />
          </span>
          <h1>Unable to open the video room</h1>
          <p>{target.message}</p>
          <Button variant="primary" iconLeft={<ArrowLeft size={16} />} onClick={onBack}>
            Go back
          </Button>
        </Card>
      </Motion.div>
    );
  }

  return (
    <Motion.div
      className="video-call"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2 }}
    >
      <div className="video-call__bar">
        <Button variant="ghost" size="sm" iconLeft={<ArrowLeft size={16} />} onClick={onBack}>
          Leave
        </Button>
        <div className="video-call__title">
          <Video size={16} />
          <span>{target.label || 'Live video class'}</span>
          <Badge tone="success" dot>Live</Badge>
        </div>
        <a
          className="ui-btn ui-btn--secondary ui-btn--sm"
          href={openUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          Open in new tab
          <ExternalLink size={14} />
        </a>
      </div>

      <div className="video-call__stage">
        <div ref={stageRef} className="video-call__frame" />

        {status === 'loading' && (
          <div className="video-call__overlay" role="status">
            <Loader2 size={24} className="video-call__spinner" />
            <p>Connecting to your video room via {activeDomain}...</p>
          </div>
        )}

        {status === 'error' && (
          <div className="video-call__overlay" role="alert">
            <AlertCircle size={26} />
            <strong>Video room could not start</strong>
            <p>{errorMessage}</p>
            <p className="video-call__server">Current server: {activeDomain}</p>
            <div className="video-call__overlay-actions">
              <Button
                variant="primary"
                size="sm"
                iconLeft={<RefreshCw size={14} />}
                onClick={handleRetry}
              >
                Try again
              </Button>
              {JITSI_DOMAINS.length > 1 && (
                <Button variant="secondary" size="sm" onClick={handleSwitchDomain}>
                  Switch to {nextDomain}
                </Button>
              )}
              <a
                className="ui-btn ui-btn--secondary ui-btn--sm"
                href={openUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open in new tab
              </a>
            </div>
          </div>
        )}

        {status === 'slow' && (
          <div className="video-call__overlay" role="alert">
            <AlertCircle size={26} />
            <strong>Still connecting to the video room</strong>
            <p>
              Your room may still be loading, or the server may be blocked on this network.
              Keep waiting, retry, or switch to another Jitsi server.
            </p>
            <p className="video-call__server">Current server: {activeDomain}</p>
            <div className="video-call__overlay-actions">
              <Button variant="primary" size="sm" onClick={() => setStatus('ready')}>
                Keep waiting
              </Button>
              <Button
                variant="secondary"
                size="sm"
                iconLeft={<RefreshCw size={14} />}
                onClick={handleRetry}
              >
                Try again
              </Button>
              {JITSI_DOMAINS.length > 1 && (
                <Button variant="secondary" size="sm" onClick={handleSwitchDomain}>
                  Switch to {nextDomain}
                </Button>
              )}
              <a
                className="ui-btn ui-btn--secondary ui-btn--sm"
                href={openUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open in new tab
              </a>
            </div>
          </div>
        )}
      </div>
    </Motion.div>
  );
};

export default VideoConference;
