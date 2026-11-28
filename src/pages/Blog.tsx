import React from "react";
import { Link } from "react-router-dom";
import Seo from "../lib/components/Seo";
import { posts } from "../lib/posts";
import { formatTime } from "../lib/utils";
import { Row } from "$lib/types";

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

const postRows: Row[] = posts.map((post) => ({
  key: `post:${post.slug}`,
  title: post.title,
  href: `/blog/${post.slug}`,
  date: post.date,
  note: post.description || post.excerpt,
}));

const Blog: React.FC = () => {
  return (
    <>
      <Seo title="Sagnik Chatterjee - Blog" description="My blog posts." />

      <section className="wrap">
        <h2>Blog</h2>

        <Entries items={postRows} />
      </section>
    </>
  );
};

export default Blog;
