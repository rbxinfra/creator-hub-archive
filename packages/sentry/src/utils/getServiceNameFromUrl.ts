const KNOWN_HOSTS = [
  'roblox.com',
  'sitetest1.robloxlabs.com',
  'sitetest2.robloxlabs.com',
  'sitetest3.robloxlabs.com',
  'robloxdev.cn',
];

function isKnownHost(hostname: string): boolean {
  return KNOWN_HOSTS.some((host) => hostname === host || hostname.endsWith(`.${host}`));
}

export default function getServiceNameFromUrl(url: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }

  const { hostname, pathname } = parsed;

  if (!isKnownHost(hostname)) {
    return null;
  }

  // BEDEV2: apis.{base-host}/{service-name}/...
  if (hostname.startsWith('apis.')) {
    return pathname.split('/')[1] || null;
  }

  // BEDEV1: {service-name}.{...}.{base-host}/...
  const matchedHost = KNOWN_HOSTS.find((host) => hostname.endsWith(`.${host}`));
  if (matchedHost) {
    const subdomain = hostname.slice(0, -(matchedHost.length + 1));
    return subdomain.split('.')[0] || null;
  }

  return null;
}
