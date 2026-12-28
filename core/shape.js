// Describes the structure of a response: field names and value types only.
// No value from the response is ever copied, so the result is safe to share.
export function describeShape(value) {
  if (value === null) return "null";
  if (Array.isArray(value)) return [mergeShapes(value.map(describeShape))];
  if (typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, child]) => [key, describeShape(child)]),
    );
  }
  return typeof value;
}

// Combine the shapes of a list's items, so a field that is sometimes null shows as "null | string".
function mergeShapes(shapes) {
  if (shapes.length === 0) return "empty";
  return shapes.reduce((a, b) => {
    if (isObject(a) && isObject(b)) {
      const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
      return Object.fromEntries(
        [...keys].map((key) => [key, mergeShapes([a[key] ?? "missing", b[key] ?? "missing"])]),
      );
    }
    if (Array.isArray(a) && Array.isArray(b)) {
      const items = [a[0], b[0]].filter((item) => item !== "empty");
      return [mergeShapes(items)];
    }
    if (typeof a === "string" && typeof b === "string") {
      return [...new Set([...a.split(" | "), ...b.split(" | ")])].sort().join(" | ");
    }
    // An object or list mixed with a plain type such as null: keep the detailed one.
    return typeof a === "string" ? b : a;
  });
}

function isObject(shape) {
  return typeof shape === "object" && !Array.isArray(shape);
}
