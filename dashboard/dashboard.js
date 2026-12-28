import { guelph } from "../schools/guelph.js";
import { D2lClient, NotLoggedInError } from "../platforms/d2l.js";
import { splitCourses } from "../core/courses.js";

const status = document.getElementById("status");
const list = document.getElementById("courses");
const hiddenSection = document.getElementById("hidden-section");
const hiddenList = document.getElementById("hidden-courses");
const loginLink = document.getElementById("login-link");
const reloadButton = document.getElementById("reload");
const copyButton = document.getElementById("copy-report");

let report = "";

loginLink.href = guelph.baseUrl;
loginLink.textContent = `Open ${guelph.lmsName} to log in`;

reloadButton.addEventListener("click", load);
copyButton.addEventListener("click", async () => {
  await navigator.clipboard.writeText(report);
  copyButton.textContent = "Copied";
});

load();

async function load() {
  status.textContent = "Loading your courses…";
  list.replaceChildren();
  hiddenList.replaceChildren();
  hiddenSection.hidden = true;
  loginLink.hidden = true;
  reloadButton.disabled = true;
  copyButton.textContent = "Copy structure report";

  const client = new D2lClient(guelph);
  let summary;

  try {
    const { current, hidden } = splitCourses(await client.getCourses());

    for (const course of current) list.append(courseItem(course));
    for (const course of hidden) hiddenList.append(courseItem(course));
    hiddenSection.hidden = hidden.length === 0;

    status.textContent = `${current.length} current course(s), ${hidden.length} hidden.`;
    summary = { current: current.length, hidden: countReasons(hidden) };
  } catch (error) {
    if (error instanceof NotLoggedInError) {
      status.textContent = `You are not logged in to ${guelph.lmsName}. Log in, then reload.`;
      loginLink.hidden = false;
    } else {
      status.textContent = `Could not load your courses. ${error.message}`;
    }
    summary = { error: error.message };
  }

  report = JSON.stringify({ summary, requests: client.report }, null, 2);
  reloadButton.disabled = false;
}

// textContent (not innerHTML) so a course name can never be run as HTML.
function courseItem(course) {
  const item = document.createElement("li");

  const link = document.createElement("a");
  link.href = course.url;
  link.target = "_blank";
  link.textContent = course.name;
  item.append(link);

  if (course.reason) {
    const reason = document.createElement("span");
    reason.className = "reason";
    reason.textContent = course.reason;
    item.append(reason);
  }
  return item;
}

function countReasons(courses) {
  const counts = {};
  for (const { reason } of courses) counts[reason] = (counts[reason] ?? 0) + 1;
  return counts;
}
