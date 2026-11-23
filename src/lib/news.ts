/**
 * Dated updates for the home page, newest first.
 *
 * These are seeded from what is already published on this site, because those
 * are the dates I can point at. The entries worth the most to a reader are the
 * ones only I know, such as joining a lab, a submission, an internship or a
 * talk, so
 * add those here as they happen and let the older lines fall off the list.
 *
 * `href` is optional: an internal route, or an absolute URL for anything
 * off-site.
 */

export interface NewsItem {
  /** ISO date; only the month and year are shown. */
  date: string;
  text: string;
  href?: string;
}

/** How many the home page shows before the rest are dropped. */
export const NEWS_LIMIT = 5;

export const news: NewsItem[] = [
  // Held back while the experiments run; restore with the project.
  // {
  //   date: "2026-09-03",
  //   text: "Wrote up Decodability is not localization, on the gap between detecting that a reasoning trace has gone wrong and naming the step where it did.",
  //   href: "/research/tracing-math",
  // },
  {
    date: "2026-08-11",
    text: "Released a study of when sparse-autoencoder features are worth their cost over linear directions for refusal steering.",
    href: "/research/refusal-steering-using-saes",
  },
  {
    date: "2026-08-07",
    text: "Reproduced CRISP and found a flat line where the paper reports a 25-point drop.",
    href: "/blog/a_reproducibility_of_crisp",
  },
  {
    date: "2026-05-20",
    text: "Built anchora, a Go workflow engine for running small DAGs of dependent agent calls as durable jobs.",
    href: "/engineering/anchora",
  },
  {
    date: "2025-08-01",
    text: "Started the MS in Computer Science at UMass Amherst.",
  },
];
