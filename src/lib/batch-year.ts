/**
 * Infers the graduation batch year from a JMIT student email.
 * Example: student1225042@jmit.ac.in -> admission year 2025 -> graduation batch "2029".
 */
export function inferBatchYearFromEmail(email: string): string {
  const localPart = email.trim().toLowerCase().split("@")[0] ?? "";
  // Match JMIT roll pattern containing 12YY... (e.g. 1225001 -> YY = 25)
  const match = localPart.match(/12(\d{2})\d*/);
  if (match?.[1]) {
    const admissionTwoDigit = Number(match[1]);
    if (admissionTwoDigit >= 15 && admissionTwoDigit <= 45) {
      return String(2000 + admissionTwoDigit + 4);
    }
  }
  return "2027";
}
