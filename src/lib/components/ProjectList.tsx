import React from "react";
import { Link } from "react-router-dom";
import { pathOf } from "../projects";
import type { ProjectEntry } from "../projects";
import { formatTime } from "../utils";

/** The index rows shared by the research and engineering pages. */
const ProjectList: React.FC<{ items: ProjectEntry[] }> = ({ items }) => (
  <ul className="entries">
    {items.map((project) => (
      <li key={project.slug}>
        <Link to={pathOf(project)} className="entry-title">
          {project.title}
        </Link>
        {project.venue && (
          <span className="entry-meta"> · {project.venue}</span>
        )}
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

export default ProjectList;
