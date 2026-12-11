/**
 * Choices in the welcome chat and the profile page.
 *
 * Shared by the client (chips) and the server (validation), so both always
 * agree. Add an option here and it appears everywhere; stored values are the
 * plain labels, so old rows stay readable if a label is retired.
 */
export const GRADES = ["Class 8", "Class 9", "Class 10", "Class 11", "Class 12", "Dropper", "College"] as const;
export const BOARDS = ["CBSE", "ICSE", "State board", "IB / IGCSE", "University"] as const;
export const TARGET_EXAMS = ["Board exams", "JEE", "NEET", "CUET", "Olympiad", "Not sure yet"] as const;
export const SUBJECTS = [
  "Maths",
  "Physics",
  "Chemistry",
  "Biology",
  "English",
  "Hindi",
  "Social science",
  "Computer science",
  "Accounts",
  "Economics",
] as const;
export const STRUGGLES = [
  "Remembering what I read",
  "Understanding concepts",
  "Numericals and problem solving",
  "Writing long answers",
  "Finishing the syllabus",
  "Staying focused",
  "Revising on time",
  "Too much to read",
] as const;
export const SCHOOL_UNTIL = ["Till 1 pm", "Till 3 pm", "Till 5 pm", "No school, self-study"] as const;
export const EXTRA_CLASSES = ["None", "1–2 hours", "3–4 hours", "5+ hours"] as const;
export const HOMEWORK = ["Light", "Okay", "Heavy"] as const;
export const EXAM_FEELINGS = ["Calm and ready", "A little nervous", "Quite stressed", "Really scared"] as const;
export const STUDY_TIMES = [
  { id: "early_morning", label: "Early morning", hint: "Fresh mind, quiet house" },
  { id: "after_school", label: "After school", hint: "Right after a snack" },
  { id: "evening", label: "Evening", hint: "After tuition" },
  { id: "night", label: "Night", hint: "When it's calm" },
] as const;
export const FOCUS_MINUTES = [15, 25, 40] as const;
export const DAILY_MINUTES = [30, 60, 120, 180] as const;

export function minutesLabel(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hours = minutes / 60;
  return `${hours} hour${hours === 1 ? "" : "s"}${minutes >= 180 ? "+" : ""}`;
}
