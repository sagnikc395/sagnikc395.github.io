/**
 * Posts, split by whether they came out of a course.
 *
 * A `course` field in the frontmatter moves a post into the coursework list
 * and labels it with the course it was written for. Everything else is
 * ordinary writing. Both come from the same src/posts/*.md files.
 */

export interface PostEntry {
  slug: string;
  title: string;
  date: string;
  /** The course this was written for, when it was written for one. */
  course?: string;
  tags?: string[];
  description?: string;
  excerpt?: string;
  draft?: boolean;
}

const meta = import.meta.glob("../posts/*.md", {
  eager: true,
  query: "?meta",
}) as Record<string, { default?: PostEntry } & PostEntry>;

export const posts: PostEntry[] = Object.entries(meta)
  .map(([path, mod]) => ({
    ...(mod.default ?? mod),
    slug: path.split("/").pop()?.replace(/\.md$/, "") ?? path,
  }))
  .filter((post) => !post.draft)
  .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

/** Posts written on my own time. */
export const writing: PostEntry[] = posts.filter((post) => !post.course);

/** Posts that are write-ups of a course project. */
export const coursework: PostEntry[] = posts.filter((post) => post.course);
