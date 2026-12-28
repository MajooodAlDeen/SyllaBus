// Guesses which item in a course's Content section is the outline.

const WORDS = /(outline|syllabus)/i;
const BEST = /course\s*[-_]?\s*(outline|syllabus)/i;
// "Lab outline" or "Essay outline template" are not the course outline.
const NOT_IT =
  /(lab|assignment|essay|project|report|lecture|seminar|tutorial|chapter|unit|week\s*\d+|presentation|proposal)\s*\d*\s*[-_:]?\s*outline|template|sample|example/i;

function score(topic) {
  if (NOT_IT.test(topic.title)) return 0;

  let points = 0;
  if (BEST.test(topic.title)) points = 10;
  else if (WORDS.test(topic.title)) points = 6;
  if (topic.modules.some((name) => WORDS.test(name) && !NOT_IT.test(name))) points += 4;

  // A PDF is the usual format, but the ending alone says nothing.
  if (points > 0 && /\.pdf($|[?#])/i.test(topic.url ?? "")) points += 2;
  return points;
}

// Things a student can actually open: the Overview file, module tabs, then topics.
export function openableItems({ overview, topics, modules }) {
  return [
    ...(overview ? [overview] : []),
    ...modules.filter((module) => !module.isHidden),
    ...topics.filter((topic) => !topic.isHidden && !topic.isBroken),
  ];
}

// A module tab named for the outline. "Course Outline" beats a looser match.
function findOutlineModule(items) {
  const named = items.filter(
    (item) => item.kind === "module" && WORDS.test(item.title) && !NOT_IT.test(item.title),
  );
  return named.find((module) => BEST.test(module.title)) ?? named[0] ?? null;
}

// The outline, or null if it is left for the user to decide.
export function findOutline(contents) {
  const items = openableItems(contents);
  const topics = items.filter((item) => item.kind === "topic");

  // A file on the Overview page is where the outline is normally posted.
  if (contents.overview) return contents.overview;

  const module = findOutlineModule(items);
  if (module) {
    // With a single item in the tab, open that item. Otherwise open the tab itself.
    const inside = topics.filter(
      (topic) => topic.modules.join("\n") === [...module.modules, module.title].join("\n"),
    );
    return inside.length === 1 && module.topicCount === 1 ? inside[0] : module;
  }

  // No such tab, so rank the items. A tie or a weak match is no answer.
  const ranked = topics
    .map((topic) => ({ topic, points: score(topic) }))
    .sort((a, b) => b.points - a.points);

  const [first, second] = ranked;
  if (!first || first.points < 6 || first.points === second?.points) return null;
  return first.topic;
}

// What a choice is saved as, for example "topic:123".
export function itemKey(item) {
  return `${item.kind}:${item.id}`;
}
