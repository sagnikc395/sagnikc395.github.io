import React from "react";
import { Link } from "react-router-dom";
import Seo from "../lib/components/Seo";
import { engineering, research } from "../lib/projects";
import type { ProjectEntry } from "../lib/projects";
import { SCHOLAR } from "../lib/site";
import { formatTime } from "../lib/utils";

const Entries: React.FC<{ items: ProjectEntry[] }> = ({ items }) => (
  <ul className="entries">
    {items.map((project) => (
      <li key={project.slug}>
        <Link to={`/research/${project.slug}`} className="entry-title">
          {project.title}
        </Link>
        {project.date && (
          <span className="entry-meta"> · {formatTime("%Y", project.date)}</span>
        )}
        {project.lead && <p className="entry-note">{project.lead}</p>}
        {project.topics && project.topics.length > 0 && (
          <p className="entry-meta small">{project.topics.join(", ")}</p>
        )}
      </li>
    ))}
  </ul>
);

const Projects: React.FC = () => {
  return (
    <>
      <Seo
        title="Sagnik Chatterjee - Research"
        description="Interpretability work and the software I build around it."
      />

      <section className="wrap">
        <h2>Research</h2>
        <p className="section-note">
          Interpretability work, with code and figures on each page. Also on{" "}
          <a rel="external" href={SCHOLAR}>
            Google Scholar
          </a>
          .
        </p>
        <Entries items={research} />

        <h2>Engineering</h2>
        <p className="section-note">
          Things I built because I needed them.
        </p>
        <Entries items={engineering} />
      </section>
    </>
  );
};

export default Projects;
