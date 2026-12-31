/**
 * The heading people and search engines read on a city or country page, e.g.
 * "Kathmandu to Pokhara Courier Service". A title that already says courier or cargo is kept.
 */
export function routeHeading(title: string): string {
  const name = title.trim();
  if (/\b(courier|cargo)\b/i.test(name)) return name;
  return /^within\b/i.test(name) ? `Courier Service ${name.replace(/^within/i, "within")}` : `${name} Courier Service`;
}

/** Search-result description: names the service and the company before the page's own summary. */
export function routeDescription(title: string, summary: string): string {
  return `${routeHeading(title)} by Hulakico Logistics. ${summary}`;
}
