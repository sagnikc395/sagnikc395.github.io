import React from "react";
import { Routes, Route, Navigate, useParams } from "react-router-dom";
import { kindOf, pathOf } from "./lib/projects";
import Header from "./lib/components/Header";
import Footer from "./lib/components/Footer";
import Home from "./pages/Home";
import Research from "./pages/Research";
import Projects from "./pages/Projects";
import ProjectPage from "./pages/ProjectPage";
import Blog from "./pages/Blog";
import BlogPost from "./pages/BlogPost";
import ReadingList from "./pages/ReadingList";
import Notes from "./pages/Notes";
import NotePage from "./pages/NotePage";

// The page components are a few KB in total, so they ride in the main bundle.
// The heavy part, rendered Markdown, stays code-split via src/lib/content.ts.
/**
 * Sends an old /project/:slug, /engineering/:slug or /coursework/:slug URL to
 * whichever section now owns the slug.
 */
const ProjectRedirect: React.FC = () => {
  const { slug } = useParams();
  return (
    <Navigate to={pathOf({ kind: kindOf(slug), slug: slug ?? "" })} replace />
  );
};

/** Old URLs for pages that moved into the research section or were merged into
    another research page. Both the pre-move blog URLs and the research URLs the
    merge dropped are listed. */
const moved: Record<string, string> = {
  "/blog/a_reproducibility_of_crisp": "/research/a_reproducibility_of_crisp",
  "/blog/trajectory_supervision_tool_use":
    "/research/trajectory_supervision_tool_use",
  "/blog/scope_operon_classification": "/research/operon-pair-classification",
  "/research/scope_operon_classification":
    "/research/operon-pair-classification",
  "/blog/dual_track_cot": "/research/dual-track-cot",
  "/research/dual_track_cot": "/research/dual-track-cot",
};

const App: React.FC = () => {
  return (
    <>
      <Header />
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/research" element={<Research />} />
          <Route path="/research/:slug" element={<ProjectPage />} />
          <Route path="/projects" element={<Projects />} />
          <Route path="/projects/:slug" element={<ProjectPage />} />

          {/* The section was called engineering, and before the split its
              projects lived under /project. Anything already linking there
              keeps working. */}
          <Route
            path="/engineering"
            element={<Navigate to="/projects" replace />}
          />
          <Route path="/engineering/:slug" element={<ProjectRedirect />} />
          <Route path="/project/:slug" element={<ProjectRedirect />} />
          <Route path="/coursework/:slug" element={<ProjectRedirect />} />

          <Route path="/blog" element={<Blog />} />
          <Route path="/blog/:slug" element={<BlogPost />} />
          {Object.entries(moved).map(([from, to]) => (
            <Route
              key={from}
              path={from}
              element={<Navigate to={to} replace />}
            />
          ))}

          <Route path="/reading" element={<ReadingList />} />
          {/* The page used to live at /reading-list. Anything already linking
              there keeps working. */}
          <Route
            path="/reading-list"
            element={<Navigate to="/reading" replace />}
          />
          <Route path="/notes" element={<Notes />} />
          <Route path="/notes/:slug" element={<NotePage />} />
          <Route
            path="*"
            element={
              <div className="wrap">
                <h2>404: page not found</h2>
              </div>
            }
          />
        </Routes>
      </main>
      <Footer />
    </>
  );
};

export default App;
