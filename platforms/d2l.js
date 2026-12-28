// Talks to the D2L Brightspace API. Works with whichever school it is given.
import { describeShape } from "../core/shape.js";

export class NotLoggedInError extends Error {}

export class D2lClient {
  constructor(school) {
    this.school = school;
    // Notes about each response (field names and types only, never values).
    this.report = [];
    // Raw module and topic records from every table of contents, for the report only.
    this.moduleRecords = [];
    this.topicRecords = [];
  }

  // GET a path and return the parsed JSON, or throw an error saying what went wrong.
  // "label" names the request in the report, so no ids or bookmarks end up there.
  // With optional set, a 403 or 404 means "this course has none" and gives null.
  async getJson(path, label, { recordShape = true, optional = false } = {}) {
    const response = await fetch(this.school.baseUrl + path, {
      credentials: "include", // send the existing login cookies
      redirect: "manual", // a redirect here means "go and log in"
      cache: "no-store",
    });

    const contentType = response.headers.get("content-type") ?? "";
    const entry = { request: label, status: response.status, contentType };
    this.report.push(entry);

    if (optional && (response.status === 403 || response.status === 404)) return null;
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
    if (recordShape) entry.shape = describeShape(body);
    return body;
  }

  // The newest API version the server offers for a product such as "lp" or "le".
  async getLatestVersion(productCode) {
    // Asked once, then reused for every later request.
    this.versions ??= this.getJson("/d2l/api/versions/", "versions");
    const products = await this.versions;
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

  // A course's Content section: its modules (the tabs) and topics (the items in them), as flat lists.
  async getContents(courseId, label) {
    const version = await this.getLatestVersion("le");
    const body = await this.getJson(`/d2l/api/le/${version}/${courseId}/content/toc`, label, {
      recordShape: false, // too big to repeat per course, see getStructureReport
    });

    const topics = [];
    const modules = [];
    const walk = (module, path) => {
      const { Modules, Topics, ...record } = module;
      if (typeof record.Title !== "string" || !Array.isArray(Modules) || !Array.isArray(Topics)) {
        throw new Error(`${label}: a module does not have the expected structure`);
      }
      this.moduleRecords.push(record);
      modules.push({
        kind: "module",
        id: record.ModuleId,
        title: record.Title,
        modules: path, // the module names above it
        isHidden: record.IsHidden,
        topicCount: Topics.length,
      });
      const here = [...path, record.Title];

      for (const topic of Topics) {
        if (typeof topic?.Title !== "string") {
          throw new Error(`${label}: a topic does not have the expected structure`);
        }
        this.topicRecords.push(topic);
        topics.push({
          kind: "topic",
          id: topic.TopicId,
          title: topic.Title,
          modules: here, // the module names leading to it
          type: topic.TypeIdentifier, // for example "File" or "Link"
          url: topic.Url,
          isHidden: topic.IsHidden,
          isLocked: topic.IsLocked,
          isBroken: topic.IsBroken,
        });
      }
      for (const child of Modules) walk(child, here);
    };

    if (!Array.isArray(body.Modules)) {
      this.report.push({ request: label, problem: "no Modules list", shape: describeShape(body) });
      throw new Error(`${label}: the response does not have the expected structure`);
    }
    for (const module of body.Modules) walk(module, []);
    return { topics, modules };
  }

  // The Overview page at the top of Content, which some schools call "Course Outline".
  // It is not part of the table of contents. Returns an item if it has a file, else null.
  async getOverview(courseId, label) {
    const version = await this.getLatestVersion("le");
    const body = await this.getJson(`/d2l/api/le/${version}/${courseId}/overview`, label, {
      optional: true,
    });
    if (body?.HasAttachment !== true) return null;
    return { kind: "overview", id: courseId, title: "Course Outline", modules: [] };
  }

  // Download the Overview's file. Returns { blob, fileName }.
  async getOverviewFile(courseId) {
    const version = await this.getLatestVersion("le");
    const response = await fetch(
      `${this.school.baseUrl}/d2l/api/le/${version}/${courseId}/overview/attachment`,
      { credentials: "include", redirect: "manual", cache: "no-store" },
    );
    if (response.type === "opaqueredirect" || response.status === 401) {
      throw new NotLoggedInError("overview file: not logged in");
    }
    if (!response.ok) throw new Error(`overview file: the server answered ${response.status}`);

    const disposition = response.headers.get("content-disposition");
    return { blob: await response.blob(), fileName: fileNameFrom(disposition) };
  }

  // CourseLink's own page for a module (the Content page with that tab selected) or a topic.
  viewUrl(courseId, item) {
    const content = `${this.school.baseUrl}/d2l/le/content/${courseId}`;
    if (item.kind === "module") {
      return `${content}/Home?itemIdentifier=D2L.LE.Content.ContentObject.ModuleCO-${item.id}`;
    }
    return `${content}/viewContent/${item.id}/View`;
  }

  // Requests made and the fields they returned. Contains no names, ids or addresses.
  getStructureReport() {
    return {
      requests: this.report,
      tocModules: describeShape(this.moduleRecords),
      tocTopics: describeShape(this.topicRecords),
      topicTypes: countBy(this.topicRecords, (topic) => String(topic.TypeIdentifier)),
      fileEndings: countBy(this.topicRecords, (topic) => fileEnding(topic.Url)),
    };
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

function countBy(items, keyOf) {
  const counts = {};
  for (const item of items) counts[keyOf(item)] = (counts[keyOf(item)] ?? 0) + 1;
  return counts;
}

// Only well-known endings are named, so no part of a real file name can slip through.
function fileEnding(url) {
  const known = ["pdf", "doc", "docx", "ppt", "pptx", "xls", "xlsx", "html", "htm", "txt", "zip", "mp4", "png", "jpg"];
  const ending = String(url ?? "").split(/[?#]/)[0].split(".").pop().toLowerCase();
  return known.includes(ending) ? ending : "other";
}

// The file name from a header such as: attachment; filename="outline.pdf"
function fileNameFrom(disposition) {
  const encoded = disposition?.match(/filename\*=UTF-8''([^;]+)/i);
  if (encoded) return decodeURIComponent(encoded[1]);
  return disposition?.match(/filename="?([^";]+)"?/i)?.[1] ?? "course-outline";
}
