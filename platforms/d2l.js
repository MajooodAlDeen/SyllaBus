// Talks to the D2L Brightspace API. Works with whichever school it is given.
import { describeShape } from "../core/shape.js";

export class NotLoggedInError extends Error {}

export class D2lClient {
  constructor(school) {
    this.school = school;
    // Notes about each response (field names and types only, never values).
    this.report = [];
  }

  // GET a path and return the parsed JSON, or throw an error saying what went wrong.
  // "label" names the request in the report, so no ids or bookmarks end up there.
  async getJson(path, label) {
    const response = await fetch(this.school.baseUrl + path, {
      credentials: "include", // send the existing login cookies
      redirect: "manual", // a redirect here means "go and log in"
      cache: "no-store",
    });

    const contentType = response.headers.get("content-type") ?? "";
    const entry = { request: label, status: response.status, contentType };
    this.report.push(entry);

    if (response.type === "opaqueredirect" || response.status === 401 || response.status === 403) {
      entry.problem = "not logged in (redirect, 401 or 403)";
      throw new NotLoggedInError(`${label}: not logged in`);
    }
    if (!response.ok) {
      throw new Error(`${label}: the server answered ${response.status}`);
    }
    if (!contentType.includes("json")) {
      throw new Error(`${label}: expected JSON but got "${contentType}"`);
    }

    const body = await response.json();
    entry.shape = describeShape(body);
    return body;
  }

  // The newest API version the server offers for a product such as "lp" or "le".
  async getLatestVersion(productCode) {
    const products = await this.getJson("/d2l/api/versions/", "versions");
    const product = Array.isArray(products) && products.find((p) => p.ProductCode === productCode);
    if (!product || typeof product.LatestVersion !== "string") {
      throw new Error(`versions: no usable entry for "${productCode}"`);
    }
    return product.LatestVersion;
  }

  // Every course offering you are enrolled in, past ones included.
  async getCourses() {
    const version = await this.getLatestVersion("lp");
    const courses = [];
    let bookmark = null;

    // The server sends one page at a time. The limit stops an endless loop.
    for (let page = 0; page < 50; page++) {
      const query = new URLSearchParams({ orgUnitTypeId: this.school.courseTypeId });
      if (bookmark) query.set("bookmark", bookmark);

      const body = await this.getJson(
        `/d2l/api/lp/${version}/enrollments/myenrollments/?${query}`,
        "myenrollments",
      );
      if (!Array.isArray(body.Items) || !body.PagingInfo) {
        throw new Error("myenrollments: the response does not have the expected structure");
      }

      for (const item of body.Items) courses.push(this.toCourse(item));

      if (!body.PagingInfo.HasMoreItems) return courses;
      bookmark = body.PagingInfo.Bookmark;
    }
    throw new Error("myenrollments: too many pages");
  }

  // Turn D2L's nested record into the small object the rest of the extension uses.
  toCourse(item) {
    const orgUnit = item?.OrgUnit;
    const access = item?.Access;
    if (!orgUnit || !access || typeof orgUnit.Id !== "number" || typeof orgUnit.Name !== "string") {
      throw new Error("myenrollments: a course does not have the expected structure");
    }
    return {
      id: orgUnit.Id,
      name: orgUnit.Name,
      code: orgUnit.Code ?? "",
      url: `${this.school.baseUrl}/d2l/home/${orgUnit.Id}`,
      isActive: access.IsActive,
      canAccess: access.CanAccess,
      startDate: access.StartDate, // ISO text, or null if the course has none
      endDate: access.EndDate,
    };
  }
}
