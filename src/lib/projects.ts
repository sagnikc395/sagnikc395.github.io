/**
 * Projects, split by what they are rather than by where they live.
 *
 * `kind: research` in the frontmatter marks the interpretability work, which
 * the home page renders in paper form (title, venue and year, the lead as an
 * abstract, a figure, then a row of links). Everything else is `engineering`
 * and gets one line. Both come from the same src/projects/*.md files; only the
 * presentation differs.
 */

import { isURL } from "./utils";
import type { Project } from "./types";

export type ProjectKind = "research" | "engineering" | "course";

export interface ProjectEntry extends Partial<Project> {
  slug: string;
  title: string;
  kind: ProjectKind;
  /** Where the work appeared, when it appeared anywhere. */
  venue?: string;
  /** Held back from every index until it is ready. */
  draft?: boolean;
}

const meta = import.meta.glob("../projects/*.md", {
  eager: true,
  query: "?meta",
}) as Record<string, { default?: ProjectEntry } & ProjectEntry>;

const byDateDesc = (a: ProjectEntry, b: ProjectEntry) =>
  new Date(b.date ?? 0).getTime() - new Date(a.date ?? 0).getTime();

export const projects: ProjectEntry[] = Object.entries(meta)
  .map(([path, mod]) => {
    const fields = mod.default ?? mod;
    return {
      ...fields,
      // Anything written before the split predates `kind`, and is engineering.
      kind: (["research", "course"].includes(fields.kind)
        ? fields.kind
        : "engineering") as ProjectKind,
      slug: path.split("/").pop()?.replace(/\.md$/, "") ?? path,
    };
  })
  .filter((project) => !project.draft)
  .sort(byDateDesc);

export const research: ProjectEntry[] = projects.filter(
  (project) => project.kind === "research",
);

export const engineering: ProjectEntry[] = projects.filter(
  (project) => project.kind === "engineering",
);

/** Projects built for a course. They are listed with the course write-ups. */
export const courseProjects: ProjectEntry[] = projects.filter(
  (project) => project.kind === "course",
);

/** Each section owns its own URL prefix, so a slug lives under its kind. */
export const SECTION: Record<ProjectKind, string> = {
  research: "/research",
  engineering: "/engineering",
  course: "/coursework",
};

/** Where a project's "back" link goes. Coursework has no index of its own;
    it is listed on the writing page alongside the course write-ups. */
export const INDEX_OF: Record<ProjectKind, { href: string; label: string }> = {
  research: { href: "/research", label: "research" },
  engineering: { href: "/engineering", label: "engineering" },
  course: { href: "/blog", label: "course projects" },
};

/** Where this project's page lives. */
export function pathOf(project: Pick<ProjectEntry, "kind" | "slug">): string {
  return `${SECTION[project.kind]}/${project.slug}`;
}

const kinds = new Map(projects.map((p) => [p.slug, p.kind]));

/** The kind a slug belongs to, for redirecting the old /project/:slug URLs. */
export function kindOf(slug: string | undefined): ProjectKind {
  return (slug && kinds.get(slug)) || "research";
}

/**
 * The figure shown beside a research entry. Only absolute URLs are used here:
 * a repo-relative path needs the image glob that the project page carries, and
 * the home page should not pull that bundle in.
 */
export function figureOf(project: ProjectEntry): string | undefined {
  return project.image && isURL(project.image) ? project.image : undefined;
}

/** The project's own links (repo, write-up, paper) for the link row. */
export function linksOf(project: ProjectEntry) {
  return (project.references ?? [])
    .map((reference) =>
      typeof reference === "string"
        ? { title: reference, url: reference }
        : reference,
    )
    .filter(
      (reference): reference is { title: string; url: string } =>
        Boolean(reference.url) && Boolean(reference.title),
    );
}
