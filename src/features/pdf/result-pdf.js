import Constants from "expo-constants";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { Alert } from "react-native";
import { AD8_ITEMS } from "../ad8/scoring";
import FOURAT_DATA from "../fourat/4at.en.json";
import { FOURAT_MAX_SCORE } from "../fourat/scoring";
import IQCODE_DATA from "../iqcode/iqcode-short.en.json";
import {
  IQCODE_CUTOFF,
  IQCODE_ITEM_IDS,
  IQCODE_MAX_RATING,
  formatIqcodeScore,
  getIqcodeRelationshipLabel,
  getIqcodeScaleLabel,
} from "../iqcode/scoring";
import { getRudasQuestionScores } from "../rudas/scoring";
import { questionScores } from "../slums/scoring";
import { FORM_LAYOUT_TYPES, buildFormHtml } from "./form-layouts";

// The PDF is built only from a stored result. It never takes a name, ID, or free-text field.
const DISCLAIMER = "Screening aid, not a diagnosis";

const AD8_RESPONSES = { yes: "Yes, A change", no: "No, No change", na: "N/A" };

const ASSESSMENTS = {
  SLUMS: {
    name: "SLUMS Mental Status Exam",
    version: "30-point scale",
    maxScore: 30,
    valueHeader: "Points",
    source: "SLUMS, Saint Louis University. Tariq SH et al., Am J Geriatr Psych 14:900-10, 2006.",
  },
  RUDAS: {
    name: "RUDAS",
    version: "30-point scale",
    maxScore: 30,
    valueHeader: "Points",
    source: "Rowland Universal Dementia Assessment Scale (RUDAS), Storey J et al., International Psychogeriatrics 16(1):13-31, 2004.",
  },
  AD8: {
    name: "AD8 Dementia Screening Interview",
    version: "8-item informant interview",
    maxScore: 8,
    valueHeader: "Response",
    source:
      "Adapted from Galvin JE et al, The AD8, a brief informant interview to detect dementia, Neurology 2005:65:559-564. Copyright 2005. The AD8 is a copyrighted instrument of the Alzheimer's Disease Research Center, Washington University, St. Louis, Missouri. All Rights Reserved.",
  },
  "4AT": {
    name: "4AT",
    version: `${FOURAT_DATA.subtitle}, ${FOURAT_DATA.version}`,
    maxScore: FOURAT_MAX_SCORE,
    valueHeader: "Score",
    source: FOURAT_DATA.attribution.join(" "),
  },
  IQCODE: {
    name: "Short IQCODE",
    version: "Short form, 16 items",
    valueHeader: "Response",
    source: "Short IQCODE, A. F. Jorm, ANU.",
  },
};

const escapeHtml = (value) =>
  String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function buildRows(result) {
  const answers = result.answers ?? {};
  switch (result.assessmentType) {
    case "AD8":
      return AD8_ITEMS.map((item) => ({
        label: item.short,
        value: AD8_RESPONSES[answers[item.id]] ?? "Not answered",
      }));
    case "IQCODE":
      return IQCODE_DATA.items.map((text, index) => {
        const rating = answers[IQCODE_ITEM_IDS[index]];
        const scaleLabel = getIqcodeScaleLabel(rating);
        return {
          label: `${index + 1}. ${text}`,
          value: scaleLabel ? `${rating} - ${scaleLabel}` : "Not answered",
        };
      });
    case "4AT":
      return FOURAT_DATA.items.map((item) => {
        const option = item.options[answers[item.id]];
        return {
          label: `${item.heading}: ${option ? option.label : "Not answered"}`,
          value: option ? String(option.score) : "-",
        };
      });
    case "RUDAS":
      return getRudasQuestionScores(answers).map(({ label, pts }) => ({ label, value: String(pts) }));
    default:
      return questionScores(answers).map(({ label, pts }) => ({ label, value: String(pts) }));
  }
}

function buildContextLines(result) {
  if (result.assessmentType === "SLUMS" && typeof result.highSchoolEducation === "boolean") {
    return [
      result.highSchoolEducation
        ? "Cutoffs applied: completed high school"
        : "Cutoffs applied: did not complete high school",
    ];
  }
  if (result.assessmentType === "4AT") {
    return [...FOURAT_DATA.bands.map((band) => `${band.label} ${band.text}`), FOURAT_DATA.notDiagnostic];
  }
  if (result.assessmentType === "IQCODE") {
    const cutoff = result.cutoff ?? IQCODE_CUTOFF;
    const lines = [`Screening cutoff: average score of ${cutoff} or higher. Higher scores indicate more decline.`];
    const relationship = getIqcodeRelationshipLabel(result.informant?.relationship);
    const years = result.informant?.yearsKnown;
    if (relationship || years != null) {
      const known = years != null ? `, known for ${years} ${years === 1 ? "year" : "years"}` : "";
      lines.push(`Informant: ${relationship ?? "relationship not recorded"}${known}`);
    }
    return lines;
  }
  return [];
}

