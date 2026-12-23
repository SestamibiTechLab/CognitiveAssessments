import FOURAT_DATA from "./4at.en.json";

export const FOURAT_ITEM_IDS = FOURAT_DATA.items.map((item) => item.id);
export const FOURAT_MAX_SCORE = FOURAT_DATA.items.reduce(
  (sum, item) => sum + Math.max(...item.options.map((option) => option.score)),
  0
);

// answers: { [itemId]: optionIndex }
export function getFourAtItemScore(item, answers) {
  const index = answers?.[item.id];
  return index == null ? null : item.options[index]?.score ?? null;
}

export function isFourAtComplete(answers) {
  return FOURAT_DATA.items.every((item) => getFourAtItemScore(item, answers) !== null);
}

export function calculateFourAtScore(answers) {
  return FOURAT_DATA.items.reduce((sum, item) => sum + (getFourAtItemScore(item, answers) ?? 0), 0);
}

export function getFourAtBand(score) {
  return FOURAT_DATA.bands.find((band) => score >= band.min && score <= band.max) ?? null;
}

export function getFourAtInterpretation(score) {
  const band = getFourAtBand(score);
  return band ? `${band.label} ${band.text}` : "";
}

export function getFourAtQuestionScores(answers) {
  return FOURAT_DATA.items.map((item) => ({
    label: item.heading,
    pts: getFourAtItemScore(item, answers) ?? "-",
  }));
}

export function buildFourAtResult(answers) {
  if (!isFourAtComplete(answers)) return null;
  const score = calculateFourAtScore(answers);
  return {
    assessmentType: "4AT",
    version: FOURAT_DATA.version,
    score,
    interpretation: getFourAtInterpretation(score),
    answers: { ...answers },
    createdAt: Date.now(),
  };
}
