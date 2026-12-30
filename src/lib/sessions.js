const TEMP_LINK_PATTERNS = ['meet.google.com/sys-', 'labconnect-temp-'];
const LIVE_WINDOW_MS = 4 * 60 * 60 * 1000;

export const isTemporaryLink = (link = '') => {
  const value = String(link || '');
  return TEMP_LINK_PATTERNS.some((pattern) => value.includes(pattern));
};

export const isTemporarySession = (session) => {
  if (session?.isTempChat) return true;
  return isTemporaryLink(session?.link);
};

export const normalizeSessionTitle = (title = '') =>
  String(title || '').replace(/\s*\[OTP:[^\]]*\]\s*$/i, '').trim() || String(title || '');

export const parseSessionStart = (session) => {
  if (!session?.date) return null;
  const dateText = String(session.date).trim();
  let year;
  let month;
  let day;

  const isoDate = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateText);
  if (isoDate) {
    year = Number(isoDate[1]);
    month = Number(isoDate[2]);
    day = Number(isoDate[3]);
  } else {
    const slashDate = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(dateText);
    if (!slashDate) return null;
    year = Number(slashDate[3]);
    month = Number(slashDate[1]);
    day = Number(slashDate[2]);
  }

  let hours = 0;
  let minutes = 0;
  const timeText = String(session.time || '').trim();
  const timeMatch = /^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?$/i.exec(timeText);
  if (timeMatch) {
    hours = Number(timeMatch[1]);
    minutes = Number(timeMatch[2]);
    const meridiem = timeMatch[3]?.toUpperCase();
    if (meridiem === 'PM' && hours < 12) hours += 12;
    if (meridiem === 'AM' && hours === 12) hours = 0;
  }

  const start = new Date(year, month - 1, day, hours, minutes);
  return Number.isNaN(start.getTime()) ? null : start;
};

export const isSessionLive = (session, now = new Date()) => {
  if (!session || isTemporarySession(session)) return false;
  const start = parseSessionStart(session);
  if (!start) return false;
  const elapsed = now.getTime() - start.getTime();
  return elapsed >= 0 && elapsed <= LIVE_WINDOW_MS;
};

export const sortSessionsByLive = (sessions, now = new Date()) =>
  [...sessions].sort((a, b) => {
    const liveA = isSessionLive(a, now) ? 1 : 0;
    const liveB = isSessionLive(b, now) ? 1 : 0;
    if (liveA !== liveB) return liveB - liveA;
    const startA = parseSessionStart(a)?.getTime() ?? Number.MAX_SAFE_INTEGER;
    const startB = parseSessionStart(b)?.getTime() ?? Number.MAX_SAFE_INTEGER;
    return startA - startB;
  });
