/** Prose and links that the home page, the footer and the search index all
    need to agree on. */

export const AFFILIATION = [
  "MSCS UMass Amherst",
  "Manning College of Information and Computer Sciences",
  "University of Massachusetts Amherst",
];

export const EMAIL = "sagnikchatte@umass.edu";

export const SCHOLAR =
  "https://scholar.google.com/citations?user=B6nGdVsAAAAJ&hl=en";

export const GITHUB = "https://github.com/sagnikc395";

export const LINKEDIN = "https://www.linkedin.com/in/sagnikchatterjee3/";

export const CV = "/assets/pdf/SagnikChatterjee-Resume.pdf";

/**
 * The question first, then what I actually do about it, then where it is
 * going. A reader outside interpretability should get through the first
 * sentence without hitting a term they have to look up.
 */
export const RESEARCH_INTERESTS =
  "I want to know why a language model does what it does, in enough detail to say in advance where it will break. Most of my work is mechanistic interpretability: probing and steering what a model represents internally — circuits, features, attention patterns — and then checking whether the thing a probe can read off is really the thing the model uses. That distinction is where my recent work sits; a probe can decode that a reasoning trace has gone wrong far more reliably than it can name the step that went wrong, and the gap between the two is easy to miss if you only report the first number. I am extending this to tool-using agents, where an error is not one bad answer but a bad step that every later step builds on.";
