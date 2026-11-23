import React from "react";
import { Link } from "react-router-dom";
import ProjectList from "../lib/components/ProjectList";
import Seo from "../lib/components/Seo";
import { research } from "../lib/projects";
import { SCHOLAR } from "../lib/site";

const Research: React.FC = () => {
  return (
    <>
      <Seo
        title="Sagnik Chatterjee - Research"
        description="Interpretability and reasoning work, with code and figures on each page."
      />

      <section className="wrap">
        <h2>Research</h2>
        <p className="section-note">
          Interpretability and reasoning work. Each page has the numbers, the
          figures and the code. Also on{" "}
          <a rel="external" href={SCHOLAR}>
            Google Scholar
          </a>
          .
        </p>

        <ProjectList items={research} />

        <p className="section-note">
          The tools I build around this work are under{" "}
          <Link to="/engineering">engineering</Link>.
        </p>
      </section>
    </>
  );
};

export default Research;
