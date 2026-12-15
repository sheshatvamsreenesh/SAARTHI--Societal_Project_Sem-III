/**
 * Company email / website domain rules for HR registration.
 * Kept in step with hr_normalize_domain(), hr_is_public_email_domain() and
 * hr_domains_match() in supabase/migrations/20261216120000_saarthi_hr_portal.sql:
 * the database enforces the same rules, this copy gives instant form feedback.
 * A matching domain is a signal for reviewers, never proof of employment.
 */
export const PUBLIC_EMAIL_DOMAINS = new Set([
  'gmail.com', 'googlemail.com', 'yahoo.com', 'yahoo.co.in', 'yahoo.in', 'ymail.com', 'rocketmail.com',
  'outlook.com', 'outlook.in', 'hotmail.com', 'hotmail.co.in', 'live.com', 'live.in', 'msn.com',
  'icloud.com', 'me.com', 'mac.com', 'aol.com', 'protonmail.com', 'proton.me', 'pm.me',
  'zoho.com', 'zohomail.com', 'zohomail.in', 'yandex.com', 'yandex.ru', 'mail.com', 'gmx.com', 'gmx.net',
  'rediffmail.com', 'rediff.com', 'inbox.com', 'tutanota.com', 'tuta.io', 'hey.com', 'fastmail.com',
  'mail.ru', 'qq.com', '163.com', '126.com', 'sina.com', 'duck.com', 'hushmail.com', 'lycos.com',
  'mailinator.com', 'guerrillamail.com', '10minutemail.com', 'tempmail.com', 'temp-mail.org', 'yopmail.com',
]);

/** Lower-cased host without scheme, user, port, path or a leading "www."; '' when nothing usable remains. */
export function normalizeDomain(value: string | null | undefined): string {
  return (value ?? '')
    .trim()
    .toLowerCase()
    .replace(/^[a-z][a-z0-9+.-]*:\/\//, '')
    .replace(/^[^@/]*@/, '')
    .replace(/[/:?#].*$/, '')
    .replace(/^www\./, '');
}

export function isPublicEmailDomain(domain: string): boolean {
  return PUBLIC_EMAIL_DOMAINS.has(domain.toLowerCase());
}

/** Email domain equals the website domain, or one is a subdomain of the other. */
export function domainsMatch(emailDomain: string, websiteDomain: string): boolean {
  if (!emailDomain || !websiteDomain) return false;
  return (
    emailDomain === websiteDomain ||
    emailDomain.endsWith(`.${websiteDomain}`) ||
    websiteDomain.endsWith(`.${emailDomain}`)
  );
}

const HOST_PATTERN = /^(?=.{4,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

export function isPlausibleDomain(domain: string): boolean {
  return HOST_PATTERN.test(domain);
}
