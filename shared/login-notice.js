// The "please log in" box, used by both the popup and the dashboard.
export function createLoginNotice(school) {
  const notice = document.createElement("div");
  notice.className = "login-notice";
  notice.setAttribute("role", "alert");

  const title = document.createElement("strong");
  title.textContent = `You are not logged in to ${school.lmsName}`;

  const hint = document.createElement("p");
  hint.textContent = "Log in there, then come back to SyllaBus.";

  const link = document.createElement("a");
  link.href = school.baseUrl;
  link.target = "_blank";
  link.textContent = `Log in to ${school.lmsName}`;

  notice.append(title, hint, link);
  return notice;
}
