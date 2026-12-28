// Course rows and the semester menu, used by both the popup and the dashboard.
import { whyUnavailable } from "../core/courses.js";

// textContent (not innerHTML) so a course name can never be run as HTML.
export function courseItem(course, school) {
  const item = document.createElement("li");
  item.className = "card";

  // The course code, such as CIS*1300, as a small label above the name.
  const code = `${course.name} ${course.code}`.match(school.courseCode);

  const heading = document.createElement("div");
  heading.className = "heading";
  if (code) {
    const badge = document.createElement("span");
    badge.className = "code";
    badge.textContent = code[0];
    heading.append(badge);
  }

  const link = document.createElement("a");
  link.href = course.url;
  link.target = "_blank";
  link.className = "title";
  // Do not repeat the code if the name starts with it.
  const rest = code && course.name.startsWith(code[0])
    ? course.name.slice(code[0].length).replace(/^[\s:\-–|]+/, "")
    : "";
  link.textContent = rest || course.name;

  const reason = whyUnavailable(course);
  if (reason) {
    const label = document.createElement("span");
    label.className = "reason";
    label.textContent = reason;
    heading.append(label);
  }

  item.append(heading, link);
  return item;
}

export function fillTermMenu(menu, terms, selectedKey) {
  const options = terms.map((term) => new Option(term.label, term.key));
  options.push(new Option("All semesters", "all"));
  menu.replaceChildren(...options);
  menu.value = selectedKey;
}
