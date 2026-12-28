// Course rows and the semester menu, used by both the popup and the dashboard.
import { whyUnavailable } from "../core/courses.js";

// The pieces shown for a course: its code, a link to it, and why it is closed, if it is.
// textContent (not innerHTML) so a course name can never be run as HTML.
function courseParts(course, school) {
  // The course code, such as CIS*1300, as a small label.
  const match = `${course.name} ${course.code}`.match(school.courseCode);
  let code = null;
  if (match) {
    code = document.createElement("span");
    code.className = "code";
    code.textContent = match[0];
  }

  const link = document.createElement("a");
  link.href = course.url;
  link.target = "_blank";
  link.className = "title";
  // Do not repeat the code if the name starts with it.
  const rest = match && course.name.startsWith(match[0])
    ? course.name.slice(match[0].length).replace(/^[\s:\-–|]+/, "")
    : "";
  link.textContent = rest || course.name;
  link.title = course.name; // hover to read a name that was cut off

  const why = whyUnavailable(course);
  let reason = null;
  if (why) {
    reason = document.createElement("span");
    reason.className = "reason";
    reason.textContent = why;
  }
  return { code, link, reason };
}

// A card, used by the popup and for resources.
export function courseItem(course, school) {
  const { code, link, reason } = courseParts(course, school);
  const item = document.createElement("li");
  item.className = "card";

  const heading = document.createElement("div");
  heading.className = "heading";
  heading.append(...[code, reason].filter(Boolean));

  item.append(heading, link);
  return item;
}

// A table row, used by the dashboard. The last cell is for the outline.
export function courseRow(course, school) {
  const { code, link, reason } = courseParts(course, school);
  const row = document.createElement("tr");
  const cells = [0, 1, 2].map(() => document.createElement("td"));
  if (code) cells[0].append(code);
  cells[1].append(link);
  if (reason) cells[2].append(reason);
  row.append(...cells);
  return { row, outlineCell: cells[2] };
}

export function fillTermMenu(menu, terms, selectedKey) {
  const options = terms.map((term) => new Option(term.label, term.key));
  options.push(new Option("All semesters", "all"));
  menu.replaceChildren(...options);
  menu.value = selectedKey;
}
