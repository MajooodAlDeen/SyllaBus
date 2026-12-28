// Course rows and the semester menu, used by both the popup and the dashboard.
import { whyUnavailable } from "../core/courses.js";

// textContent (not innerHTML) so a course name can never be run as HTML.
export function courseItem(course) {
  const item = document.createElement("li");

  const heading = document.createElement("div");
  heading.className = "heading";

  const link = document.createElement("a");
  link.href = course.url;
  link.target = "_blank";
  link.textContent = course.name;
  heading.append(link);

  const reason = whyUnavailable(course);
  if (reason) {
    const label = document.createElement("span");
    label.className = "reason";
    label.textContent = reason;
    heading.append(label);
  }

  item.append(heading);
  return item;
}

export function fillTermMenu(menu, terms, selectedKey) {
  const options = terms.map((term) => new Option(term.label, term.key));
  options.push(new Option("All semesters", "all"));
  menu.replaceChildren(...options);
  menu.value = selectedKey;
}
