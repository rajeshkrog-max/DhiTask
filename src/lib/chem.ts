/**
 * Chemical formula formatting, shared by the server (stored questions) and
 * the UI (Dhi's replies).
 *
 * `formatChem("6CO2 + 6H2O → C6H12O6")` → "6CO₂ + 6H₂O → C₆H₁₂O₆".
 *
 * A token is only changed when it is made entirely of real element symbols
 * and digits (so "G3P", "PS2" style labels with non-elements, "Class 12",
 * "p2" and "ATP" stay as written). A leading coefficient stays a normal digit.
 */

const ELEMENTS = new Set(
  "H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu".split(" "),
);

const SUB = "₀₁₂₃₄₅₆₇₈₉";

function subscript(digits: string): string {
  return digits.replace(/\d/g, (digit) => SUB[Number(digit)]!);
}

/** True when `body` (no leading coefficient) is a formula of real elements with at least one count. */
function isFormula(body: string): boolean {
  if (!/\d/.test(body)) return false;
  const parts = body.match(/[A-Z][a-z]?|\d+|[()]/g);
  if (!parts || parts.join("") !== body) return false;
  return parts.every((part) => /^\d+$/.test(part) || part === "(" || part === ")" || ELEMENTS.has(part));
}

export function formatChem(text: string): string {
  return text.replace(/\b(\d*)([A-Z][A-Za-z0-9()]*)\b/g, (whole, coefficient: string, body: string) => {
    if (!isFormula(body)) return whole;
    return coefficient + body.replace(/(?<=[A-Za-z)])\d+/g, subscript);
  });
}
