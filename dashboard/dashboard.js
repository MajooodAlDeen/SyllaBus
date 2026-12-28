import { guelph } from "../schools/guelph.js";
import { D2lClient, NotLoggedInError } from "../platforms/d2l.js";
import { organizeCourses, defaultTermKey, whyUnavailable } from "../core/courses.js";
import { findOutline, openableItems, itemKey } from "../core/outline.js";
import { getPicks, savePick } from "../core/storage.js";
import { outlineAction } from "../shared/outline-action.js";
import { createLoginNotice } from "../shared/login-notice.js";
import { courseItem, courseRow, fillTermMenu } from "../shared/course-list.js";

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
let rows = []; // one per course: { course, termKey, cell, loaded }
let summary = {};
let picks = {}; // outlines you chose: { courseId: "topic:123" }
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
    picks = await getPicks();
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

// A heading and table for one semester.
function addTerm(term) {
  const section = document.createElement("section");
  section.dataset.term = term.key;

  const heading = document.createElement("h2");
  heading.textContent = term.label;

  const table = document.createElement("table");
  table.innerHTML =
    '<thead><tr><th scope="col">Code</th><th scope="col">Course</th><th scope="col">Outline</th></tr></thead>';
  const body = table.createTBody();
  for (const course of term.courses) {
    const { row, outlineCell } = courseRow(course, guelph);
    body.append(row);
    rows.push({ course, termKey: term.key, cell: outlineCell, loaded: false });
  }

  section.append(heading, table);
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
      await showOutline(row.course, row.cell, `toc (course ${rows.indexOf(row) + 1})`);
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

// Fill in the outline cell of one course. One failing course does not stop the rest.
async function showOutline(course, cell, label) {
  const note = document.createElement("div");
  note.className = "action";
  note.textContent = "Searching…";
  cell.append(note);

  let contents;
  try {
    contents = await client.getContents(course.id, label);
    contents.overview = await findOverview(course, label.replace("toc", "overview"));
  } catch (error) {
    if (error instanceof NotLoggedInError) throw error;
    note.textContent = "Could not check";
    note.title = error.message;
    return;
  }

  // Your own choice wins over the guess, as long as that item still exists.
  const picked = openableItems(contents).find((entry) => itemKey(entry) === picks[course.id]);
  const outline = picked ?? findOutline(contents);

  summary.outlines ??= { picked: 0, found: 0, notFound: 0 };
  summary.outlines[picked ? "picked" : outline ? "found" : "notFound"]++;

  note.replaceWith(outlineAction({
    contents,
    outline,
    viewUrl: (entry) => client.viewUrl(course.id, entry),
    onOpen: (entry, button) => openOverviewFile(course, button),
    onPick: async (entry) => {
      picks[course.id] = itemKey(entry);
      await savePick(course.id, itemKey(entry));
    },
  }));
}

// A problem with the Overview should not stop the search through the rest of Content.
async function findOverview(course, label) {
  try {
    return await client.getOverview(course.id, label);
  } catch (error) {
    if (error instanceof NotLoggedInError) throw error;
    return null;
  }
}

// PDFs open in a new tab. Anything else is saved, so that a web page sent by the
// server can never run inside the extension.
async function openOverviewFile(course, button) {
  const text = button.textContent;
  button.disabled = true;
  button.textContent = "Opening…";
  try {
    const { blob, fileName } = await client.getOverviewFile(course.id);
    const isPdf = (await blob.slice(0, 5).text()) === "%PDF-";
    const url = URL.createObjectURL(
      new Blob([blob], { type: isPdf ? "application/pdf" : "application/octet-stream" }),
    );
    if (isPdf) {
      // The address works for as long as this dashboard tab stays open.
      await chrome.tabs.create({ url });
    } else {
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName;
      link.click();
    }
    button.textContent = text;
  } catch (error) {
    if (error instanceof NotLoggedInError) showError(error);
    button.textContent = "Could not open. Try again";
    button.title = error.message;
  }
  button.disabled = false;
}
