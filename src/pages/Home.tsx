import React, { useEffect } from "react";
import { Link } from "react-router-dom";
import Seo from "../lib/components/Seo";
import { cancelIdleRun, runWhenIdle } from "../lib/idle";
import { AFFILIATION, RESEARCH_INTERESTS } from "../lib/site";
import { formatTime } from "../lib/utils";

const postModules = import.meta.glob("../posts/*.md", {
  eager: true,
  query: "?meta",
}) as Record<string, any>;

const projectModules = import.meta.glob("../projects/*.md", {
  eager: true,
  query: "?meta",
}) as Record<string, any>;

function entriesFrom(modules: Record<string, any>, limit: number) {
  return Object.entries(modules)
    .map(([path, mod]) => ({
      slug: path.split("/").pop()?.replace(".md", ""),
      ...(mod.default || mod),
    }))
    .filter((entry) => !entry.draft)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, limit);
}

const recentPosts = entriesFrom(postModules, 5);
const recentProjects = entriesFrom(projectModules, 4);

const Home: React.FC = () => {
  // The script fills #umaring with innerHTML once it loads, so the div stays
  // childless on React's side and React leaves what the script wrote alone.
  useEffect(() => {
    const handle = runWhenIdle(() => {
      if (document.getElementById("umaring_js")) return;

      const script = document.createElement("script");
      script.id = "umaring_js";
      script.src = "https://umaring.github.io/sagnikc395.js";
      script.async = true;
      document.body.appendChild(script);
    });

    return () => {
      cancelIdleRun(handle);
      document.getElementById("umaring_js")?.remove();
    };
  }, []);

  return (
    <>
      <Seo
        title="Sagnik Chatterjee"
        description="CS grad student focused on mechanistic interpretability and building AI agents."
      />

      <section className="wrap">
        <div className="intro">
          <picture>
            <source
              type="image/webp"
              srcSet="/assets/images/sagnik-260.webp 260w, /assets/images/sagnik-380.webp 380w"
              sizes="130px"
            />
            <img
              className="intro-photo"
              alt="Sagnik Chatterjee"
              src="/assets/images/sagnik-260.jpg"
              srcSet="/assets/images/sagnik-260.jpg 260w, /assets/images/sagnik-380.jpg 380w"
              sizes="130px"
              width="130"
              height="163"
              loading="eager"
              decoding="async"
              fetchPriority="high"
            />
          </picture>

          <p>
            {AFFILIATION.map((line, index) => (
              <React.Fragment key={line}>
                {index > 0 && <br />}
                {line}
              </React.Fragment>
            ))}
          </p>

          <p>
            Email:{" "}
            <a href="mailto:sagnikchatte@umass.edu">sagnikchatte@umass.edu</a>
          </p>
        </div>

        <h2>Research interests</h2>

        <p>{RESEARCH_INTERESTS}</p>

        <h2>Writing</h2>

        <ul className="entries">
          {recentPosts.map((post) => (
            <li key={post.slug}>
              <Link to={`/blog/${post.slug}`}>{post.title}</Link>
              <br />
              <span className="entry-meta small">
                {formatTime("%d %B %Y", post.date)}
              </span>
            </li>
          ))}
        </ul>

        <p>
          <Link to="/blog">All posts</Link>
        </p>

        <h2>Projects</h2>

        <ul className="entries">
          {recentProjects.map((project) => (
            <li key={project.slug}>
              <Link to={`/project/${project.slug}`}>{project.title}</Link>
              {project.date && (
                <span className="entry-meta">
                  {" "}
                  · {formatTime("%Y", project.date)}
                </span>
              )}
              {project.lead && <p className="entry-note">{project.lead}</p>}
            </li>
          ))}
        </ul>

        <p>
          <Link to="/projects">All projects</Link>
        </p>

        <h2>UMass Webring</h2>

        <div id="umaring"></div>
      </section>
    </>
  );
};

export default Home;
