/**
 * Projects, split by what they are rather than by where they live.
 *
 * `kind: research` in the frontmatter marks the interpretability work, which
 * the home page renders in paper form (title, venue and year, the lead as an
 * abstract, a figure, then a row of links). Everything else is a project and
 * gets one line. Research write-ups live in src/research/*.md and projects in
 * src/projects/*.md; the folder decides which section a page belongs to.
 */

import { isURL } from "./utils";
import type { Project } from "./types";

export type ProjectKind = "research" | "projects";

export interface ProjectEntry extends Partial<Project> {
  slug: string;
  title: string;
  kind: ProjectKind;
  /** Where the work appeared, when it appeared anywhere. */
  venue?: string;
  /** Held back from every index until it is ready. */
  draft?: boolean;
}

type MetaModule = { default?: ProjectEntry } & ProjectEntry;

/** One folder per section; the folder is what decides the kind. */
const dirs: Record<ProjectKind, Record<string, MetaModule>> = {
  research: import.meta.glob("../research/*.md", {
    eager: true,
    query: "?meta",
  }) as Record<string, MetaModule>,
  projects: import.meta.glob("../projects/*.md", {
    eager: true,
    query: "?meta",
  }) as Record<string, MetaModule>,
};

const byDateDesc = (a: ProjectEntry, b: ProjectEntry) =>
  new Date(b.date ?? 0).getTime() - new Date(a.date ?? 0).getTime();

export const allProjects: ProjectEntry[] = (Object.keys(dirs) as ProjectKind[])
  .flatMap((kind) =>
    Object.entries(dirs[kind]).map(([path, mod]) => ({
      ...(mod.default ?? mod),
      kind,
      slug: path.split("/").pop()?.replace(/\.md$/, "") ?? path,
    })),
  )
  .filter((project) => !project.draft)
  .sort(byDateDesc);

export const research: ProjectEntry[] = allProjects.filter(
  (project) => project.kind === "research",
);

export const projects: ProjectEntry[] = allProjects.filter(
  (project) => project.kind === "projects",
);

/** Each section owns its own URL prefix, so a slug lives under its kind. */
export const SECTION: Record<ProjectKind, string> = {
  research: "/research",
  projects: "/projects",
};

/** The content loader that owns each kind: research has its own folder. */
export const CONTENT_OF: Record<ProjectKind, "project" | "research"> = {
  research: "research",
  projects: "project",
};

/** Where a project's "back" link goes. */
export const INDEX_OF: Record<ProjectKind, { href: string; label: string }> = {
  research: { href: "/research", label: "research" },
  projects: { href: "/projects", label: "projects" },
};

/** Where this project's page lives. */
export function pathOf(project: Pick<ProjectEntry, "kind" | "slug">): string {
  return `${SECTION[project.kind]}/${project.slug}`;
}

const kinds = new Map(allProjects.map((p) => [p.slug, p.kind]));

/** The kind a slug belongs to, for redirecting the old section URLs. */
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
