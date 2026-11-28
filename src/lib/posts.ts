/**
 * Posts: everything that lives on /blog.
 *
 * Course write-ups and the paper reproductions are research entries in
 * src/projects, so there is no coursework list to split out any more.
 */

export interface PostEntry {
  slug: string;
  title: string;
  date: string;
  tags?: string[];
  description?: string;
  excerpt?: string;
  draft?: boolean;
}

const meta = import.meta.glob("../posts/*.md", {
  eager: true,
  query: "?meta",
}) as Record<string, { default?: PostEntry } & PostEntry>;

/** Posts, newest first. */
export const posts: PostEntry[] = Object.entries(meta)
  .map(([path, mod]) => ({
    ...(mod.default ?? mod),
    slug: path.split("/").pop()?.replace(/\.md$/, "") ?? path,
  }))
  .filter((post) => !post.draft)
  .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
