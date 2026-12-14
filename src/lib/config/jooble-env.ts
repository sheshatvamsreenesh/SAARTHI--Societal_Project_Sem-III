import 'server-only';

/**
 * Server-only Jooble configuration.
 *
 * The Jooble API key is part of the request URL, so it must never reach the
 * browser. Importing this module from a Client Component fails the build.
 */
export const JOOBLE_API_BASE_URL = 'https://in.jooble.org/api';

/** Optional server-side override for staging/testing (e.g. a local mock). Defaults to the India endpoint. */
function joobleBaseUrl(): string {
  const override = process.env.JOOBLE_API_BASE_URL?.trim().replace(/\/+$/, '');
  return override || JOOBLE_API_BASE_URL;
}

export function isJoobleConfigured(): boolean {
  return Boolean(process.env.JOOBLE_API_KEY?.trim());
}

/** Full Jooble India endpoint: https://in.jooble.org/api/{JOOBLE_API_KEY} */
export function getJoobleEndpoint(): string {
  const apiKey = process.env.JOOBLE_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('Jooble is not configured. Set JOOBLE_API_KEY on the server.');
  }
  return `${joobleBaseUrl()}/${encodeURIComponent(apiKey)}`;
}