function buildScoreLine(result, meta) {
  if (result.assessmentType === "IQCODE") {
    return `Average score: ${formatIqcodeScore(Number(result.score))} / ${IQCODE_MAX_RATING}`;
  }
  return meta.maxScore ? `Score: ${result.score} / ${meta.maxScore}` : `Score: ${result.score}`;
}

export function buildResultHtml(input) {
  // Entries saved before assessmentType existed are SLUMS results.
  const result = input.assessmentType ? input : { ...input, assessmentType: "SLUMS" };
  if (FORM_LAYOUT_TYPES.includes(result.assessmentType)) {
    return buildFormHtml(result, Constants.expoConfig?.version);
  }
  const meta = ASSESSMENTS[result.assessmentType] ?? {
    name: String(result.assessmentType),
    version: "",
    valueHeader: "Response",
    source: "",
  };
  const savedAt = new Date(result.createdAt).toLocaleString();
  const appVersion = Constants.expoConfig?.version;
  const rows = buildRows(result)
    .map(({ label, value }) => `<tr><td>${escapeHtml(label)}</td><td class="value">${escapeHtml(value)}</td></tr>`)
    .join("");
  const notes = buildContextLines(result)
    .map((line) => `<p class="note">${escapeHtml(line)}</p>`)
    .join("");
  const subtitle = [meta.version, `Saved ${savedAt}`].filter(Boolean).map(escapeHtml).join(" &middot; ");

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${escapeHtml(meta.name)}</title>
<style>
  body { font-family: -apple-system, Helvetica, Arial, sans-serif; color: #111; padding: 40px; font-size: 13px; line-height: 1.4; }
  h1 { font-size: 22px; margin: 0 0 2px; color: #1f2d5c; }
  .subtitle { color: #555; margin: 0 0 18px; }
  .score { font-size: 20px; font-weight: 700; margin: 0; }
  .interpretation { font-size: 15px; margin: 4px 0 6px; }
  .note { color: #444; margin: 2px 0; }
  table { width: 100%; border-collapse: collapse; margin-top: 18px; }
  th { text-align: left; font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; color: #555; border-bottom: 2px solid #1f2d5c; padding: 6px 8px; }
  th.value, td.value { text-align: right; white-space: nowrap; }
  td { padding: 6px 8px; border-bottom: 1px solid #ddd; vertical-align: top; }
  .footer { margin-top: 28px; padding-top: 10px; border-top: 1px solid #bbb; font-size: 11px; color: #444; }
  .footer p { margin: 3px 0; }
  .disclaimer { font-weight: 700; }
</style>
</head>
<body>
<h1>${escapeHtml(meta.name)}</h1>
<p class="subtitle">${subtitle}</p>
<p class="score">${escapeHtml(buildScoreLine(result, meta))}</p>
<p class="interpretation">${escapeHtml(result.interpretation ?? "")}</p>
${notes}
<table>
<thead><tr><th>Item</th><th class="value">${escapeHtml(meta.valueHeader)}</th></tr></thead>
<tbody>${rows}</tbody>
</table>
<div class="footer">
<p>Source: ${escapeHtml(meta.source)}</p>
<p class="disclaimer">${DISCLAIMER}</p>
<p>Generated by Cognitive Assessments${appVersion ? ` v${escapeHtml(appVersion)}` : ""}</p>
</div>
</body>
</html>`;
}

export async function shareResultPdf(result) {
  if (!(await Sharing.isAvailableAsync())) {
    Alert.alert("Sharing unavailable", "Sharing is not available on this device. Try Print instead.");
    return;
  }
  const { uri } = await Print.printToFileAsync({ html: buildResultHtml(result) });
  await Sharing.shareAsync(uri, {
    mimeType: "application/pdf",
    UTI: "com.adobe.pdf",
    dialogTitle: "Share result PDF",
  });
}

export async function printResult(result) {
  await Print.printAsync({ html: buildResultHtml(result) });
}

// Guards against double taps. It expires on its own, so a print or share call that never
// settles (seen once on Android) cannot leave the export buttons dead until the app restarts.
const BUSY_TIMEOUT_MS = 8000;
let busyUntil = 0;

async function run(action) {
  if (Date.now() < busyUntil) return;
  busyUntil = Date.now() + BUSY_TIMEOUT_MS;
  try {
    await action();
  } catch (error) {
    // Closing the print dialog rejects on iOS ("Printing did not complete"); that is not a failure.
    if (!/cancel|did not complete/i.test(String(error?.message ?? error))) {
      Alert.alert("Could not create PDF", "Something went wrong while creating the PDF. Please try again.");
    }
  } finally {
    busyUntil = 0;
  }
}

export function promptExportResult(result) {
  Alert.alert(
    "Print / Export PDF",
    "The app never fills in a name or ID. SLUMS, RUDAS and AD8 print on their official form layout with the Name, Age, ID and signature lines left blank to fill in by hand. The PDF contains only the date and time this result was saved, the score, and the item responses.",
    [
      { text: "Cancel", style: "cancel" },
      { text: "Share / Save PDF", onPress: () => run(() => shareResultPdf(result)) },
      { text: "Print", onPress: () => run(() => printResult(result)) },
    ]
  );
}
