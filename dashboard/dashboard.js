import { guelph } from "../schools/guelph.js";
import { D2lClient, NotLoggedInError } from "../platforms/d2l.js";
import { organizeCourses, defaultTermKey, whyUnavailable } from "../core/courses.js";
import { createLoginNotice } from "../shared/login-notice.js";
import { courseItem, fillTermMenu } from "../shared/course-list.js";

const status = document.getElementById("status");
const termPicker = document.getElementById("term-picker");
const termMenu = document.getElementById("term");
const termsArea = document.getElementById("terms");
const resourcesSection = document.getElementById("resources-section");
const resourcesList = document.getElementById("resources");
const loginArea = document.getElementById("login-area");
const reloadButton = document.getElementById("reload");
const copyButton = document.getElementById("copy-report");

let client;
let rows = []; // one per course: { course, termKey, item, loaded }
let summary = {};
let loading = false;

reloadButton.addEventListener("click", load);
termMenu.addEventListener("change", () => {
  showSelectedTerm();
  loadVisibleContents();
});
copyButton.addEventListener("click", async () => {
  const report = { summary, ...client.getStructureReport() };
  await navigator.clipboard.writeText(JSON.stringify(report, null, 2));
  copyButton.textContent = "Copied";
});

load();

async function load() {
  status.textContent = "Loading your courses…";
  termPicker.hidden = true;
  termsArea.replaceChildren();
  resourcesList.replaceChildren();
  resourcesSection.hidden = true;
  loginArea.replaceChildren();
  reloadButton.disabled = true;
  copyButton.textContent = "Copy structure report";
  rows = [];
  summary = {};
  client = new D2lClient(guelph);

  try {
    const { terms, resources } = organizeCourses(await client.getCourses(), guelph);
    for (const term of terms) addTerm(term);

    resourcesList.append(...resources.map((c) => courseItem(c, guelph)));
    resourcesSection.hidden = resources.length === 0;

    fillTermMenu(termMenu, terms, defaultTermKey(terms));
    termPicker.hidden = false;
    showSelectedTerm();

    summary = {
      coursesPerTerm: Object.fromEntries(terms.map((term) => [term.key, term.courses.length])),
      resources: resources.length,
    };
    status.textContent = terms.length === 0 ? "No courses found." : "";
  } catch (error) {
    showError(error);
    reloadButton.disabled = false;
    return;
  }
  await loadVisibleContents();
}

// A heading and list for one semester.
function addTerm(term) {
  const section = document.createElement("section");
  section.dataset.term = term.key;

  const heading = document.createElement("h2");
  heading.textContent = term.label;

  const list = document.createElement("ul");
  list.className = "courses";
  for (const course of term.courses) {
    const item = courseItem(course, guelph);
    list.append(item);
    rows.push({ course, termKey: term.key, item, loaded: false });
  }

  section.append(heading, list);
  termsArea.append(section);
}

function isSelected(termKey) {
  return termMenu.value === "all" || termMenu.value === termKey;
}

function showSelectedTerm() {
  for (const section of termsArea.children) section.hidden = !isSelected(section.dataset.term);
}

// Fetch contents only for courses on screen, one at a time to go easy on the server.
async function loadVisibleContents() {
  if (loading) return; // the running loop will pick up the new selection
  loading = true;
  reloadButton.disabled = true;
  try {
    let row;
    while ((row = rows.find((r) => !r.loaded && isSelected(r.termKey) && !whyUnavailable(r.course)))) {
      row.loaded = true;
      await showContents(row.course, row.item, `toc (course ${rows.indexOf(row) + 1})`);
    }
  } catch (error) {
    showError(error);
  }
  loading = false;
  reloadButton.disabled = false;
}

function showError(error) {
  if (error instanceof NotLoggedInError) {
    status.textContent = ""; // the notice says it all
    loginArea.replaceChildren(createLoginNotice(guelph));
  } else {
    status.textContent = `Could not load your courses. ${error.message}`;
  }
  summary = { ...summary, error: error.message };
}

// Add a course's Content section under its name. One failing course does not stop the rest.
async function showContents(course, item, label) {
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
  const heading = document.createElement("summary");
  heading.textContent = `${topics.length} item(s) in Content`;
  details.append(heading, contentsList(topics));
  note.replaceWith(details);
}

// The items listed under the name of the module that holds them.
function contentsList(topics) {
  const groups = new Map();
  for (const topic of topics) {
    const module = topic.modules.join(" › ");
    if (!groups.has(module)) groups.set(module, []);
    groups.get(module).push(topic);
  }

  const contents = document.createElement("div");
  contents.className = "contents";
  for (const [module, moduleTopics] of groups) {
    const name = document.createElement("h3");
    name.textContent = module;

    const list = document.createElement("ul");
    for (const topic of moduleTopics) {
      const row = document.createElement("li");
      row.textContent = topic.title;
      const type = document.createElement("span");
      type.className = "type";
      type.textContent = topic.type;
      row.append(type);
      list.append(row);
    }
    contents.append(name, list);
  }
  return contents;
}
