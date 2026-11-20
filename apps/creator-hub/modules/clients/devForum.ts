const DEVFORUM_TOPIC_JSON_CDN_BASE = 'https://doy2mn9upadnk.cloudfront.net';

export const fetchDevForumTopicJson = async (url: string): Promise<Response | null> => {
  const topicUrl = new URL(url);
  if (
    topicUrl.origin !== 'https://devforum.roblox.com' ||
    !/^\/t\/(?:[^/]+\/)?\d+(?:\/\d+)?\/?$/.test(topicUrl.pathname)
  ) {
    return null;
  }

  topicUrl.pathname = `${topicUrl.pathname.replace(/\/$/, '')}.json`;
  topicUrl.hash = '';
  topicUrl.search = '';

  try {
    const response = await fetch(`${DEVFORUM_TOPIC_JSON_CDN_BASE}${topicUrl.pathname}`);
    if (response.ok) {
      return response;
    }
  } catch {
    // Fall back to the origin if the CDN request fails.
  }

  return fetch(topicUrl.href);
};
