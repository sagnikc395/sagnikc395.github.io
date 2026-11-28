import React from "react";
import ProjectList from "../lib/components/ProjectList";
import Seo from "../lib/components/Seo";
import { research } from "../lib/projects";

const Research: React.FC = () => {
  return (
    <>
      <Seo
        title="Sagnik Chatterjee - Research"
        description="some research projects that I have done / doing"
      />

      <section className="wrap">
        <h2>Research</h2>
        <p className="section-note">
          Mechanistic interpretability, reasoning, and AI Safety.
          A few of these started as course projects at UMass Amherst, and one is
          a reproduction of a published unlearning method.
        </p>

        <ProjectList items={research} />
      </section>
    </>
  );
};

export default Research;
