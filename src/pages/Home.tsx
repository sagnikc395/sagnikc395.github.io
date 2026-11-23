import React, { useEffect } from "react";
import { Link } from "react-router-dom";
import Seo from "../lib/components/Seo";
import { cancelIdleRun, runWhenIdle } from "../lib/idle";
import { news, NEWS_LIMIT } from "../lib/news";
import {
  engineering,
  figureOf,
  linksOf,
  pathOf,
  research,
} from "../lib/projects";
import { AFFILIATION, EMAIL, RESEARCH_INTERESTS, SCHOLAR } from "../lib/site";
import { formatTime } from "../lib/utils";

const postModules = import.meta.glob("../posts/*.md", {
  eager: true,
  query: "?meta",
}) as Record<string, any>;

const recentPosts = Object.entries(postModules)
  .map(([path, mod]) => ({
    slug: path.split("/").pop()?.replace(".md", ""),
    ...(mod.default || mod),
  }))
  .filter((entry) => !entry.draft)
  .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
  .slice(0, 5);

const recentNews = news.slice(0, NEWS_LIMIT);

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
            Email: <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
          </p>
        </div>

        <h2>Research interests</h2>

        <p>{RESEARCH_INTERESTS}</p>

        <h2>Research</h2>

        <p className="section-note">
          Code and figures for each are on its own page. Also on{" "}
          <a rel="external" href={SCHOLAR}>
            Google Scholar
          </a>
          .
        </p>

        <ol className="research">
          {research.map((project) => {
            const figure = figureOf(project);
            const links = linksOf(project);

            return (
              <li key={project.slug}>
                <h3>
                  <Link to={pathOf(project)}>{project.title}</Link>
                </h3>

                <p className="entry-meta small">
                  {project.venue && `${project.venue} · `}
                  {project.date && formatTime("%Y", project.date)}
                </p>

                {figure && (
                  <Link
                    className="research-figure"
                    to={pathOf(project)}
                  >
                    <img
                      src={figure}
                      alt={`${project.title} — headline figure`}
                      loading="lazy"
                      decoding="async"
                    />
                  </Link>
                )}

                {project.lead && <p>{project.lead}</p>}

                {links.length > 0 && (
                  <p className="entry-meta small research-links">
                    {links.map((link, index) => (
                      <React.Fragment key={link.url}>
                        {index > 0 && " · "}
                        <a rel="external" href={link.url}>
                          {link.title}
                        </a>
                      </React.Fragment>
                    ))}
                  </p>
                )}
              </li>
            );
          })}
        </ol>

        <p>
          <Link to="/research">All research</Link>
        </p>

        {recentNews.length > 0 && (
          <>
            <h2>News</h2>

            <ul className="entries news">
              {recentNews.map((item) => (
                <li key={item.date + item.text}>
                  <span className="entry-meta small news-date">
                    {formatTime("%B %Y", item.date)}
                  </span>
                  <span>
                    {item.href ? (
                      item.href.startsWith("/") ? (
                        <Link to={item.href}>{item.text}</Link>
                      ) : (
                        <a rel="external" href={item.href}>
                          {item.text}
                        </a>
                      )
                    ) : (
                      item.text
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}

        <h2>Engineering</h2>

        <ul className="entries">
          {engineering.map((project) => (
            <li key={project.slug}>
              <Link to={pathOf(project)}>{project.title}</Link>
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
          <Link to="/engineering">All engineering</Link>
        </p>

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

        <h2>UMass Webring</h2>

        <div id="umaring"></div>
      </section>
    </>
  );
};

export default Home;
