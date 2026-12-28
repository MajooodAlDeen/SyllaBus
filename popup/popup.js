import { guelph } from "../schools/guelph.js";
import { D2lClient, NotLoggedInError } from "../platforms/d2l.js";
import { organizeCourses, defaultTermKey } from "../core/courses.js";
import { createLoginNotice } from "../shared/login-notice.js";
import { courseItem, fillTermMenu } from "../shared/course-list.js";

const status = document.getElementById("status");
const content = document.getElementById("content");
const termMenu = document.getElementById("term");
const courseList = document.getElementById("courses");
const resourceList = document.getElementById("resources");
const tabs = [...document.querySelectorAll('[role="tab"]')];

document.getElementById("open-dashboard").addEventListener("click", () => {
  // getURL turns a path inside the extension into a chrome-extension:// address.
  chrome.tabs.create({ url: chrome.runtime.getURL("dashboard/dashboard.html") });
  window.close();
});

// Each tab names the panel it shows in aria-controls.
for (const tab of tabs) {
  tab.addEventListener("click", () => {
    for (const other of tabs) {
      const selected = other === tab;
      other.setAttribute("aria-selected", String(selected));
      document.getElementById(other.getAttribute("aria-controls")).hidden = !selected;
    }
  });
}

showCourses();

async function showCourses() {
  try {
    const { terms, resources } = organizeCourses(await new D2lClient(guelph).getCourses(), guelph);

    const showTerm = () => {
      const chosen = terms.filter((t) => termMenu.value === "all" || termMenu.value === t.key);
      courseList.replaceChildren(...chosen.flatMap((t) => t.courses).map((c) => courseItem(c, guelph)));
    };
    fillTermMenu(termMenu, terms, defaultTermKey(terms));
    termMenu.addEventListener("change", showTerm);
    showTerm();
    resourceList.replaceChildren(...resources.map((c) => courseItem(c, guelph)));

    status.hidden = true;
    content.hidden = false;
  } catch (error) {
    if (error instanceof NotLoggedInError) {
      status.replaceWith(createLoginNotice(guelph));
    } else {
      status.textContent = `Could not reach ${guelph.lmsName}.`;
    }
  }
}
