import IQCODE_DATA from "./iqcode-short.en.json";

// Owner decision (verified 2026-12-07): an average score at or above this value is at or above the screening cutoff.
export const IQCODE_CUTOFF = 3.38;

export const IQCODE_ITEM_IDS = IQCODE_DATA.items.map((_, index) => `iq${index + 1}`);

const MIN_RATING = IQCODE_DATA.scale[0].value;
export const IQCODE_MAX_RATING = IQCODE_DATA.scale[IQCODE_DATA.scale.length - 1].value;

const isRating = (value) => Number.isInteger(value) && value >= MIN_RATING && value <= IQCODE_MAX_RATING;

export function countIqcodeAnswered(answers) {
  return IQCODE_ITEM_IDS.filter((id) => isRating(answers?.[id])).length;
}

// All items are required: no score (null) until every item has a rating.
export function calculateIqcodeScore(answers) {
  if (countIqcodeAnswered(answers) !== IQCODE_ITEM_IDS.length) return null;
  const sum = IQCODE_ITEM_IDS.reduce((total, id) => total + answers[id], 0);
  return sum / IQCODE_ITEM_IDS.length;
}

export function getIqcodeInterpretation(score, cutoff = IQCODE_CUTOFF) {
  return score >= cutoff ? "At or above screening cutoff" : "Below screening cutoff";
}

// Possible averages are multiples of 1/16, so 3.375 exists; two decimals would round it to the cutoff value (3.38) while it is below it.
export function formatIqcodeScore(score) {
  return score.toFixed(3);
}

export function getIqcodeInstruction(now = new Date()) {
  return IQCODE_DATA.instruction.replace("{year}", String(now.getFullYear() - 10));
}

export function getIqcodeRelationshipLabel(id) {
  return IQCODE_DATA.relationships.find((relationship) => relationship.id === id)?.label ?? null;
}

export function getIqcodeScaleLabel(value) {
  return IQCODE_DATA.scale.find((option) => option.value === value)?.label ?? null;
}

export function getIqcodeQuestionScores(answers) {
  return IQCODE_ITEM_IDS.map((id, index) => ({
    label: `Item ${index + 1}`,
    pts: isRating(answers?.[id]) ? answers[id] : "-",
  }));
}

export function buildIqcodeResult(answers, informant, createdAt = Date.now()) {
  const score = calculateIqcodeScore(answers);
  if (score === null) return null;
  return {
    assessmentType: "IQCODE",
    score,
    cutoff: IQCODE_CUTOFF,
    interpretation: getIqcodeInterpretation(score),
    answers: Object.fromEntries(IQCODE_ITEM_IDS.map((id) => [id, answers[id]])),
    informant: {
      relationship: informant?.relationship ?? null,
      yearsKnown: informant?.yearsKnown ?? null,
    },
    createdAt,
  };
}
