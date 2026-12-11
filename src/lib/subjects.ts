/**
 * Subjects: canonical names, colours and a keyword guess from text.
 *
 * Shared by server and client. A subject is not a table: it is the
 * `subject` text of the student's chapters, normalised here so "physics",
 * "PHYSICS" and "Phy" all land in one place (docs/PRODUCT_FLOW.md).
 */

export type SubjectStyle = { color: string; soft: string; emoji: string };

const STYLES: Record<string, SubjectStyle> = {
  Physics: { color: "#4f6bed", soft: "#e4e9fd", emoji: "⚛" },
  Chemistry: { color: "#14a37f", soft: "#dcf3ec", emoji: "⚗" },
  Biology: { color: "#3f9d3a", soft: "#e2f2df", emoji: "❀" },
  Maths: { color: "#8a4fd8", soft: "#ede3fb", emoji: "∑" },
  Science: { color: "#0f9bb3", soft: "#d9f1f5", emoji: "✦" },
  English: { color: "#e0506b", soft: "#fbe3e8", emoji: "Aa" },
  Hindi: { color: "#e57a1f", soft: "#fcebd9", emoji: "अ" },
  History: { color: "#b0742a", soft: "#f6ead9", emoji: "⌛" },
  Geography: { color: "#2f8fd6", soft: "#dfeefb", emoji: "◍" },
  Civics: { color: "#6a6fd1", soft: "#e6e7f8", emoji: "⚖" },
  Economics: { color: "#c9a10e", soft: "#f8f0d0", emoji: "₹" },
  "Social science": { color: "#b0742a", soft: "#f6ead9", emoji: "◍" },
  "Computer science": { color: "#3a4a63", soft: "#e2e6ee", emoji: "</>" },
  Accounts: { color: "#2a9d8f", soft: "#dcf1ee", emoji: "₹" },
  Sanskrit: { color: "#d2691e", soft: "#f9e7d9", emoji: "ॐ" },
};

const ALIASES: Record<string, string> = {
  phy: "Physics",
  physics: "Physics",
  chem: "Chemistry",
  chemistry: "Chemistry",
  bio: "Biology",
  biology: "Biology",
  botany: "Biology",
  zoology: "Biology",
  math: "Maths",
  maths: "Maths",
  mathematics: "Maths",
  science: "Science",
  english: "English",
  hindi: "Hindi",
  history: "History",
  geography: "Geography",
  geo: "Geography",
  civics: "Civics",
  "political science": "Civics",
  economics: "Economics",
  eco: "Economics",
  sst: "Social science",
  "social science": "Social science",
  "social studies": "Social science",
  "computer science": "Computer science",
  computers: "Computer science",
  accounts: "Accounts",
  accountancy: "Accounts",
  sanskrit: "Sanskrit",
};

const FALLBACK = ["#4f6bed", "#14a37f", "#8a4fd8", "#e0506b", "#e57a1f", "#2f8fd6", "#c9a10e"];

/** "physics", "PHYSICS", "Physics — Class 9" → "Physics". Unknown names are title-cased. */
export function canonicalSubject(raw: string | null | undefined): string {
  const cleaned = (raw ?? "").replace(/[—–-].*$/, "").replace(/\s+/g, " ").trim();
  if (!cleaned) return "General";
  const known = ALIASES[cleaned.toLowerCase()];
  if (known) return known;
  return cleaned
    .toLowerCase()
    .split(" ")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ")
    .slice(0, 40);
}

export function subjectStyle(name: string): SubjectStyle {
  const known = STYLES[name];
  if (known) return known;
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  const color = FALLBACK[hash % FALLBACK.length] ?? "#4f6bed";
  return { color, soft: `${color}22`, emoji: name.charAt(0).toUpperCase() || "•" };
}

const KEYWORDS: Record<string, string[]> = {
  Physics: ["force", "motion", "velocity", "acceleration", "momentum", "newton", "energy", "current", "voltage", "resistance", "lens", "refraction", "magnetic", "gravitation", "work done", "power", "wave"],
  Chemistry: ["reaction", "acid", "base", "salt", "metal", "carbon", "compound", "element", "periodic", "molecule", "atom", "oxidation", "equation", "mole", "ion"],
  Biology: ["cell", "photosynthesis", "digestion", "respiration", "plant", "enzyme", "tissue", "organism", "heredity", "reproduction", "chlorophyll", "blood", "nutrition", "dna"],
  Maths: ["theorem", "equation", "polynomial", "triangle", "probability", "algebra", "integral", "derivative", "matrix", "trigonometry", "quadratic", "coordinate", "geometry"],
  History: ["revolt", "empire", "dynasty", "colonial", "nationalism", "movement", "british", "mughal", "independence", "war"],
  Geography: ["climate", "soil", "river", "monsoon", "agriculture", "resources", "latitude", "population", "minerals"],
  Economics: ["gdp", "demand", "supply", "market", "poverty", "income", "economy", "money", "credit"],
  English: ["poem", "poet", "chapter summary", "character", "grammar", "tense", "narrator", "prose"],
};

/** Best-guess subject from page text when the AI did not name one. Null when unsure. */
export function guessSubject(text: string): string | null {
  const lower = text.toLowerCase();
  let best: string | null = null;
  let bestScore = 0;
  for (const [subject, words] of Object.entries(KEYWORDS)) {
    const score = words.reduce((sum, word) => sum + (lower.split(word).length - 1), 0);
    if (score > bestScore) {
      best = subject;
      bestScore = score;
    }
  }
  return bestScore >= 3 ? best : null;
}
