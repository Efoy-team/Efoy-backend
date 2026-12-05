/** True for any IANA time zone name the runtime knows, e.g. "Africa/Addis_Ababa" or "UTC". */
export function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
    return true;
  } catch {
    return false;
  }
}
