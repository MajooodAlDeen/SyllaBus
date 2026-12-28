import { guelph } from "../schools/guelph.js";
import { D2lClient, NotLoggedInError } from "../platforms/d2l.js";
import { splitCourses } from "../core/courses.js";
import { createLoginNotice } from "../shared/login-notice.js";

const status = document.getElementById("status");
const list = document.getElementById("courses");
const hiddenSection = document.getElementById("hidden-section");
const hiddenList = document.getElementById("hidden-courses");
const loginArea = document.getElementById("login-area");
const reloadButton = document.getElementById("reload");
const copyButton = document.getElementById("copy-report");

let report = "";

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
  loginArea.replaceChildren();
  reloadButton.disabled = true;
  copyButton.textContent = "Copy structure report";

  const client = new D2lClient(guelph);
  let summary;

  try {
    const { current, hidden } = splitCourses(await client.getCourses());

    const items = current.map(courseItem);
    list.append(...items);
    for (const course of hidden) hiddenList.append(courseItem(course));
    hiddenSection.hidden = hidden.length === 0;

    status.textContent = `${current.length} current course(s), ${hidden.length} hidden.`;
    summary = { current: current.length, hidden: countReasons(hidden) };

    // One course at a time, to go easy on the server.
    for (const [index, course] of current.entries()) {
      await showContents(client, course, items[index], `toc (course ${index + 1})`);
    }
  } catch (error) {
    if (error instanceof NotLoggedInError) {
      status.textContent = ""; // the notice says it all
      loginArea.append(createLoginNotice(guelph));
    } else {
      status.textContent = `Could not load your courses. ${error.message}`;
    }
    summary = { ...summary, error: error.message };
  }

  report = JSON.stringify({ summary, ...client.getStructureReport() }, null, 2);
  reloadButton.disabled = false;
}

// Add a course's Content section under its name. One failing course does not stop the rest.
async function showContents(client, course, item, label) {
  const note = document.createElement("p");
  note.className = "note";
  note.textContent = "Loading contents…";
  item.append(note);

  let topics;
  try {
    topics = await client.getContents(course.id, label);
  } catch (error) {
    if (error instanceof NotLoggedInError) throw error;
    note.textContent = `Could not load the contents. ${error.message}`;
    return;
  }

  if (topics.length === 0) {
    note.textContent = "Nothing in Content yet.";
    return;
  }

  const details = document.createElement("details");
  const summary = document.createElement("summary");
  summary.textContent = `${topics.length} item(s) in Content`;
  const files = document.createElement("ul");
  for (const topic of topics) {
    const file = document.createElement("li");
    file.textContent = `${[...topic.modules, topic.title].join(" › ")} (${topic.type})`;
    files.append(file);
  }
  details.append(summary, files);
  note.replaceWith(details);
}

// textContent (not innerHTML) so a course name can never be run as HTML.
function courseItem(course) {
  const item = document.createElement("li");

  const link = document.createElement("a");
  link.href = course.url;
  link.target = "_blank";
  link.textContent = course.name;
  const heading = document.createElement("div");
  heading.className = "heading";
  heading.append(link);
  item.append(heading);

  if (course.reason) {
    const reason = document.createElement("span");
    reason.className = "reason";
    reason.textContent = course.reason;
    heading.append(reason);
  }
  return item;
}

function countReasons(courses) {
  const counts = {};
  for (const { reason } of courses) counts[reason] = (counts[reason] ?? 0) + 1;
  return counts;
}
