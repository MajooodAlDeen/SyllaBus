const button = document.getElementById("open-dashboard");

button.addEventListener("click", () => {
  // getURL turns a path inside the extension into a chrome-extension:// address.
  chrome.tabs.create({ url: chrome.runtime.getURL("dashboard/dashboard.html") });
  window.close();
});
