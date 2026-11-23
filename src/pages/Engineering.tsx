import React from "react";
import { Link } from "react-router-dom";
import ProjectList from "../lib/components/ProjectList";
import Seo from "../lib/components/Seo";
import { engineering } from "../lib/projects";
import { GITHUB } from "../lib/site";

const Engineering: React.FC = () => {
  return (
    <>
      <Seo
        title="Sagnik Chatterjee - Engineering"
        description="Infrastructure and tools I build, mostly around running and watching agents."
      />

      <section className="wrap">
        <h2>Engineering</h2>
        <p className="section-note">
          Things I built because I needed them, mostly around running, serving
          and watching models. More on{" "}
          <a rel="external" href={GITHUB}>
            GitHub
          </a>
          .
        </p>

        <ProjectList items={engineering} />

        <p className="section-note">
          The research these support is under{" "}
          <Link to="/research">research</Link>.
        </p>
      </section>
    </>
  );
};

export default Engineering;
