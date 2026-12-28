// Sorts courses into semesters, and keeps resource sites apart from real courses.
// The school settings say how its names and semester tags look.

const TERM_NAMES = { W: "Winter", S: "Summer", F: "Fall" };
const TERM_ORDER = { W: 1, S: 2, F: 3 };

function makeTerm(letter, year) {
  return {
    key: `${letter}${String(year % 100).padStart(2, "0")}`,
    label: `${TERM_NAMES[letter]} ${year} (${letter}${String(year % 100).padStart(2, "0")})`,
    order: year * 10 + TERM_ORDER[letter],
  };
}

const NO_TERM = { key: "none", label: "No semester", order: 0 };

// The semester a date falls in: Jan-Apr winter, May-Aug summer, Sep-Dec fall.
export function termOfDate(date) {
  const month = date.getMonth(); // 0 is January
  const letter = month < 4 ? "W" : month < 8 ? "S" : "F";
  return makeTerm(letter, date.getFullYear());
}

// A tag such as "F26" in the course code or name wins over the start date.
export function termOfCourse(course, school) {
  const tag = `${course.code} ${course.name}`.match(school.termTag);
  if (tag) return makeTerm(tag[1].toUpperCase(), 2000 + Number(tag[2]));

  if (!course.startDate) return NO_TERM;
  // Courses often open a little before the semester starts, so look two weeks ahead.
  const date = new Date(course.startDate);
  date.setDate(date.getDate() + 14);
  return termOfDate(date);
}

export function isResource(course, school) {
  const text = `${course.code} ${course.name}`;
  if (school.resourcePatterns.some((pattern) => pattern.test(text))) return true;
  return !school.courseCode.test(text); // no course code, so not a real course
}

// Returns { terms: [{ key, label, courses }], resources }, newest semester first.
export function organizeCourses(courses, school) {
  const byName = (a, b) => a.name.localeCompare(b.name);
  const terms = new Map();
  const resources = [];

  for (const course of courses) {
    if (isResource(course, school)) {
      resources.push(course);
      continue;
    }
    const term = termOfCourse(course, school);
    if (!terms.has(term.key)) terms.set(term.key, { ...term, courses: [] });
    terms.get(term.key).courses.push(course);
  }

  const sorted = [...terms.values()].sort((a, b) => b.order - a.order);
  for (const term of sorted) term.courses.sort(byName);
  return { terms: sorted, resources: resources.sort(byName) };
}

// This semester if it has courses, otherwise the latest one before it.
export function defaultTermKey(terms, now = new Date()) {
  const current = termOfDate(now);
  const match = terms.find((term) => term.order > 0 && term.order <= current.order);
  return (match ?? terms[0])?.key ?? "all";
}

// Why a course cannot be opened, or null if it can.
export function whyUnavailable(course) {
  if (course.isActive === false) return "inactive";
  if (course.canAccess === false) return "no access";
  return null;
}
