import React from "react";
import { Routes, Route, Navigate, useParams } from "react-router-dom";
import { kindOf, pathOf } from "./lib/projects";
import Header from "./lib/components/Header";
import Footer from "./lib/components/Footer";
import Home from "./pages/Home";
import Research from "./pages/Research";
import Engineering from "./pages/Engineering";
import ProjectPage from "./pages/ProjectPage";
import Blog from "./pages/Blog";
import BlogPost from "./pages/BlogPost";
import ReadingList from "./pages/ReadingList";
import Notes from "./pages/Notes";
import NotePage from "./pages/NotePage";

// The page components are a few KB in total, so they ride in the main bundle.
// The heavy part, rendered Markdown, stays code-split via src/lib/content.ts.
/** Sends an old /project/:slug URL to whichever section now owns the slug. */
const ProjectRedirect: React.FC = () => {
  const { slug } = useParams();
  return <Navigate to={pathOf({ kind: kindOf(slug), slug: slug ?? "" })} replace />;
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
          <Route path="/engineering" element={<Engineering />} />
          <Route path="/engineering/:slug" element={<ProjectPage />} />
          <Route path="/coursework/:slug" element={<ProjectPage />} />

          {/* The section used to live at /projects. Anything already linking
              there keeps working. */}
          <Route path="/projects" element={<Navigate to="/research" replace />} />
          <Route path="/project/:slug" element={<ProjectRedirect />} />
          <Route path="/blog" element={<Blog />} />
          <Route path="/blog/:slug" element={<BlogPost />} />
          <Route path="/reading-list" element={<ReadingList />} />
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
