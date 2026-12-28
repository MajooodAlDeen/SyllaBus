// The outline cell of a course: a "Found" link to the outline, or a menu to choose it.
import { openableItems } from "../core/outline.js";

// outline is null when we could not tell. onPick is called with the chosen item.
// The Overview file has no page of its own, so onOpen fetches and shows it.
export function outlineAction({ contents, outline, viewUrl, onOpen, onPick }) {
  const area = document.createElement("div");
  area.className = "action";
  const choices = openableItems(contents);

  function showButton(item) {
    let view;
    if (item.kind === "overview") {
      view = document.createElement("button");
      view.type = "button";
      view.addEventListener("click", () => onOpen(item, view));
    } else {
      view = document.createElement("a");
      view.href = viewUrl(item);
      view.target = "_blank";
    }
    view.className = "view";
    view.textContent = "✓ Found";
    view.title = `Open the outline: ${item.title}`;

    const change = document.createElement("button");
    change.type = "button";
    change.className = "change";
    change.textContent = "Change";
    change.addEventListener("click", showMenu);

    area.replaceChildren(view, change);
  }

  function showMenu() {
    const menu = document.createElement("select");
    menu.setAttribute("aria-label", "Choose the course outline");
    menu.append(new Option("Choose the outline…", ""));
    choices.forEach((item, index) => {
      const name = [...item.modules, item.title].join(" › ");
      menu.append(new Option(item.kind === "module" ? `${name} (tab)` : name, index));
    });
    menu.addEventListener("change", async () => {
      const item = choices[menu.value];
      if (!item) return;
      await onPick(item);
      showButton(item);
    });
    area.replaceChildren(missing(), menu);
  }

  function missing() {
    const text = document.createElement("span");
    text.className = "missing";
    text.textContent = "Not found";
    return text;
  }

  if (outline) showButton(outline);
  else if (choices.length > 0) showMenu();
  else {
    area.append(missing());
    area.title = "Nothing in Content yet";
  }
  return area;
}
