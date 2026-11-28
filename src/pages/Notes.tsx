import React, { useEffect, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import Seo from "../lib/components/Seo";
import { formatTime, isoDate } from "../lib/utils";
import { notes, type NoteEntry } from "../lib/notes";
import { hasNotes, hasReadingList } from "../lib/sections";

/** Groups notes by year, newest first, the way the reading list groups by month. */
function byYear(entries: NoteEntry[]): { year: string; items: NoteEntry[] }[] {
  return entries.reduce<{ year: string; items: NoteEntry[] }[]>(
    (years, note) => {
      const year = isoDate(note.date).slice(0, 4);
      const current = years.at(-1);
      if (current?.year === year) {
        current.items.push(note);
        return years;
      }
      years.push({ year, items: [note] });
      return years;
    },
    [],
  );
}

const Notes: React.FC = () => {
  const years = useMemo(() => byYear(notes), []);
  const navigate = useNavigate();

  // Nothing to show is not a page, so send it to the 404 rather than render
  // an empty heading.
  useEffect(() => {
    if (!hasNotes) navigate("/404", { replace: true });
  }, [navigate]);

  if (!hasNotes) return null;

  return (
    <>
      <Seo
        title="Sagnik Chatterjee - Notes"
        description="Notes on, and my understanding of, the papers in my reading list"
      />

      <section className="wrap">
        <h2>Notes</h2>
        <p className="muted">
          What I took away from the papers I have been reading.
        </p>

        {years.map((group) => (
          <React.Fragment key={group.year}>
            <h3 className="reading-section">{group.year}</h3>
            <ul className="entries">
              {group.items.map((note) => (
                <li key={note.slug}>
                  <Link to={`/notes/${note.slug}`} className="entry-title">
                    {note.title}
                  </Link>
                  <br />
                  <span className="entry-meta small">
                    {formatTime("%d %B %Y", note.date)}
                    {note.venue && ` · ${note.venue}`}
                  </span>
                  {note.excerpt && <p className="entry-note">{note.excerpt}</p>}
                </li>
              ))}
            </ul>
          </React.Fragment>
        ))}

        {hasReadingList && (
          <p className="section-note">
            Also here: my <Link to="/reading">reading list</Link>, where these
            papers come from.
          </p>
        )}
      </section>
    </>
  );
};

export default Notes;
