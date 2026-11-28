/**
 * High-level chronology of Indian history used for orientation. Dates are approximate and vary by source.
 * Source (page read 2026-11-29): Wikipedia "History of India" (tertiary; check the works it cites).
 * Only the Indus Valley module is interactive; later periods are marked "coming next".
 */
export interface Period {
  id: string;
  title: string;
  dates: string;
  /** Approximate start year (negative = BCE) used only for ordering. */
  start: number;
  summary: string;
  status: "available" | "coming_next";
}

export const TIMELINE_SOURCE = { title: "History of India", publisher: "Wikipedia (tertiary)", url: "https://en.wikipedia.org/wiki/History_of_India" };

export const PERIODS: Period[] = [
  { id: "indus", title: "Indus Valley (Harappan) Civilisation", dates: "mature phase c. 2600-1900 BCE", start: -2600, summary: "Planned cities, drains, standard bricks and weights, seals with an undeciphered script.", status: "available" },
  { id: "vedic", title: "Vedic period", dates: "c. 1500-500 BCE", start: -1500, summary: "Known mainly from texts; societies, economies and early states (handled carefully with sources).", status: "coming_next" },
  { id: "maurya", title: "Mauryan Empire", dates: "c. 320-185 BCE", start: -320, summary: "A large empire; Ashoka's inscriptions are key evidence.", status: "coming_next" },
  { id: "gupta", title: "Gupta period", dates: "c. 4th-6th centuries CE (dates vary)", start: 320, summary: "Learning, mathematics, literature and art.", status: "coming_next" },
  { id: "chola", title: "Imperial Chola dynasty", dates: "848-1279 CE", start: 848, summary: "Maritime trade, administration and temple architecture.", status: "coming_next" },
  { id: "sultanate", title: "Delhi Sultanate", dates: "1206-1526", start: 1206, summary: "One of several regional and imperial powers in medieval India.", status: "coming_next" },
  { id: "vijayanagara", title: "Vijayanagara Empire", dates: "1336-1646", start: 1336, summary: "A major South Indian empire.", status: "coming_next" },
  { id: "mughal", title: "Mughal Empire", dates: "1526-1857", start: 1526, summary: "A large empire whose power declined in the 18th century.", status: "coming_next" },
  { id: "colonial", title: "Colonial period", dates: "Company rule 1757-1858; British Raj 1858-1947", start: 1757, summary: "Colonial rule, social reform movements and the freedom struggle.", status: "coming_next" },
  { id: "independence", title: "Independence and the Republic", dates: "1947 and 1950", start: 1947, summary: "Independence in August 1947; India became a republic in 1950.", status: "coming_next" },
];
