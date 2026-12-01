import dns from 'node:dns/promises';
import net from 'node:net';

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'ip6-localhost',
  'ip6-loopback',
  'metadata.google.internal',
  '169.254.169.254',
]);

function ipv4ToInt(ip: string): number {
  return ip.split('.').reduce((acc, octet) => (acc << 8) + Number.parseInt(octet, 10), 0) >>> 0;
}

function inCidr4(ip: string, base: string, maskBits: number): boolean {
  const mask = maskBits === 0 ? 0 : (~0 << (32 - maskBits)) >>> 0;
  return (ipv4ToInt(ip) & mask) === (ipv4ToInt(base) & mask);
}

export function isPrivateOrReservedIp(ip: string): boolean {
  // Handle IPv4-mapped IPv6 addresses like ::ffff:127.0.0.1
  const normalized = ip.toLowerCase();
  if (normalized.startsWith('::ffff:')) {
    const mapped = normalized.slice(7);
    if (net.isIPv4(mapped)) {
      return isPrivateOrReservedIp(mapped);
    }
  }

  if (net.isIPv4(normalized)) {
    return (
      inCidr4(normalized, '0.0.0.0', 8) || // "this" network
      inCidr4(normalized, '10.0.0.0', 8) || // RFC1918
      inCidr4(normalized, '100.64.0.0', 10) || // CGNAT RFC6598
      inCidr4(normalized, '127.0.0.0', 8) || // loopback
      inCidr4(normalized, '169.254.0.0', 16) || // link-local / cloud metadata
      inCidr4(normalized, '172.16.0.0', 12) || // RFC1918
      inCidr4(normalized, '192.0.0.0', 24) || // IETF protocol assignments
      inCidr4(normalized, '192.0.2.0', 24) || // TEST-NET-1
      inCidr4(normalized, '192.168.0.0', 16) || // RFC1918
      inCidr4(normalized, '198.18.0.0', 15) || // benchmarking
      inCidr4(normalized, '198.51.100.0', 24) || // TEST-NET-2
      inCidr4(normalized, '203.0.113.0', 24) || // TEST-NET-3
      inCidr4(normalized, '224.0.0.0', 4) || // multicast
      inCidr4(normalized, '240.0.0.0', 4) // reserved / broadcast
    );
  }

  if (net.isIPv6(normalized)) {
    if (normalized === '::' || normalized === '::1') return true;
    // Link-local fe80::/10
    if (/^fe[89ab][0-9a-f]:/i.test(normalized)) return true;
    // Unique local fc00::/7 (fc00:: - fdff::)
    if (/^f[cd][0-9a-f]{2}:/i.test(normalized)) return true;
    // Multicast ff00::/8
    if (/^ff[0-9a-f]{2}:/i.test(normalized)) return true;
    return false;
  }

  return true;
}

export function validateUrlSyntax(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('Invalid URL format');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`Unsupported URL protocol: ${parsed.protocol}`);
  }

  if (parsed.username || parsed.password) {
    throw new Error('URLs containing credentials are not allowed');
  }

  const hostname = parsed.hostname.toLowerCase();
  if (
    BLOCKED_HOSTNAMES.has(hostname) ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname.endsWith('.localhost')
  ) {
    throw new Error(`Blocked internal hostname: ${hostname}`);
  }

  if (net.isIP(hostname) && isPrivateOrReservedIp(hostname)) {
    throw new Error(`Blocked private or reserved IP address: ${hostname}`);
  }

  return parsed;
}

export async function assertSafeExternalUrl(rawUrl: string): Promise<URL> {
  const parsed = validateUrlSyntax(rawUrl);
  const hostname = parsed.hostname.toLowerCase();

  if (net.isIP(hostname)) {
    if (isPrivateOrReservedIp(hostname)) {
      throw new Error(`Blocked private or reserved IP address: ${hostname}`);
    }
    return parsed;
  }

  let records: Array<{ address: string; family: number }>;
  try {
    records = await dns.lookup(hostname, { all: true, verbatim: true });
  } catch {
    throw new Error(`DNS resolution failed for hostname: ${hostname}`);
  }

  if (!records.length) {
    throw new Error(`No DNS records found for hostname: ${hostname}`);
  }

  for (const record of records) {
    if (isPrivateOrReservedIp(record.address)) {
      throw new Error(`Resolved IP ${record.address} for ${hostname} is private or reserved`);
    }
  }

  return parsed;
}
