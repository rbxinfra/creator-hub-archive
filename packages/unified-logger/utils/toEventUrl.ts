export default function toEventUrl(href: string, omitQuery = false): string {
  // document.referrer is '' on direct visits
  if (!href) {
    return '';
  }
  const url = new URL(href);
  url.hash = '';
  if (omitQuery) {
    url.search = '';
  }
  return url.href;
}
