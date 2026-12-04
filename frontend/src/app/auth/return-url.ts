/**
 * Where to go after logging in or signing up: the `returnUrl` the user came from when it is inside their own
 * workspace or a public job or company page, otherwise their home. Other addresses are ignored so a link cannot
 * send the user to another site.
 */
export function safeReturnUrl(returnUrl: string | null, home: string): string {
  const allowed = [home, '/jobs/', '/companies/'];
  return returnUrl && !returnUrl.startsWith('//') && allowed.some((prefix) => returnUrl.startsWith(prefix)) ? returnUrl : home;
}
