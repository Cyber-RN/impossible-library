import { X509Certificate, createHash } from 'crypto';
import { appendFileSync } from 'fs';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function certificateHosts(certBuffer) {
  const certificate = new X509Certificate(certBuffer);
  const hosts = new Set(['localhost', '127.0.0.1']);

  for (const entry of certificate.subjectAltName.split(/,\s*/)) {
    const match = entry.match(/^(?:DNS|IP Address):(.+)$/i);
    if (match) hosts.add(match[1].toLowerCase());
  }

  return hosts;
}

function hostnameFromHeader(hostHeader) {
  if (!hostHeader) return null;

  try {
    return new URL(`https://${hostHeader}`).hostname.toLowerCase();
  } catch {
    return null;
  }
}

function securityHeaders(req, res, next) {
  res.setHeader('Content-Security-Policy', [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; '));
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('Cache-Control', 'no-store');
  next();
}

function allowOnlyCertificateHosts(allowedHosts) {
  return function validateHost(req, res, next) {
    const hostname = hostnameFromHeader(req.headers.host);

    if (!hostname || !allowedHosts.has(hostname)) {
      return res.status(421).json({ error: 'Unrecognized host.' });
    }

    next();
  };
}

function requireSameOrigin(allowedHosts) {
  return function validateOrigin(req, res, next) {
    if (SAFE_METHODS.has(req.method)) return next();

    const origin = req.headers.origin;
    if (!origin) {
      return res.status(403).json({ error: 'Origin header required.' });
    }

    try {
      const originUrl = new URL(origin);
      const requestAuthority = req.headers.host.toLowerCase();
      const sameOrigin = originUrl.host.toLowerCase() === requestAuthority;
      const trustedHost = allowedHosts.has(originUrl.hostname.toLowerCase());

      if (originUrl.protocol !== 'https:' || !sameOrigin || !trustedHost) {
        return res.status(403).json({ error: 'Cross-site request blocked.' });
      }
    } catch {
      return res.status(403).json({ error: 'Invalid origin.' });
    }

    next();
  };
}

function hashForAudit(value) {
  return createHash('sha256').update(String(value ?? '')).digest('hex');
}

function auditSecurityEvent(event, details = {}) {
  const record = {
    timestamp: new Date().toISOString(),
    event,
    details,
  };

  appendFileSync(new URL('./security-audit.log', import.meta.url), `${JSON.stringify(record)}\n`);
}

export {
  certificateHosts,
  securityHeaders,
  allowOnlyCertificateHosts,
  requireSameOrigin,
  hashForAudit,
  auditSecurityEvent,
};
