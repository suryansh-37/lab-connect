const normalizeDomain = (value) =>
  String(value || '')
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '')
    .trim()
    .toLowerCase();

export const JITSI_DOMAIN = normalizeDomain(import.meta.env.VITE_JITSI_DOMAIN) || 'jitsi.riot.im';

const configuredFallbacks = String(import.meta.env.VITE_JITSI_FALLBACK_DOMAINS || '')
  .split(',')
  .map(normalizeDomain)
  .filter(Boolean);

export const JITSI_DOMAINS = Array.from(
  new Set([JITSI_DOMAIN, ...configuredFallbacks, 'framatalk.org', 'jitsi.riot.im', 'meet.jit.si'])
);

export const isJitsiHost = (hostname) => {
  const host = normalizeDomain(hostname);
  if (!host) return false;
  if (host === JITSI_DOMAIN) return true;
  if (host === 'meet.jit.si' || host.endsWith('.jit.si') || host === 'jit.si') return true;
  if (host === 'framatalk.org' || host.endsWith('.framatalk.org')) return true;
  if (host === 'jitsi.riot.im' || host.endsWith('.riot.im')) return true;
  return false;
};
