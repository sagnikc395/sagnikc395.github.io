/**
 * The date of the newest thing on the site, for the footer.
 *
 * Hardcoding this means it goes stale the first time I forget, and a stale
 * date reads worse than none at all. Deriving it from the content means it
 * only ever claims what is actually here.
 */

import { notes } from "./notes";
import { projects } from "./projects";
import { isoDate } from "./utils";

type DatedMeta = { date?: string; draft?: boolean };

const postMeta = import.meta.glob("../posts/*.md", {
  eager: true,
  query: "?meta",
}) as Record<string, { default?: DatedMeta } & DatedMeta>;

const dates: string[] = [
  ...Object.values(postMeta)
    .map((mod) => mod.default ?? mod)
    .filter((post) => !post.draft && post.date)
    .map((post) => isoDate(post.date!)),
  ...projects.filter((p) => p.date).map((p) => isoDate(p.date!)),
  ...notes.filter((n) => n.date).map((n) => isoDate(n.date)),
].filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date));

/** ISO date of the most recent entry, or undefined if there is nothing yet. */
export const lastUpdated: string | undefined = dates.length
  ? dates.reduce((latest, date) => (date > latest ? date : latest))
  : undefined;
