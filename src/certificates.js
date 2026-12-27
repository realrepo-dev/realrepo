// Antivirus programs and company networks often check secure connections with a certificate
// of their own. Windows, macOS and browsers trust it, Node by default does not, and every
// request would fail. This trusts what the system trusts. Verification itself stays on.

import nodeTls from 'node:tls';

export function trustSystemCertificates(tls = nodeTls) {
  if (!tls.setDefaultCACertificates || !tls.getCACertificates) return false; // Node before 22.19 or 24.5
  try {
    tls.setDefaultCACertificates([...new Set([...tls.getCACertificates('default'), ...tls.getCACertificates('system')])]);
    return true;
  } catch {
    return false;
  }
}
