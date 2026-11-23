/**
 * Whether the optional sections have anything in them.
 *
 * The reading list and the notes are both driven by content that may simply
 * not be there. Rather than link to an empty page, the nav and the cross-links
 * check here first, the build skips the route, and anyone who reaches it by
 * typing the URL gets the 404 instead of a heading with nothing under it.
 */

import readingListSource from "../../reading/READING_LIST.md?raw";
import { parseReadingList } from "./readingList";
import { notes } from "./notes";

export const hasReadingList: boolean =
  parseReadingList(readingListSource).length > 0;

export const hasNotes: boolean = notes.length > 0;
