/**
 * IITM BS admits students in January, May and September terms. The cohort
 * label is the term the student starts in, e.g. "Sept-2026".
 */
export function currentCohort(now: Date = new Date()): string {
  const month = now.getMonth(); // 0 = January
  const term = month < 4 ? 'Jan' : month < 8 ? 'May' : 'Sept';
  return `${term}-${now.getFullYear()}`;
}
