// Decides which courses count as current.

// Why a course is not current, or null if it is.
export function whyNotCurrent(course, now = new Date()) {
  if (course.isActive === false) return "inactive";
  if (course.canAccess === false) return "no access";
  if (course.startDate && new Date(course.startDate) > now) return "not started";
  if (course.endDate && new Date(course.endDate) < now) return "ended";
  return null;
}

export function splitCourses(courses, now = new Date()) {
  const current = [];
  const hidden = [];
  for (const course of courses) {
    const reason = whyNotCurrent(course, now);
    if (reason) hidden.push({ ...course, reason });
    else current.push(course);
  }
  const byName = (a, b) => a.name.localeCompare(b.name);
  return { current: current.sort(byName), hidden: hidden.sort(byName) };
}
