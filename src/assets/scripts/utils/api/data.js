import { client } from "./sanityClient";
import { getAllLandings, getAllArticles, getAllProjects, getDocumentById } from "./api";

// Build-time data access. The same collections are requested by many routes,
// endpoints and slices; keep one in-flight request per collection for the whole
// build and hand each caller its own copy so page-level mutations stay isolated.
const cache = new Map();

const cached = (key, load) => {
  if (!cache.has(key)) {
    cache.set(
      key,
      load().catch((error) => {
        cache.delete(key);
        throw error;
      })
    );
  }
  return cache.get(key).then((data) => structuredClone(data));
};

export const getLandings = () => cached("landings", () => client.fetch(getAllLandings()));

export const getArticles = () => cached("articles", () => client.fetch(getAllArticles()));

// Sort key: an explicit publication date when the document carries one
// (publishedAt / date / releaseDate), otherwise the document creation date —
// i.e. when the project case study was first published in the CMS. If neither
// is known, fall back to 0 so undated projects sink to the bottom instead of
// being guessed at.
const projectTime = (p) => {
  const raw = p?.publishedAt ?? p?.date ?? p?.releaseDate ?? p?._createdAt;
  const t = raw ? new Date(raw).getTime() : NaN;
  return Number.isNaN(t) ? 0 : t;
};

// Case studies with an introduction + content blocks are the ones with real
// details worth showcasing; used as a tie-breaker, never above recency.
const hasDetails = (p) =>
  Boolean(p?.introduction && Array.isArray(p?.content) && p.content.length > 0);

export const sortProjects = (projects) =>
  [...projects].sort((a, b) => {
    const dateDiff = projectTime(b) - projectTime(a);
    if (dateDiff !== 0) return dateDiff;
    const detailsDiff = (hasDetails(b) ? 1 : 0) - (hasDetails(a) ? 1 : 0);
    if (detailsDiff !== 0) return detailsDiff;
    const updatedDiff = new Date(b?._updatedAt || 0) - new Date(a?._updatedAt || 0);
    if (updatedDiff !== 0) return updatedDiff;
    // deterministic final tie-break so the order never flips between builds
    return String(a?.seoSlug?.current ?? "").localeCompare(String(b?.seoSlug?.current ?? ""));
  });

export const getProjects = () =>
  cached("projects", () => client.fetch(getAllProjects()).then(sortProjects));

export const getProjectById = async (id) => {
  const projects = await getProjects();
  return projects.find((project) => project?._id === id) ?? client.fetch(getDocumentById(id));
};
