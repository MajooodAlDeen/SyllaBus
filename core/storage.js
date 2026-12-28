// Remembers your outline choices. They are stored by Chrome on this computer only.

// Returns { courseId: item key such as "topic:123" }.
export async function getPicks() {
  const { picks = {} } = await chrome.storage.local.get("picks");
  return picks;
}

export async function savePick(courseId, key) {
  const picks = await getPicks();
  picks[courseId] = key;
  await chrome.storage.local.set({ picks });
}
