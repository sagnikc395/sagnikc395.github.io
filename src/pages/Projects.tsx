import React from "react";
import ProjectList from "../lib/components/ProjectList";
import Seo from "../lib/components/Seo";
import { projects } from "../lib/projects";
import { GITHUB } from "../lib/site";

const Projects: React.FC = () => {
  return (
    <>
      <Seo
        title="Sagnik Chatterjee - Projects"
        description="Infrastructure and tools I build, mostly around running and watching agents."
      />

      <section className="wrap">
        <h2>Projects</h2>
        <p className="section-note">
          some hobby projects that I made, src at {" "}
          <a rel="external" href={GITHUB}>
            GitHub
          </a>
          .
        </p>

        <ProjectList items={projects} />
      </section>
    </>
  );
};

export default Projects;
