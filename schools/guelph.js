// Everything specific to the University of Guelph lives here.
// manifest.json must also list this address under host_permissions.
export const guelph = {
  name: "University of Guelph",
  lmsName: "CourseLink",
  baseUrl: "https://courselink.uoguelph.ca",

  // D2L's usual id for the "Course Offering" kind of org unit.
  courseTypeId: 3,

  // A semester tag such as F26, W26 or S26.
  termTag: /(?<![A-Za-z0-9])([WSF])(\d{2})(?![A-Za-z0-9])/i,

  // A course code such as CIS*1300. Sites without one are listed as resources.
  courseCode: /(?<![A-Za-z])[A-Z]{2,4}\s?\*?\s?\d{4}(?!\d)/,

  // Listed as resources even if they have a course code.
  resourcePatterns: [
    /(?<![a-z])co-?op(?![a-z])/i,
    /co-?operative education/i,
    /cyber\s?security (awareness|training)/i,
  ],
};
