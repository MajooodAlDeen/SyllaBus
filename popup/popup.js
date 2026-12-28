import { guelph } from "../schools/guelph.js";
import { D2lClient, NotLoggedInError } from "../platforms/d2l.js";
import { splitCourses } from "../core/courses.js";
import { createLoginNotice } from "../shared/login-notice.js";

const status = document.getElementById("status");
const button = document.getElementById("open-dashboard");

button.addEventListener("click", () => {
  // getURL turns a path inside the extension into a chrome-extension:// address.
  chrome.tabs.create({ url: chrome.runtime.getURL("dashboard/dashboard.html") });
  window.close();
});

showStatus();

async function showStatus() {
  try {
    const { current } = splitCourses(await new D2lClient(guelph).getCourses());
    status.textContent = `Current courses: ${current.length}`;
  } catch (error) {
    if (error instanceof NotLoggedInError) {
      status.replaceWith(createLoginNotice(guelph));
    } else {
      status.textContent = `Could not reach ${guelph.lmsName}.`;
    }
  }
}
