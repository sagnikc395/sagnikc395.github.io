import React from "react";
import { Link } from "react-router-dom";
import Seo from "../lib/components/Seo";
import { coursework, writing } from "../lib/posts";
import { courseProjects, linksOf, pathOf } from "../lib/projects";
import { hasNotes, hasReadingList } from "../lib/sections";
import { formatTime, isoDate } from "../lib/utils";

interface Row {
  key: string;
  title: string;
  href: string;
  /** Unquoted YAML dates arrive as Date objects, quoted ones as strings. */
  date?: string | Date;
  meta?: string;
  note?: string;
}

const Entries: React.FC<{ items: Row[] }> = ({ items }) => (
  <ul className="entries">
    {items.map((row) => (
      <li key={row.key}>
        <Link to={row.href} className="entry-title">
          {row.title}
        </Link>
        <br />
        <span className="entry-meta small">
          {row.date && formatTime("%d %B %Y", row.date)}
          {row.meta && `${row.date ? " · " : ""}${row.meta}`}
        </span>
        {row.note && <p className="entry-note">{row.note}</p>}
      </li>
    ))}
  </ul>
);

const postRows: Row[] = writing.map((post) => ({
  key: `post:${post.slug}`,
  title: post.title,
  href: `/blog/${post.slug}`,
  date: post.date,
  note: post.description || post.excerpt,
}));

/** A write-up a course project already links to is listed once, as the
    project, since that page carries the paper, the repo and the write-up. */
const linkedWriteUps = new Set(
  courseProjects.flatMap((project) =>
    linksOf(project)
      .map((link) => link.url)
      .filter((url) => url.startsWith("/blog/")),
  ),
);

/** Course write-ups and course projects in one list, newest first. */
const courseRows: Row[] = [
  ...coursework
    .filter((post) => !linkedWriteUps.has(`/blog/${post.slug}`))
    .map((post) => ({
      key: `post:${post.slug}`,
      title: post.title,
      href: `/blog/${post.slug}`,
      date: post.date,
      meta: post.course,
      note: post.description || post.excerpt,
    })),
  ...courseProjects.map((project) => ({
    key: `project:${project.slug}`,
    title: project.title,
    href: pathOf(project),
    date: project.date,
    meta: project.venue,
    note: project.lead,
  })),
].sort((a, b) =>
  (b.date ? isoDate(b.date) : "").localeCompare(a.date ? isoDate(a.date) : ""),
);

const Blog: React.FC = () => {
  return (
    <>
      <Seo
        title="Sagnik Chatterjee - Writing"
        description="My thoughts and writings"
      />

      <section className="wrap">
        <h2>Writing</h2>

        <Entries items={postRows} />

        {courseRows.length > 0 && (
          <>
            <h2>Course projects</h2>
            <p className="section-note">
              Work done for a course, with collaborators credited in each.
            </p>

            <Entries items={courseRows} />
          </>
        )}

        {(hasReadingList || hasNotes) && (
          <p className="section-note">
            Also here:{" "}
            {hasReadingList && <Link to="/reading-list">a reading list</Link>}
            {hasReadingList &&
              hasNotes &&
              " of the papers I am working through, and "}
            {hasNotes && <Link to="/notes">my notes</Link>}
            {hasNotes && " on them"}.
          </p>
        )}
      </section>
    </>
  );
};

export default Blog;
