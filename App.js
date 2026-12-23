import { Audio } from "expo-av";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState } from "react";
import { BackHandler, Linking, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { addSessionScore, clearSessionHistory, getSessionHistory } from "./src/features/history/session-store";
import { STORY_TEXT, calculateScore, getInterpretation, questionScores } from "./src/features/slums/scoring";
import { calculateRudasScore, getRudasInterpretation, getRudasQuestionScores } from "./src/features/rudas/scoring";
import { AD8_ITEMS, calculateAd8Score, getAd8Interpretation, getAd8QuestionScores } from "./src/features/ad8/scoring";
import IQCODE_DATA from "./src/features/iqcode/iqcode-short.en.json";
import {
  IQCODE_CUTOFF,
  IQCODE_ITEM_IDS,
  IQCODE_MAX_RATING,
  buildIqcodeResult,
  calculateIqcodeScore,
  countIqcodeAnswered,
  formatIqcodeScore,
  getIqcodeInstruction,
  getIqcodeInterpretation,
  getIqcodeQuestionScores,
  getIqcodeRelationshipLabel,
} from "./src/features/iqcode/scoring";
import { DELIRIUM_TOOLS, openDeliriumTool } from "./src/features/delirium/tools";
import FOURAT_DATA from "./src/features/fourat/4at.en.json";
import {
  FOURAT_MAX_SCORE,
  buildFourAtResult,
  calculateFourAtScore,
  getFourAtBand,
  getFourAtQuestionScores,
  isFourAtComplete,
} from "./src/features/fourat/scoring";
import { promptExportResult } from "./src/features/pdf/result-pdf";
import { OnboardingProvider } from "./src/features/onboarding/OnboardingContext";
import { useOnboarding } from "./src/features/onboarding/useOnboarding";
import WalkthroughCarousel from "./src/screens/WalkthroughCarousel";

function Button({ label, onPress, variant = "primary", disabled = false }) {
  return (
    <Pressable
      style={[
        styles.button,
        variant === "secondary" ? styles.buttonSecondary : styles.buttonPrimary,
        disabled && styles.buttonDisabled,
      ]}
      onPress={onPress}
      disabled={disabled}
      accessibilityState={{ disabled }}
    >
      <Text style={styles.buttonText}>{label}</Text>
    </Pressable>
  );
}

function CreditsScreen({ title = "Credits", paragraphs, reference, onBack }) {
  return (
    <ScrollView style={styles.screen} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
      <Text style={styles.title}>{title}</Text>
      {paragraphs.map((text) => (
        <Text key={text} style={styles.creditsBody}>{text}</Text>
      ))}
      {reference && (
        <Text style={styles.creditsReference}>
          {reference.before}
          <Text style={styles.creditsJournal}>{reference.journal}</Text>
          {reference.after}
        </Text>
      )}
      <Button label="Back" variant="secondary" onPress={onBack} />
    </ScrollView>
  );
}

function QuestionSection({ title, maxPoints, children }) {
  return (
    <View style={styles.questionCard}>
      <View style={styles.questionHeader}>
        <Text style={styles.questionTitle}>{title}</Text>
        {maxPoints > 0 && (
          <View style={styles.maxBadge}>
            <Text style={styles.maxBadgeText}>/{maxPoints}</Text>
          </View>
        )}
      </View>
      {children}
    </View>
  );
}

function ScoreDot({ selected, points }) {
  return (
    <View style={[styles.scoreDot, selected && styles.scoreDotSelected]}>
      <Text style={[styles.scoreDotText, selected && styles.scoreDotTextSelected]}>{points}</Text>
    </View>
  );
}

function CubeOutline() {
  const diagLine = { position: "absolute", width: 42, height: 2, backgroundColor: "#333", transform: [{ rotate: "-45deg" }] };
  return (
    <View style={{ width: 130, height: 110 }}>
      {/* Front face */}
      <View style={{ position: "absolute", left: 20, top: 40, width: 60, height: 60, borderWidth: 2, borderColor: "#333" }} />
      {/* Back face */}
      <View style={{ position: "absolute", left: 50, top: 10, width: 60, height: 60, borderWidth: 2, borderColor: "#333" }} />
      {/* Corner connectors */}
      <View style={[diagLine, { top: 24, left: 14 }]} />
      <View style={[diagLine, { top: 24, left: 74 }]} />
      <View style={[diagLine, { top: 84, left: 74 }]} />
      <View style={[diagLine, { top: 84, left: 14 }]} />
    </View>
  );
}

function TriangleOutline() {
  return (
    <View style={{ width: 116, height: 68 }}>
      <View style={{ position: "absolute", left: 20, top: 65, width: 76, height: 2, backgroundColor: "#333" }} />
      <View style={{ position: "absolute", left: 1, top: 32, width: 76, height: 2, backgroundColor: "#333", transform: [{ rotate: "-60deg" }] }} />
      <View style={{ position: "absolute", left: 39, top: 32, width: 76, height: 2, backgroundColor: "#333", transform: [{ rotate: "60deg" }] }} />
    </View>
  );
}

function AppContent({ showWalkthrough, setShowWalkthrough }) {
  const [screen, setScreen] = useState("main");
  const [highSchoolEducation, setHighSchoolEducation] = useState(true);
  const [selectedById, setSelectedById] = useState({});
  const [timerSeconds, setTimerSeconds] = useState(60);
  const [running, setRunning] = useState(false);
  const [history, setHistory] = useState([]);
  const [slumsAnimalCount, setSlumsAnimalCount] = useState(0);
  const slumsAnimalCountRef = useRef(0);
  const [shapeState, setShapeState] = useState({ square: false, triangle: false, rectangle: false });
  const [largestShape, setLargestShape] = useState("");
  const [saved, setSaved] = useState(false);
  const [expandedEntries, setExpandedEntries] = useState(new Set());
  const [returnScreen, setReturnScreen] = useState("main");
  const savedTimer = useRef(null);
  const [rudasAnswers, setRudasAnswers] = useState({});
  const [rudasAnimalCount, setRudasAnimalCount] = useState(0);
  const [rudasTimerSeconds, setRudasTimerSeconds] = useState(60);
  const [rudasTimerRunning, setRudasTimerRunning] = useState(false);
  const [ad8Answers, setAd8Answers] = useState({});
  const [fourAtAnswers, setFourAtAnswers] = useState({});
  const [iqcodeAnswers, setIqcodeAnswers] = useState({});
  const [iqcodeRelationship, setIqcodeRelationship] = useState(null);
  const [iqcodeYearsKnown, setIqcodeYearsKnown] = useState("");
  const [showCube, setShowCube] = useState(false);
  const [storyPlaying, setStoryPlaying] = useState(false);
  const storySoundRef = useRef(null);
  const [openTipsSection, setOpenTipsSection] = useState(null);

  const goHistory = (from) => { setReturnScreen(from); setScreen("history"); };

  useEffect(() => {
    getSessionHistory().then(setHistory);
  }, []);

  useEffect(() => {
    slumsAnimalCountRef.current = slumsAnimalCount;
  }, [slumsAnimalCount]);

  useEffect(() => {
    if (!running) return;
    if (timerSeconds === 0) {
      setRunning(false);
      const count = slumsAnimalCountRef.current;
      const id = count >= 15 ? "q6d" : count >= 10 ? "q6c" : count >= 5 ? "q6b" : "q6a";
      setSelectedById((prev) => ({ ...prev, q6a: false, q6b: false, q6c: false, q6d: false, [id]: true }));
      return;
    }
    const handle = setTimeout(() => setTimerSeconds((prev) => prev - 1), 1000);
    return () => clearTimeout(handle);
  }, [running, timerSeconds]);

  useEffect(() => {
    if (!rudasTimerRunning) return;
    if (rudasTimerSeconds === 0) {
      setRudasTimerRunning(false);
      return;
    }
    const handle = setTimeout(() => setRudasTimerSeconds((prev) => prev - 1), 1000);
    return () => clearTimeout(handle);
  }, [rudasTimerRunning, rudasTimerSeconds]);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const backMap = {
      home: "main",
      rudas: "main",
      moca: "main",
      ad8: "main",
      about: "main",
      privacy: "about",
      assessment: "home",
      credits: "home",
      rudas_assessment: "rudas",
      rudas_credits: "rudas",
      ad8_assessment: "ad8",
      ad8_credits: "ad8",
      iqcode: "main",
      iqcode_assessment: "iqcode",
      iqcode_credits: "iqcode",
      deliriumTools: "main",
      fourat: "deliriumTools",
      fourat_assessment: "fourat",
      fourat_credits: "fourat",
      dementiaTips: "main",
      dementiaTipsReferences: "dementiaTips",
    };
    const handler = BackHandler.addEventListener("hardwareBackPress", () => {
      if (screen === "main") return false;
      if (screen === "history") { setScreen(returnScreen); return true; }
      const dest = backMap[screen];
      if (dest) { setScreen(dest); return true; }
      return false;
    });
    return () => handler.remove();
  }, [screen, returnScreen]);

  const score = calculateScore(selectedById);
  const interpretation = getInterpretation(score, highSchoolEducation);

  const resetAssessment = () => {
    setHighSchoolEducation(true);
    setSelectedById({});
    setTimerSeconds(60);
    setRunning(false);
    setSlumsAnimalCount(0);
    setShapeState({ square: false, triangle: false, rectangle: false });
    setLargestShape("");
    setSaved(false);
    if (storySoundRef.current) {
      storySoundRef.current.stopAsync().then(() => storySoundRef.current?.unloadAsync());
      storySoundRef.current = null;
    }
    setStoryPlaying(false);
  };

  const resetRudasAssessment = () => {
    setRudasAnswers({});
    setRudasAnimalCount(0);
    setRudasTimerSeconds(60);
    setRudasTimerRunning(false);
    setSaved(false);
    setShowCube(false);
  };

  const resetAd8Assessment = () => {
    setAd8Answers({});
    setSaved(false);
  };

  const resetFourAtAssessment = () => {
    setFourAtAnswers({});
    setSaved(false);
  };

  const resetIqcodeAssessment = () => {
    setIqcodeAnswers({});
    setIqcodeRelationship(null);
    setIqcodeYearsKnown("");
    setSaved(false);
  };

  const isSelected = (id) => Boolean(selectedById[id]);
  const toggleScore = (id) => setSelectedById((prev) => ({ ...prev, [id]: !prev[id] }));

  const selectSingleChoice = (ids, selectedId) => {
    setSelectedById((prev) => {
      const next = { ...prev };
      ids.forEach((id) => { next[id] = false; });
      next[selectedId] = true;
      return next;
    });
  };

  const setRudasField = (key, val) => setRudasAnswers((prev) => ({ ...prev, [key]: val }));
  const toggleRudas = (key) => setRudasAnswers((prev) => ({ ...prev, [key]: !prev[key] }));
  const setAd8Field = (key, val) => setAd8Answers((prev) => ({ ...prev, [key]: val }));

  const handleSave = async () => {
    await addSessionScore({ assessmentType: "SLUMS", score, highSchoolEducation, interpretation, answers: selectedById, createdAt: Date.now() });
    setHistory(await getSessionHistory());
    setSaved(true);
    clearTimeout(savedTimer.current);
    savedTimer.current = setTimeout(() => setSaved(false), 3000);
  };

  const ad8HandleSave = async () => {
    const as = calculateAd8Score(ad8Answers);
    const ai = getAd8Interpretation(as);
    await addSessionScore({
      assessmentType: "AD8",
      score: as,
      interpretation: ai,
      answers: { ...ad8Answers },
      createdAt: Date.now(),
    });
    setHistory(await getSessionHistory());
    setSaved(true);
    clearTimeout(savedTimer.current);
    savedTimer.current = setTimeout(() => setSaved(false), 3000);
  };

  const fourAtHandleSave = async () => {
    const result = buildFourAtResult(fourAtAnswers);
    if (!result) return;
    await addSessionScore(result);
    setHistory(await getSessionHistory());
    setSaved(true);
    clearTimeout(savedTimer.current);
    savedTimer.current = setTimeout(() => setSaved(false), 3000);
  };

  const rudasHandleSave = async () => {
    const rs = calculateRudasScore(rudasAnswers, rudasAnimalCount);
    const ri = getRudasInterpretation(rs);
    await addSessionScore({
      assessmentType: "RUDAS",
      score: rs,
      interpretation: ri,
      answers: { ...rudasAnswers, animalCount: rudasAnimalCount },
      createdAt: Date.now(),
    });
    setHistory(await getSessionHistory());
    setSaved(true);
    clearTimeout(savedTimer.current);
    savedTimer.current = setTimeout(() => setSaved(false), 3000);
  };

  const iqcodeHandleSave = async () => {
    const result = buildIqcodeResult(iqcodeAnswers, {
      relationship: iqcodeRelationship,
      yearsKnown: iqcodeYearsKnown === "" ? null : Number(iqcodeYearsKnown),
    });
    if (!result) return;
    await addSessionScore(result);
    setHistory(await getSessionHistory());
    setSaved(true);
    clearTimeout(savedTimer.current);
    savedTimer.current = setTimeout(() => setSaved(false), 3000);
  };

  if (screen === "assessment") {
    return (
      <ScrollView key={screen} style={styles.screen} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        <Text style={styles.title}>SLUMS Mental Status Exam</Text>
        <QuestionSection title="1. What day of the week is it?" maxPoints={1}>
          <Pressable style={styles.row} onPress={() => toggleScore("q1")}>
            <Text>Correct</Text>
            <ScoreDot selected={isSelected("q1")} points={1} />
          </Pressable>
        </QuestionSection>

        <QuestionSection title="2. What is the year?" maxPoints={1}>
          <Pressable style={styles.row} onPress={() => toggleScore("q2")}>
            <Text>Correct</Text>
            <ScoreDot selected={isSelected("q2")} points={1} />
          </Pressable>
        </QuestionSection>

        <QuestionSection title="3. What state are we in?" maxPoints={1}>
          <Pressable style={styles.row} onPress={() => toggleScore("q3")}>
            <Text>Correct</Text>
            <ScoreDot selected={isSelected("q3")} points={1} />
          </Pressable>
        </QuestionSection>

        <QuestionSection
          title="4. Please remember these five objects. I will ask you what they are later."
          maxPoints={0}
        >
          <Text selectable style={styles.story}>
            Apple     Pen     Tie     House     Car
          </Text>
        </QuestionSection>

        <QuestionSection
          title="5. You have $100 and you go to the store and buy a dozen apples for $3 and a tricycle for $20."
          maxPoints={3}
        >
          <Pressable style={styles.row} onPress={() => toggleScore("q5a")}>
            <Text>How much did you spend?</Text>
            <ScoreDot selected={isSelected("q5a")} points={1} />
          </Pressable>
          <Pressable style={styles.row} onPress={() => toggleScore("q5b")}>
            <Text>How much do you have left?</Text>
            <ScoreDot selected={isSelected("q5b")} points={2} />
          </Pressable>
        </QuestionSection>

        <QuestionSection title="6. Please name as many animals as you can in one minute." maxPoints={3}>
          <Text style={styles.timerText}>Timer: {timerSeconds}s</Text>
          <Button
            label={running ? "Reset Timer" : "Start Timer"}
            variant="secondary"
            onPress={() => {
              if (running) {
                setRunning(false);
                setTimerSeconds(60);
              } else {
                setRunning(true);
              }
            }}
          />
          <View style={styles.counterRow}>
            <Pressable
              style={styles.counterBtn}
              onPress={() => setSlumsAnimalCount((c) => Math.max(0, c - 1))}
            >
              <Text style={styles.counterBtnText}>−</Text>
            </Pressable>
            <Text style={styles.counterValue}>{slumsAnimalCount} animals</Text>
            <Pressable
              style={styles.counterBtn}
              onPress={() => setSlumsAnimalCount((c) => c + 1)}
            >
              <Text style={styles.counterBtnText}>+</Text>
            </Pressable>
          </View>
          {[
            ["q6a", "0-4 animals", 0],
            ["q6b", "5-9 animals", 1],
            ["q6c", "10-14 animals", 2],
            ["q6d", "15+ animals", 3],
          ].map(([id, label, pts]) => (
            <Pressable key={id} style={styles.row} onPress={() => selectSingleChoice(["q6a", "q6b", "q6c", "q6d"], id)}>
              <Text>{label}</Text>
              <ScoreDot selected={isSelected(id)} points={pts} />
            </Pressable>
          ))}
        </QuestionSection>

        <QuestionSection
          title="7. What were the five objects I asked you to remember?"
          maxPoints={5}
        >
          <Text style={styles.cardTitle}>
            1 point for each one correct.
          </Text>
          {[
            ["q7a", "Apple"],
            ["q7b", "Pen"],
            ["q7c", "Tie"],
            ["q7d", "House"],
            ["q7e", "Car"],
          ].map(([id, label]) => (
            <Pressable key={id} style={styles.row} onPress={() => toggleScore(id)}>
              <Text>{label}</Text>
              <ScoreDot selected={isSelected(id)} points={1} />
            </Pressable>
          ))}
        </QuestionSection>

        <QuestionSection
          title="8. I am going to give you a series of numbers and I would like you to give them to me backwards."
          maxPoints={2}
        >
          <Text style={styles.mutedSmall}>Example: if I say 42, you would say 24.</Text>
          {[
            ["q8a", "87", 0],
            ["q8b", "648", 1],
            ["q8c", "8537", 1],
          ].map(([id, label, pts]) => (
            <Pressable key={id} style={styles.row} onPress={() => toggleScore(id)}>
              <Text>{label}</Text>
              <ScoreDot selected={isSelected(id)} points={pts} />
            </Pressable>
          ))}
        </QuestionSection>

        <QuestionSection
          title="9. I am going to give you a sheet of paper with a circle on it. This is a clock face. First, put the hour markers on it. Secondly, draw the time at ten minutes to eleven o'clock."
          maxPoints={4}
        >
          <Pressable style={styles.row} onPress={() => toggleScore("q9a")}>
            <Text>Hour markers okay</Text>
            <ScoreDot selected={isSelected("q9a")} points={2} />
          </Pressable>
          <Pressable style={styles.row} onPress={() => toggleScore("q9b")}>
            <Text>Time correct</Text>
            <ScoreDot selected={isSelected("q9b")} points={2} />
          </Pressable>
        </QuestionSection>

        <QuestionSection title="10. Please point to the triangle." maxPoints={2}>
          <View style={styles.shapesContainer}>
            <Pressable
              style={[styles.shapeWrapper, shapeState.square && styles.activeCard]}
              onPress={() => setShapeState((prev) => ({ square: !prev.square, triangle: false, rectangle: false }))}
            >
              <View style={styles.shapeSquare} />
            </Pressable>
            <Pressable
              style={[styles.shapeWrapper, shapeState.triangle && styles.activeCard]}
              onPress={() => setShapeState((prev) => ({ square: false, triangle: !prev.triangle, rectangle: false }))}
            >
              <TriangleOutline />
            </Pressable>
            <Pressable
              style={[styles.shapeWrapper, shapeState.rectangle && styles.activeCard]}
              onPress={() => setShapeState((prev) => ({ square: false, triangle: false, rectangle: !prev.rectangle }))}
            >
              <View style={styles.shapeRectangle} />
            </Pressable>
          </View>
          <Pressable style={styles.row} onPress={() => toggleScore("q10a")}>
            <Text>Triangle selected</Text>
            <ScoreDot selected={isSelected("q10a")} points={1} />
          </Pressable>
          <Text style={styles.cardTitle}>Which of these figures is largest?</Text>
          <View style={styles.shapesContainer}>
            <Pressable
              style={[styles.shapeWrapper, largestShape === "square" && styles.activeCard]}
              onPress={() => setLargestShape("square")}
            >
              <View style={styles.shapeSquare} />
            </Pressable>
            <Pressable
              style={[styles.shapeWrapper, largestShape === "triangle" && styles.activeCard]}
              onPress={() => setLargestShape("triangle")}
            >
              <TriangleOutline />
            </Pressable>
            <Pressable
              style={[styles.shapeWrapper, largestShape === "rectangle" && styles.activeCard]}
              onPress={() => setLargestShape("rectangle")}
            >
              <View style={styles.shapeRectangle} />
            </Pressable>
          </View>
          <Pressable style={styles.row} onPress={() => toggleScore("q10b")}>
            <Text>Largest figure answer correct</Text>
            <ScoreDot selected={isSelected("q10b")} points={1} />
          </Pressable>
        </QuestionSection>

        <QuestionSection
          title="11. I am going to tell you a story. Please listen carefully because afterwards, I'm going to ask you some questions about it."
          maxPoints={8}
        >
          <Text selectable style={styles.story}>
            {STORY_TEXT}
          </Text>
          <Button
            label={storyPlaying ? "Stop Story Audio" : "Play Story Audio"}
            onPress={async () => {
              if (storyPlaying) {
                if (storySoundRef.current) {
                  await storySoundRef.current.stopAsync();
                  await storySoundRef.current.unloadAsync();
                  storySoundRef.current = null;
                }
                setStoryPlaying(false);
              } else {
                try {
                  await Audio.setAudioModeAsync({
                    playsInSilentModeIOS: true,
                    allowsRecordingIOS: false,
                    staysActiveInBackground: false,
                  });
                  const { sound } = await Audio.Sound.createAsync(
                    require("./assets/story.wav"),
                    { shouldPlay: true, volume: 1.0 }
                  );
                  storySoundRef.current = sound;
                  setStoryPlaying(true);
                  sound.setOnPlaybackStatusUpdate((status) => {
                    if (status.didJustFinish) {
                      sound.unloadAsync();
                      storySoundRef.current = null;
                      setStoryPlaying(false);
                    }
                  });
                } catch (e) {
                  setStoryPlaying(false);
                }
              }
            }}
          />
          <Pressable style={styles.row} onPress={() => toggleScore("q11a")}>
            <Text>What was the female's name?</Text>
            <ScoreDot selected={isSelected("q11a")} points={2} />
          </Pressable>
          <Pressable style={styles.row} onPress={() => toggleScore("q11b")}>
            <Text>What work did she do?</Text>
            <ScoreDot selected={isSelected("q11b")} points={2} />
          </Pressable>
          <Pressable style={styles.row} onPress={() => toggleScore("q11c")}>
            <Text>When did she go back to work?</Text>
            <ScoreDot selected={isSelected("q11c")} points={2} />
          </Pressable>
          <Pressable style={styles.row} onPress={() => toggleScore("q11d")}>
            <Text>What state did she live in?</Text>
            <ScoreDot selected={isSelected("q11d")} points={2} />
          </Pressable>
        </QuestionSection>

        <View style={styles.questionCard}>
          <View style={[styles.row, { borderTopWidth: 0, paddingTop: 0 }]}>
            <Text>Finished High School</Text>
            <Switch value={highSchoolEducation} onValueChange={setHighSchoolEducation} />
          </View>
        </View>

        <View style={styles.resultCard}>
          <Text style={styles.bigText}>Score: {score} / 30</Text>
          <Text style={styles.cardTitle}>{interpretation}</Text>
          <Text style={styles.mutedSmall}>
            High school: 27-30 normal, 21-26 mild neurocognitive disorder, 1-20 dementia
          </Text>
          <Text style={styles.mutedSmall}>
            No high school: 25-30 normal, 20-24 mild neurocognitive disorder, 1-19 dementia
          </Text>
        </View>

        <Button label="Save Anonymous Result" onPress={handleSave} />
        {saved && <Text style={styles.savedText}>Saved!</Text>}
        <Button label="View History" variant="secondary" onPress={() => goHistory("assessment")} />
        <Button
          label="Start New Assessment"
          variant="secondary"
          onPress={() => {
            resetAssessment();
          }}
        />
        <Button label="Dementia Tips" variant="secondary" onPress={() => setScreen("dementiaTips")} />
        <Button label="Back Home" variant="secondary" onPress={() => setScreen("home")} />
      </ScrollView>
    );
  }

  if (screen === "credits") {
    return (
      <ScrollView key={screen} style={styles.screen} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        <Text style={styles.title}>Credits/Guidance</Text>
        <Text style={styles.creditsBody}>
          The Saint Louis University Mental Status exam is an assessment tool for mild cognitive impairment and dementia and was developed in partnership with the Geriatrics Research, Education and Clinical Center at the St. Louis Veterans Administration Medical Center.
        </Text>
        <Text style={styles.creditsReference}>
          SH Tariq, N Tumosa, JT Chibnall, HM Perry III, and JE Morley. The Saint Louis University Mental Status (SLUMS) Examination for detecting mild cognitive impairment and dementia is more sensitive than the Mini-Mental Status Examination (MMSE) - A pilot study. <Text style={styles.creditsJournal}>Am J Geriatr Psych</Text> 14:900-10, 2006.
        </Text>
        <Text style={styles.creditsBody}>
          For further information on how to administer the assessment, a training video, scoring process and FAQ, please refer to:
        </Text>
        <Pressable onPress={() => Linking.openURL("https://www.slu.edu/medicine/internal-medicine/geriatric-medicine/aging-successfully/mental-status-exam.php")}>
          <Text style={styles.link}>slu.edu — SLUMS mental status exam</Text>
        </Pressable>
        <Button label="Back" variant="secondary" onPress={() => setScreen("home")} />
      </ScrollView>
    );
  }

  if (screen === "rudas_assessment") {
    const boCount = ['rb1','rb2','rb3','rb4','rb5','rb6','rb7','rb8'].filter(id => rudasAnswers[id]).length;
    const rudasScore = calculateRudasScore(rudasAnswers, rudasAnimalCount);
    const rudasInterpretation = getRudasInterpretation(rudasScore);

    return (
      <ScrollView key={screen} style={styles.screen} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        <Text style={styles.title}>RUDAS Assessment</Text>

        {/* Item 1: Memory Registration (no scoring) */}
        <QuestionSection title="Item 1: Memory Registration" maxPoints={0}>
          <Text style={styles.rudasInstruction}>
            Read the following grocery list to the patient. Ask them to repeat it. Repeat up to 5 times until they can recall all items.
          </Text>
          <Text style={styles.story}>
            Tea{"\n"}Cooking Oil{"\n"}Eggs{"\n"}Soap
          </Text>
          <Text style={styles.rudasInstruction}>
            No score for this item. The list will be recalled later (Item 1R).
          </Text>
        </QuestionSection>

        {/* Item 2: Body Orientation */}
        <QuestionSection title="Item 2: Body Orientation" maxPoints={5}>
          <Text style={styles.rudasInstruction}>
            Ask the patient to perform each action. Mark correct responses. Maximum 5 points (first 5 correct count).
          </Text>
          {[
            ["rb1", "Show me your right foot"],
            ["rb2", "Show me your left hand"],
            ["rb3", "Use your right hand to touch your left shoulder"],
            ["rb4", "Use your left hand to touch your right ear"],
            ["rb5", "Which is my left knee?"],
            ["rb6", "Which is my right elbow?"],
            ["rb7", "Use your right hand to point to my left eye"],
            ["rb8", "Use your left hand to point to my left foot"],
          ].map(([id, label]) => (
            <Pressable key={id} style={styles.row} onPress={() => toggleRudas(id)}>
              <Text style={{ flex: 1, marginRight: 8 }}>{label}</Text>
              <ScoreDot selected={Boolean(rudasAnswers[id])} points={1} />
            </Pressable>
          ))}
          <Text style={styles.mutedSmall}>
            Tally: {Math.min(boCount, 5)} / 5 (from {boCount} correct)
          </Text>
        </QuestionSection>

        {/* Item 3: Praxis */}
        <QuestionSection title="Item 3: Praxis — Fist/Palm" maxPoints={2}>
          <Text style={styles.rudasInstruction}>
            "I am going to show you an action/exercise with my hands. I want you to watch me and copy what I do." Demonstrate alternating fist/palm for approximately 10 seconds.
          </Text>
          {[
            [0, "Failed"],
            [1, "Partially Adequate"],
            [2, "Normal"],
          ].map(([val, label]) => (
            <Pressable
              key={val}
              style={styles.row}
              onPress={() => setRudasField("praxis", val)}
            >
              <Text>{label}</Text>
              <ScoreDot selected={rudasAnswers.praxis === val} points={val} />
            </Pressable>
          ))}
        </QuestionSection>

        {/* Item 4: Drawing */}
        <QuestionSection title="Item 4: Drawing — Cube" maxPoints={3}>
          <Text style={styles.rudasInstruction}>
            "Please draw this picture exactly as it looks to you." Show a cube drawing. Score each criterion independently.
          </Text>
          <Button
            label={showCube ? "Hide Cube" : "Show Cube"}
            variant="secondary"
            onPress={() => setShowCube((v) => !v)}
          />
          {showCube && (
            <View style={{ alignItems: "center", paddingVertical: 12 }}>
              <CubeOutline />
            </View>
          )}
          {[
            ["rd1", "Has person drawn a picture based on a square?"],
            ["rd2", "Do all internal lines appear?"],
            ["rd3", "Do all external lines appear?"],
          ].map(([id, label]) => (
            <Pressable key={id} style={styles.row} onPress={() => toggleRudas(id)}>
              <Text style={{ flex: 1, marginRight: 8 }}>{label}</Text>
              <ScoreDot selected={Boolean(rudasAnswers[id])} points={1} />
            </Pressable>
          ))}
        </QuestionSection>

        {/* Item 5: Judgement */}
        <QuestionSection title="Item 5: Judgement — Crossing the Street" maxPoints={4}>
          <Text style={styles.rudasInstruction}>
            "You are standing on the side of a busy street. There is no pedestrian crossing and no traffic lights. Tell me what you would do to get across to the other side of the street safely."
          </Text>
          <Text style={styles.cardTitle}>Did person indicate they would look for traffic?</Text>
          {[
            [0, "No"],
            [1, "Yes (prompted)"],
            [2, "Yes (unprompted)"],
          ].map(([val, label]) => (
            <Pressable
              key={val}
              style={styles.row}
              onPress={() => setRudasField("rj1", val)}
            >
              <Text>{label}</Text>
              <ScoreDot selected={rudasAnswers.rj1 === val} points={val} />
            </Pressable>
          ))}
          <Text style={[styles.cardTitle, { marginTop: 8 }]}>Did person make any additional safety proposals?</Text>
          {[
            [0, "No"],
            [1, "Yes (prompted)"],
            [2, "Yes (unprompted)"],
          ].map(([val, label]) => (
            <Pressable
              key={val}
              style={styles.row}
              onPress={() => setRudasField("rj2", val)}
            >
              <Text>{label}</Text>
              <ScoreDot selected={rudasAnswers.rj2 === val} points={val} />
            </Pressable>
          ))}
        </QuestionSection>

        {/* Item 1R: Memory Recall */}
        <QuestionSection title="Item 1R: Memory Recall" maxPoints={8}>
          <Text style={styles.rudasInstruction}>
            "We have just arrived at the shop. Can you remember the list of groceries we need to buy?" 2 points each for unprompted recall. If no recall at all, prompt with "The first one was tea" (Tea then scores 0).
          </Text>
          {[
            ["rm1", "Tea"],
            ["rm2", "Cooking Oil"],
            ["rm3", "Eggs"],
            ["rm4", "Soap"],
          ].map(([id, label]) => (
            <Pressable key={id} style={styles.row} onPress={() => toggleRudas(id)}>
              <Text>{label}</Text>
              <ScoreDot selected={Boolean(rudasAnswers[id])} points={2} />
            </Pressable>
          ))}
        </QuestionSection>

        {/* Item 6: Language */}
        <QuestionSection title="Item 6: Language — Animal Naming" maxPoints={8}>
          <Text style={styles.rudasInstruction}>
            "I am going to time you for one minute. In that one minute, I would like you to tell me the names of as many different animals as you can."
          </Text>
          <Text style={styles.timerText}>Timer: {rudasTimerSeconds}s</Text>
          <Button
            label={rudasTimerRunning ? "Reset Timer" : "Start Timer"}
            variant="secondary"
            onPress={() => {
              if (rudasTimerRunning) {
                setRudasTimerRunning(false);
                setRudasTimerSeconds(60);
              } else {
                setRudasTimerRunning(true);
              }
            }}
          />
          <View style={styles.counterRow}>
            <Pressable
              style={styles.counterBtn}
              onPress={() => setRudasAnimalCount((c) => Math.max(0, c - 1))}
            >
              <Text style={styles.counterBtnText}>−</Text>
            </Pressable>
            <Text style={styles.counterValue}>{rudasAnimalCount} animals</Text>
            <Pressable
              style={styles.counterBtn}
              onPress={() => setRudasAnimalCount((c) => Math.min(8, c + 1))}
            >
              <Text style={styles.counterBtnText}>+</Text>
            </Pressable>
          </View>
          <Text style={styles.mutedSmall}>Score: {Math.min(rudasAnimalCount, 8)} / 8 pts</Text>
        </QuestionSection>

        {/* Score Card */}
        <View style={styles.resultCard}>
          <Text style={styles.bigText}>Score: {rudasScore} / 30</Text>
          <Text style={styles.cardTitle}>{rudasInterpretation}</Text>
          <Text style={styles.mutedSmall}>23–30: Within normal range</Text>
          <Text style={styles.mutedSmall}>≤22: Possible cognitive impairment — refer for further investigation</Text>
        </View>

        <Button label="Save Anonymous Result" onPress={rudasHandleSave} />
        {saved && <Text style={styles.savedText}>Saved!</Text>}
        <Button label="View History" variant="secondary" onPress={() => goHistory("rudas_assessment")} />
        <Button
          label="Start New Assessment"
          variant="secondary"
          onPress={() => {
            resetRudasAssessment();
          }}
        />
        <Button label="Dementia Tips" variant="secondary" onPress={() => setScreen("dementiaTips")} />
        <Button label="Back" variant="secondary" onPress={() => setScreen("rudas")} />
      </ScrollView>
    );
  }

  if (screen === "rudas_credits") {
    return (
      <ScrollView key={screen} style={styles.screen} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        <Text style={styles.title}>Credits/Guidance</Text>
        <Text style={styles.creditsBody}>
          The Rowland Universal Dementia Assessment Scale (RUDAS): A Multicultural Cognitive Assessment Scale – (Storey J, Rowland J, Basic D, Conforti D &amp; Dickson H [2004] <Text style={styles.creditsJournal}>International Psychogeriatrics</Text>, 16(1) 13-31) is a short cognitive screening instrument designed to minimise the effects of cultural learning and language diversity on the assessment of baseline cognitive performance.
        </Text>
        <Text style={styles.creditsBody}>
          For further information on how to administer and score the tool, refer to:
        </Text>
        <Pressable onPress={() => Linking.openURL("https://www.dementia.org.au/professionals/assessment-and-diagnosis-dementia/rowland-universal-dementia-assessment-scale-rudas")}>
          <Text style={styles.link}>dementia.org.au — RUDAS guidance</Text>
        </Pressable>
        <Button label="Back" variant="secondary" onPress={() => setScreen("rudas")} />
      </ScrollView>
    );
  }

  if (screen === "ad8") {
    return (
      <ScrollView key={screen} style={styles.screen} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.homeContent}>
        <Text style={styles.title}>AD8</Text>
        <Text style={styles.muted}>AD8 Dementia Screening Interview</Text>
        <Text style={styles.muted}>Anonymous mode is enabled: no PHI is stored.</Text>
        <Button label="Start Assessment" onPress={() => { resetAd8Assessment(); setScreen("ad8_assessment"); }} />
        <Button label="Credits/Guidance" variant="secondary" onPress={() => setScreen("ad8_credits")} />
        <Button label="Saved Assessments" variant="secondary" onPress={() => goHistory("ad8")} />
        <Button label="Back" variant="secondary" onPress={() => setScreen("main")} />
      </ScrollView>
    );
  }

  if (screen === "ad8_assessment") {
    const ad8Score = calculateAd8Score(ad8Answers);
    const ad8Interpretation = getAd8Interpretation(ad8Score);
    return (
      <ScrollView key={screen} style={styles.screen} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        <Text style={styles.title}>AD8 Dementia Screening</Text>
        <View style={styles.questionCard}>
          <Text style={styles.mutedSmall}>
            Remember, "Yes, a change" indicates that there has been a change in the last several years caused by cognitive (thinking and memory) problems.
          </Text>
        </View>
        {AD8_ITEMS.map((item) => (
          <QuestionSection key={item.id} title={item.text} maxPoints={0}>
            <View style={styles.ad8Row}>
              {[
                ["yes", "Yes, A change"],
                ["no", "No, No change"],
                ["na", "N/A"],
              ].map(([val, label]) => (
                <Pressable
                  key={val}
                  style={[styles.ad8Choice, ad8Answers[item.id] === val && styles.ad8ChoiceActive]}
                  onPress={() => setAd8Field(item.id, val)}
                >
                  <Text style={[styles.ad8ChoiceText, ad8Answers[item.id] === val && styles.ad8ChoiceTextActive]}>
                    {label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </QuestionSection>
        ))}

        <View style={styles.resultCard}>
          <Text style={styles.bigText}>Score: {ad8Score} / 8</Text>
          <Text style={styles.cardTitle}>{ad8Interpretation}</Text>
          <Text style={styles.mutedSmall}>0–1: Normal cognition   |   2+: Cognitive impairment likely</Text>
        </View>

        <Button label="Save Anonymous Result" onPress={ad8HandleSave} />
        {saved && <Text style={styles.savedText}>Saved!</Text>}
        <Button label="View History" variant="secondary" onPress={() => goHistory("ad8_assessment")} />
        <Button label="Start New Assessment" variant="secondary" onPress={resetAd8Assessment} />
        <Button label="Dementia Tips" variant="secondary" onPress={() => setScreen("dementiaTips")} />
        <Button label="Back" variant="secondary" onPress={() => setScreen("ad8")} />
      </ScrollView>
    );
  }

  if (screen === "ad8_credits") {
    return (
      <ScrollView key={screen} style={styles.screen} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        <Text style={styles.title}>Credits/Guidance</Text>
        <Text style={styles.creditsBody}>
          Adapted from Galvin JE et al, The AD8, a brief informant interview to detect dementia, <Text style={styles.creditsJournal}>Neurology</Text> 2005:65:559-564. Copyright 2005. The AD8 is a copyrighted instrument of the Alzheimer's Disease Research Center, Washington University, St. Louis, Missouri. All Rights Reserved.
        </Text>
        <Text style={styles.creditsBody}>
          Reprinted with permission. Copyright 2005. The Eight-item Informant Interview to Differentiate Aging and Dementia is a copyrighted instrument of Washington University, St. Louis, Missouri. All Rights Reserved.
        </Text>
        <Text style={styles.privacySection}>The AD8 Administration and Scoring Guidelines</Text>
        <Text style={styles.creditsBody}>
          A spontaneous self-correction is allowed for all responses without counting as an error. The questions are given to the respondent on a clipboard for self–administration or can be read aloud to the respondent either in person or over the phone. It is preferable to administer the AD8 to an informant, if available. If an informant is not available, the AD8 may be administered to the patient. When administered to an informant, specifically ask the respondent to rate change in the patient. When administered to the patient, specifically ask the patient to rate changes in his/her ability for each of the items, without attributing causality. If read aloud to the respondent, it is important for the clinician to carefully read the phrase as worded and give emphasis to note changes due to cognitive problems (not physical problems). There should be a one second delay between individual items. No timeframe for change is required. The final score is a sum of the number items marked "Yes, A change".{"\n\n"}A screening test in itself is insufficient to diagnose a dementing disorder. The AD8 is, however, quite sensitive to detecting early cognitive changes associated many common dementing illness including Alzheimer disease, vascular dementia, Lewy body dementia and frontotemporal dementia. Scores in the impaired range (see below) indicate a need for further assessment. Scores in the "normal" range suggest that a dementing disorder is unlikely, but a very early disease process cannot be ruled out. More advanced assessment may be warranted in cases where other objective evidence of impairment exists.{"\n\n"}Based on clinical research findings from 995 individuals included in the development and validation samples, the following cut points are provided:
        </Text>
        <Text style={styles.creditsBody}>• 0 – 1:  Normal cognition</Text>
        <Text style={styles.creditsBody}>• 2 or greater: Cognitive impairment is likely to be present</Text>
        {Platform.OS === 'android' && (
          <>
            <Text style={styles.creditsBody}>
              For a standalone AD8 app developed by Washington University St Louis, follow this link:
            </Text>
            <Pressable onPress={() => Linking.openURL("https://play.google.com/store/apps/details?id=com.appcatalyst.ad8&pcampaignid=web_share")}>
              <Text style={styles.link}>Play Store — AD8 by Washington University</Text>
            </Pressable>
          </>
        )}
        <Button label="Back" variant="secondary" onPress={() => setScreen("ad8")} />
      </ScrollView>
    );
  }

  if (screen === "iqcode") {
    return (
      <ScrollView key={screen} style={styles.screen} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.homeContent}>
        <Text style={styles.title}>Short IQCODE</Text>
        <Text style={styles.muted}>Informant Questionnaire on Cognitive Decline in the Elderly</Text>
        <Text style={styles.muted}>Anonymous mode is enabled: no PHI is stored.</Text>
        <Text style={styles.muted}>Completed by an informant (a relative, friend, or caregiver) who knows the person well.</Text>
        <Button label="Start Assessment" onPress={() => { resetIqcodeAssessment(); setScreen("iqcode_assessment"); }} />
        <Button label="Credits" variant="secondary" onPress={() => setScreen("iqcode_credits")} />
        <Button label="Saved Assessments" variant="secondary" onPress={() => goHistory("iqcode")} />
        <Button label="Back" variant="secondary" onPress={() => setScreen("main")} />
      </ScrollView>
    );
  }

  if (screen === "iqcode_assessment") {
    const answeredCount = countIqcodeAnswered(iqcodeAnswers);
    const remainingCount = IQCODE_ITEM_IDS.length - answeredCount;
    const iqcodeScore = calculateIqcodeScore(iqcodeAnswers);
    return (
      <ScrollView
        key={screen}
        style={styles.screen}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <Text style={styles.title}>Short IQCODE</Text>

        <View style={styles.questionCard}>
          <Text style={styles.cardTitle}>Informant (optional)</Text>
          <Text style={styles.mutedSmall}>Relationship to the person being assessed</Text>
          <View style={styles.chipRow}>
            {IQCODE_DATA.relationships.map(({ id, label }) => {
              const selected = iqcodeRelationship === id;
              return (
                <Pressable
                  key={id}
                  style={[styles.chip, selected && styles.chipActive]}
                  onPress={() => setIqcodeRelationship(selected ? null : id)}
                  accessibilityState={{ selected }}
                >
                  <Text style={[styles.chipText, selected && styles.chipTextActive]}>{label}</Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={styles.mutedSmall}>Years the informant has known the person</Text>
          <TextInput
            style={styles.numberInput}
            value={iqcodeYearsKnown}
            onChangeText={(text) => setIqcodeYearsKnown(text.replace(/\D/g, "").slice(0, 2))}
            keyboardType="number-pad"
            maxLength={2}
            placeholder="Years"
            placeholderTextColor="#999"
          />
        </View>

        <View style={styles.questionCard}>
          <Text style={styles.creditsBody}>{getIqcodeInstruction()}</Text>
        </View>

        <Text style={styles.cardTitle}>{IQCODE_DATA.stem}</Text>

        {IQCODE_DATA.items.map((text, index) => {
          const id = IQCODE_ITEM_IDS[index];
          return (
            <View key={id} style={styles.questionCard}>
              <Text style={styles.iqcodeItemText}>{index + 1}. {text}</Text>
              <View style={styles.iqcodeRatingRow}>
                {IQCODE_DATA.scale.map(({ value, label }) => {
                  const selected = iqcodeAnswers[id] === value;
                  return (
                    <Pressable
                      key={value}
                      style={[styles.iqcodeChoice, selected && styles.iqcodeChoiceActive]}
                      onPress={() => setIqcodeAnswers((prev) => ({ ...prev, [id]: value }))}
                      accessibilityLabel={`${value}, ${label}`}
                      accessibilityState={{ selected }}
                    >
                      <Text style={[styles.iqcodeChoiceNumber, selected && styles.iqcodeChoiceTextActive]}>{value}</Text>
                      <Text style={[styles.iqcodeChoiceLabel, selected && styles.iqcodeChoiceTextActive]}>{label}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          );
        })}

        <View style={styles.resultCard}>
          {iqcodeScore === null ? (
            <>
              <Text style={styles.cardTitle}>{remainingCount} of {IQCODE_ITEM_IDS.length} items remaining</Text>
              <Text style={styles.mutedSmall}>
                All {IQCODE_ITEM_IDS.length} items are required to calculate the score and save the result.
              </Text>
            </>
          ) : (
            <>
              <Text style={styles.bigText}>Average: {formatIqcodeScore(iqcodeScore)} / {IQCODE_MAX_RATING}</Text>
              <Text style={styles.cardTitle}>{getIqcodeInterpretation(iqcodeScore)}</Text>
              <Text style={styles.mutedSmall}>
                Screening cutoff: average of {IQCODE_CUTOFF} or higher. Higher scores indicate more decline.
              </Text>
            </>
          )}
        </View>

        <Button label="Save Anonymous Result" onPress={iqcodeHandleSave} disabled={iqcodeScore === null} />
        {saved && <Text style={styles.savedText}>Saved!</Text>}
        <Button label="View History" variant="secondary" onPress={() => goHistory("iqcode_assessment")} />
        <Button label="Start New Assessment" variant="secondary" onPress={resetIqcodeAssessment} />
        <Button label="Dementia Tips" variant="secondary" onPress={() => setScreen("dementiaTips")} />
        <Button label="Back" variant="secondary" onPress={() => setScreen("iqcode")} />
      </ScrollView>
    );
  }

  if (screen === "iqcode_credits") {
    return <CreditsScreen {...IQCODE_DATA.credits} onBack={() => setScreen("iqcode")} />;
  }

  if (screen === "history") {
    return (
      <ScrollView key={screen} style={styles.screen} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        <Text style={styles.title}>Saved Assessments</Text>
        <Text>No names stored.</Text>
        {history.length === 0 ? (
          <Text style={styles.muted}>No saved entries yet.</Text>
        ) : (
          history.map((entry, index) => {
            const key = `${entry.createdAt}-${index}`;
            const expanded = expandedEntries.has(key);
            const toggle = () => setExpandedEntries((prev) => {
              const next = new Set(prev);
              expanded ? next.delete(key) : next.add(key);
              return next;
            });
            return (
              <Pressable style={styles.card} key={key} onPress={toggle}>
                <View style={styles.historyRow}>
                  <Text style={styles.cardTitle}>
                    {entry.assessmentType === "IQCODE"
                      ? `Average: ${formatIqcodeScore(entry.score)} / ${IQCODE_MAX_RATING}`
                      : `Score: ${entry.score} / ${entry.assessmentType === "AD8" ? 8 : entry.assessmentType === "4AT" ? FOURAT_MAX_SCORE : 30}`}
                  </Text>
                  <Text style={styles.mutedSmall}>{expanded ? "▲" : "▼"}</Text>
                </View>
                {entry.assessmentType && <Text style={styles.mutedSmall}>{entry.assessmentType}</Text>}
                <Text>{entry.interpretation}</Text>
                <Text style={styles.mutedSmall}>{new Date(entry.createdAt).toLocaleString()}</Text>
                {expanded && (
                  <>
                    <View style={styles.historyDivider} />
                    {(entry.assessmentType === "RUDAS"
                      ? getRudasQuestionScores(entry.answers)
                      : entry.assessmentType === "AD8"
                        ? getAd8QuestionScores(entry.answers)
                        : entry.assessmentType === "IQCODE"
                          ? getIqcodeQuestionScores(entry.answers)
                          : entry.assessmentType === "4AT"
                            ? getFourAtQuestionScores(entry.answers)
                            : questionScores(entry.answers)
                    ).map(({ label, pts }) => (
                      <View key={label} style={styles.historyRow}>
                        <Text style={styles.mutedSmall}>{label}</Text>
                        <Text style={styles.mutedSmall}>{pts}</Text>
                      </View>
                    ))}
                    {entry.assessmentType === "IQCODE" && entry.informant && (
                      <Text style={styles.mutedSmall}>
                        Informant: {getIqcodeRelationshipLabel(entry.informant.relationship) ?? "relationship not recorded"}
                        {entry.informant.yearsKnown != null ? `, known ${entry.informant.yearsKnown} years` : ""}
                      </Text>
                    )}
                    <Button label="Print / Export PDF" variant="secondary" onPress={() => promptExportResult(entry)} />
                  </>
                )}
              </Pressable>
            );
          })
        )}
        <Button
          label="Clear History"
          variant="secondary"
          onPress={async () => {
            await clearSessionHistory();
            setHistory([]);
          }}
        />
        {returnScreen !== "main" && (
          <Button label="Return to Assessment" variant="secondary" onPress={() => setScreen(returnScreen)} />
        )}
        <Button label="Back Home" onPress={() => setScreen("main")} />
      </ScrollView>
    );
  }

  if (screen === "home") {
    return (
      <ScrollView key={screen} style={styles.screen} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.homeContent}>
        <Text style={styles.title}>SLUMS Mental Status Exam</Text>
        <Text style={styles.muted}>Anonymous mode is enabled: no PHI is stored.</Text>
        <Button label="Start Assessment" onPress={() => { resetAssessment(); setScreen("assessment"); }} />
        <Button label="Credits/Guidance" variant="secondary" onPress={() => setScreen("credits")} />
        <Button label="Saved Assessments" variant="secondary" onPress={() => goHistory("home")} />
        <Button label="Back" variant="secondary" onPress={() => setScreen("main")} />
        <StatusBar style="auto" />
      </ScrollView>
    );
  }

  if (screen === "rudas") {
    return (
      <ScrollView key={screen} style={styles.screen} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.homeContent}>
        <Text style={styles.title}>RUDAS</Text>
        <Text style={styles.muted}>Rowland Universal Dementia Assessment Scale</Text>
        <Text style={styles.muted}>Anonymous mode is enabled: no PHI is stored.</Text>
        <Button label="Start Assessment" onPress={() => { resetRudasAssessment(); setScreen("rudas_assessment"); }} />
        <Button label="Credits/Guidance" variant="secondary" onPress={() => setScreen("rudas_credits")} />
        <Button label="Saved Assessments" variant="secondary" onPress={() => goHistory("rudas")} />
        <Button label="Back" variant="secondary" onPress={() => setScreen("main")} />
      </ScrollView>
    );
  }

  if (screen === "about") {
    return (
      <ScrollView key={screen} style={styles.screen} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.homeContent}>
        <Text style={styles.title}>About/Donate</Text>
        <Text style={styles.creditsBody}>
          Cognitive Assessments is a free tool for clinicians and caregivers to administer validated cognitive screening assessments. No personal health information is stored.
        </Text>
        <Pressable onPress={() => Linking.openURL("https://ko-fi.com/sestamibitechlab")}>
          <Text style={styles.link}>Donate/Feedback</Text>
        </Pressable>
        <Pressable onPress={() => Linking.openURL(Platform.OS === 'ios' ? "https://apps.apple.com/app/id6776948414" : "https://play.google.com/store/apps/details?id=com.sestamibitechlab.slums")}>
          <Text style={styles.link}>{Platform.OS === 'ios' ? 'Rate & Review on App Store' : 'Rate & Review on Play Store'}</Text>
        </Pressable>
        <Pressable onPress={() => setScreen("privacy")}>
          <Text style={styles.link}>Privacy Policy</Text>
        </Pressable>
        <Button label="Back" variant="secondary" onPress={() => setScreen("main")} />
      </ScrollView>
    );
  }

  if (screen === "privacy") {
    return (
      <ScrollView key={screen} style={styles.screen} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        <Text style={styles.title}>Privacy Policy</Text>
        <Text style={styles.mutedSmall}>Last updated: December 22, 2026</Text>

        <Text style={styles.privacySection}>For Reference Only — Not a Medical Device</Text>
        <Text style={styles.creditsBody}>
          This app is intended solely as a reference aid and scoring tool. It does not provide medical diagnoses, clinical recommendations, or treatment plans. Scores and interpretations are screening results only and must not be used as the sole basis for any clinical decision. Always consult a licensed healthcare provider for diagnosis and treatment.
        </Text>

        <Text style={styles.privacySection}>Data We Do Not Collect</Text>
        <Text style={styles.creditsBody}>
          We do not access, collect, use, transmit, or share any personal or sensitive information, including name, date of birth, protected health information, health or fitness data, location, device identifiers, or any other identifying information. No data is ever transmitted to any server, third party, or external service.
        </Text>

        <Text style={styles.privacySection}>Local Storage (Saved Assessments)</Text>
        <Text style={styles.creditsBody}>
          Saved assessments are optional and are stored exclusively on your device. They contain no patient name, identifier, or personally identifying information, are never transmitted off the device, and can be deleted at any time using "Clear History."
        </Text>

        <Text style={styles.privacySection}>Permissions</Text>
        <Text style={styles.creditsBody}>
          The app does not request any dangerous or runtime permissions. The Android app declares no microphone (RECORD_AUDIO) permission. The system capabilities it uses are: audio playback of a bundled recording of the SLUMS story (the app never records audio or accesses the microphone); the device's share sheet and print dialog, to export or print a result as a PDF when you choose to; and an in-app web browser, to open the external Delirium Tools links and the official 4AT website.
        </Text>

        <Text style={styles.privacySection}>PDF Export Contains No Identifiable Information From the App</Text>
        <Text style={styles.creditsBody}>
          An exported or printed PDF never contains a name, ID, date of birth, or any other personally identifying information entered by the app, and the app has no field for entering one. SLUMS, RUDAS and AD8 results print on a layout that follows the official paper form; the form's Name, Age, Patient ID, CS ID and clinician signature lines are printed blank so they can be filled in by hand after printing, and only the date and time the result was saved are filled in. Every PDF contains only the assessment name, the date and time the result was saved, the score and interpretation, the responses entered in the assessment (for the Short IQCODE this includes the informant's relationship category and years known), and the instrument's source and copyright notice, a disclaimer, and the app name and version. The PDF is created on your device and is never uploaded or transmitted by the app. Once you share or print it, the file goes only where you send it, and anything written on a printed copy is outside the app.
        </Text>

        <Text style={styles.privacySection}>External Links</Text>
        <Text style={styles.creditsBody}>
          The Delirium Tools page opens third-party websites in an in-app browser. The 4AT can also be completed inside the app; its results are saved and exported like any other assessment, and the 4AT website is opened only when you tap its link. The app sends those sites no assessment results or personal information. As with any web page, a site you visit can see standard connection information such as your IP address, and is governed by its own privacy policy.
        </Text>

        <Text style={styles.privacySection}>Medical Literature</Text>
        <Text style={styles.creditsBody}>
          All assessment content is derived exclusively from peer-reviewed medical literature and validated clinical instruments. Relevant references are available in the Credits section of each assessment. The 4AT is reproduced with its wording and scoring unchanged under the Creative Commons Attribution 4.0 licence; the AD8 is reprinted with permission of Washington University.
        </Text>

        <Text style={styles.privacySection}>Full Policy</Text>
        <Text style={styles.creditsBody}>
          The complete privacy policy is available at the link below.
        </Text>
        <Pressable onPress={() => Linking.openURL("https://sestamibitechlab.github.io/CognitiveAssessments/privacy-policy.html")}>
          <Text style={styles.link}>View full privacy policy</Text>
        </Pressable>

        <Button label="Back" variant="secondary" onPress={() => setScreen("about")} />
      </ScrollView>
    );
  }

  if (screen === "moca") {
    return (
      <ScrollView key={screen} style={styles.screen} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.homeContent}>
        <Text style={styles.title}>MoCA</Text>
        <Text style={styles.muted}>Montreal Cognitive Assessment</Text>
        <Text style={styles.creditsBody}>
          The MoCA test and instructions are only to be accessed through the MoCA website due to copyright.
        </Text>
        <Pressable onPress={() => Linking.openURL("https://mocacognition.com/paper")}>
          <Text style={styles.link}>mocacognition.com/paper</Text>
        </Pressable>
        <Button label="Back" variant="secondary" onPress={() => setScreen("main")} />
      </ScrollView>
    );
  }

  if (screen === "fourat") {
    return (
      <ScrollView key={screen} style={styles.screen} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.homeContent}>
        <Text style={styles.title}>{FOURAT_DATA.name}</Text>
        <Text style={styles.muted}>{FOURAT_DATA.subtitle}</Text>
        <Text style={styles.muted}>Anonymous mode is enabled: no PHI is stored.</Text>
        <Button label="Start Assessment" onPress={() => { resetFourAtAssessment(); setScreen("fourat_assessment"); }} />
        <Button label="Guidance/Credits" variant="secondary" onPress={() => setScreen("fourat_credits")} />
        <Button label="Saved Assessments" variant="secondary" onPress={() => goHistory("fourat")} />
        <Button label="Back" variant="secondary" onPress={() => setScreen("deliriumTools")} />
      </ScrollView>
    );
  }

  if (screen === "fourat_assessment") {
    const complete = isFourAtComplete(fourAtAnswers);
    const total = calculateFourAtScore(fourAtAnswers);
    const band = complete ? getFourAtBand(total) : null;
    return (
      <ScrollView key={screen} style={styles.screen} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        <Text style={styles.title}>{FOURAT_DATA.name}</Text>
        <Text style={styles.mutedSmall}>{FOURAT_DATA.subtitle}</Text>
        {FOURAT_DATA.items.map((item) => (
          <View key={item.id} style={styles.questionCard}>
            <Text style={styles.cardTitle}>{item.heading}</Text>
            {item.instructions.map((line) => (
              <Text key={line} style={styles.creditsBody}>{line}</Text>
            ))}
            {item.optionsLabel && <Text style={styles.mutedSmall}>{item.optionsLabel}</Text>}
            {item.options.map((option, index) => {
              const active = fourAtAnswers[item.id] === index;
              return (
                <Pressable
                  key={option.label}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  style={[styles.ad8Choice, styles.fourAtChoice, active && styles.ad8ChoiceActive]}
                  onPress={() => setFourAtAnswers((prev) => ({ ...prev, [item.id]: index }))}
                >
                  <Text style={[styles.ad8ChoiceText, styles.fourAtChoiceText, active && styles.ad8ChoiceTextActive]}>{option.label}</Text>
                  <Text style={[styles.ad8ChoiceText, active && styles.ad8ChoiceTextActive]}>{option.score}</Text>
                </Pressable>
              );
            })}
          </View>
        ))}

        <View style={styles.resultCard}>
          <Text style={styles.bigText}>
            {FOURAT_DATA.scoreLabel}: {complete ? total : "–"} / {FOURAT_MAX_SCORE}
          </Text>
          {band ? (
            <Text style={styles.cardTitle}>{band.label} {band.text}</Text>
          ) : (
            <Text style={styles.mutedSmall}>Rate all four items to see the score.</Text>
          )}
          {FOURAT_DATA.bands.map((b) => (
            <Text key={b.label} style={styles.mutedSmall}>{b.label} {b.text}</Text>
          ))}
          <Text style={styles.mutedSmall}>{FOURAT_DATA.notDiagnostic}</Text>
        </View>

        <Button label="Save Anonymous Result" onPress={fourAtHandleSave} disabled={!complete} />
        {saved && <Text style={styles.savedText}>Saved!</Text>}
        <Button label="View History" variant="secondary" onPress={() => goHistory("fourat_assessment")} />
        <Button label="Start New Assessment" variant="secondary" onPress={resetFourAtAssessment} />
        <Button label="Guidance/Credits" variant="secondary" onPress={() => setScreen("fourat_credits")} />
        <Button label="Back" variant="secondary" onPress={() => setScreen("fourat")} />
      </ScrollView>
    );
  }

  if (screen === "fourat_credits") {
    return (
      <ScrollView key={screen} style={styles.screen} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        <Text style={styles.title}>Guidance/Credits</Text>
        <Text style={styles.privacySection}>GUIDANCE NOTES</Text>
        <Text style={styles.mutedSmall}>{FOURAT_DATA.version}</Text>
        {FOURAT_DATA.guidanceNotes.map((para) => (
          <Text key={para.slice(0, 40)} style={styles.creditsBody}>{para}</Text>
        ))}
        <Text style={styles.privacySection}>Credits</Text>
        {FOURAT_DATA.attribution.map((line) => (
          <Text key={line} style={styles.creditsBody}>{line}</Text>
        ))}
        <Pressable onPress={() => openDeliriumTool(FOURAT_DATA.officialUrl)}>
          <Text style={styles.link}>www.the4AT.com</Text>
        </Pressable>
        <Button label="Back" variant="secondary" onPress={() => setScreen("fourat")} />
      </ScrollView>
    );
  }

  if (screen === "deliriumTools") {
    return (
      <ScrollView key={screen} style={styles.screen} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        <Text style={styles.title}>Delirium Tools</Text>
        <Text style={styles.muted}>Links to external delirium assessment resources.</Text>
        {DELIRIUM_TOOLS.map((tool) => (
          <View key={tool.id} style={styles.questionCard}>
            <Text style={styles.cardTitle}>{tool.name}</Text>
            <Text style={styles.creditsBody}>{tool.description}</Text>
            {tool.id === "4at" && (
              <Button label="Use 4AT in CogAssess" onPress={() => setScreen("fourat")} />
            )}
            <Button
              label={tool.id === "4at" ? "Open the4AT.com" : `Open ${tool.name}`}
              variant={tool.id === "4at" ? "secondary" : "primary"}
              onPress={() => openDeliriumTool(tool.url)}
            />
          </View>
        ))}
        <Text style={styles.mutedSmall}>
          Links open external websites. Apart from the 4AT, which is reproduced with its wording unchanged under its CC BY 4.0 licence, these are not tools from this app and nothing from these instruments is reproduced here.
        </Text>
        <Button label="Back" variant="secondary" onPress={() => setScreen("main")} />
      </ScrollView>
    );
  }

  if (screen === "dementiaTips") {
    const toggle = (key) => setOpenTipsSection((prev) => (prev === key ? null : key));
    const isOpen = (key) => openTipsSection === key;
    const SectionHeader = ({ id, title }) => (
      <Pressable onPress={() => toggle(id)} style={styles.tipsSectionHeader}>
        <Text style={[styles.privacySection, { marginTop: 0, flex: 1 }]}>{title}</Text>
        <Text style={styles.tipsSectionChevron}>{isOpen(id) ? "▾" : "›"}</Text>
      </Pressable>
    );
    return (
      <ScrollView key={screen} style={styles.screen} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        <Text style={styles.title}>Dementia Tips</Text>
        <Text style={styles.mutedSmall}>Practical Clinical Approach for PCPs</Text>
        <Text style={styles.creditsBody}>Credits: Providence Senior Health, Marian Hodges MD et al</Text>

        <Text style={styles.tipsGroupLabel}>Recognition</Text>

        <SectionHeader id="suspect" title="When to Suspect Dementia" />
        {isOpen("suspect") && (
          <View style={styles.tipsSectionBody}>
            <Text style={styles.creditsBody}>Dementia is frequently underdiagnosed; many patients with abnormal cognitive screening never receive a formal evaluation or diagnosis.</Text>
            <Text style={styles.creditsBody}>
              Be suspicious when patients:{"\n"}
              • Miss appointments or arrive on the wrong day/time{"\n"}
              • Become poor historians, evasive, repetitive, or compensate with humor{"\n"}
              • Present with new anxiety or depression after age 65{"\n"}
              • Experience delirium during hospitalization or acute illness{"\n"}
              • Show decline in grooming, appearance, or functioning
            </Text>
          </View>
        )}

        <SectionHeader id="framework" title="Diagnostic Framework" />
        {isOpen("framework") && (
          <View style={styles.tipsSectionBody}>
            <Text style={styles.creditsBody}>
              Dementia is a syndrome, not a single disease. Diagnosis requires:{"\n"}
              • Cognitive impairment (observed + reported + tested){"\n"}
              • Neuropsychiatric/behavioral symptoms (often precede or exceed "memory" issues){"\n"}
              • Loss of independent function (especially IADLs)
            </Text>
            <Text style={styles.creditsBody}>
              Rule out:{"\n"}
              • Delirium{"\n"}
              • Depression{"\n"}
              • Reversible causes of cognitive impairment
            </Text>
          </View>
        )}

        <SectionHeader id="mci" title="Differentiate MCI from Dementia" />
        {isOpen("mci") && (
          <View style={styles.tipsSectionBody}>
            <Text style={styles.creditsBody}>
              <Text style={{ fontWeight: "700" }}>Mild Cognitive Impairment (MCI):</Text>{"\n"}
              • Objective cognitive deficits{"\n"}
              • ADLs and IADLs remain intact{"\n"}
              • Some cases are reversible, often medication-related
            </Text>
            <Text style={styles.creditsBody}>
              <Text style={{ fontWeight: "700" }}>Dementia:</Text>{"\n"}
              • Cognitive deficits plus functional impairment{"\n"}
              • Progressive impact on daily life and decision making
            </Text>
          </View>
        )}

        <SectionHeader id="workup" title="Evaluation and Workup" />
        {isOpen("workup") && (
          <View style={styles.tipsSectionBody}>
            <Text style={styles.creditsBody}>
              • Obtain collateral history from a reliable informant whenever possible{"\n"}
              • Assess IADLs and caregiver observations: driving, meds, finance, shopping, cooking, housekeeping, communications{"\n"}
              • Use validated tools:{"\n"}
              {"   "}"This is a brief cognitive test I give all older adults and helps us monitor brain function over time"{"\n"}
              {"   "}AD8 (≥2 suggests concern), uses outside informant observations{"\n"}
              {"   "}Mini-Cog (≤2 abnormal), quick screen, can be added to a routine visit{"\n"}
              {"   "}SLUMS or MoCA for more detailed assessment
            </Text>
            <Text style={styles.creditsBody}>
              <Text style={{ fontWeight: "700" }}>Laboratory evaluation:</Text>{"\n"}
              CBC, CMP, TSH, B12. Consider additional testing based on clinical context (e.g., folate, HIV, RPR, vitamin D, toxicology)
            </Text>
            <Text style={styles.creditsBody}>
              Consider blood-based Alzheimer's biomarkers (e.g., p-tau217) when the diagnosis is uncertain, early Alzheimer's is suspected, and the patient/family wants more certainty and would be open to neurology referral for anti-amyloid mAbs. Need to understand the burden of frequent MRI monitoring and risks of bleeding. Real-world accuracy may be lower than in specialist studies and thresholds depend on the context of use.
            </Text>
            <Text style={styles.creditsBody}>
              Consider brain MRI when:{"\n"}
              • Age {"<"}65{"\n"}
              • Rapid decline{"\n"}
              • Focal neurologic findings{"\n"}
              • Suspected NPH{"\n"}
              • Prior TBI{"\n"}
              • Atypical features
            </Text>
          </View>
        )}

        <SectionHeader id="types" title="Common Dementia Types" />
        {isOpen("types") && (
          <View style={styles.tipsSectionBody}>
            <Text style={styles.creditsBody}>
              • Alzheimer's disease{"\n"}
              • Vascular dementia{"\n"}
              • Lewy body disease{"\n"}
              • Frontotemporal dementia{"\n"}
              • Parkinson's disease dementia{"\n"}
              • Alcohol-related dementia{"\n"}
              • Mixed pathology is common, particularly Alzheimer's disease + vascular dementia
            </Text>
          </View>
        )}

        <Text style={styles.tipsGroupLabel}>Communication</Text>

        <SectionHeader id="communicating" title="Communicating a New Dementia Diagnosis" />
        {isOpen("communicating") && (
          <View style={styles.tipsSectionBody}>
            <Text style={styles.creditsBody}>
              • Consider a dedicated follow-up visit to review diagnostic findings{"\n"}
              • Ask permission before discussing details{"\n"}
              • Present findings first, then give a clear diagnostic headline{"\n"}
              • Be explicit and direct: "Based on your symptoms, testing, and imaging, you have dementia"{"\n"}
              • Pause and allow patients/families time to process{"\n"}
              • Follow the diagnosis with supportive statements and reassurance{"\n"}
              • Provide written information and a written care plan{"\n"}
              • Involve caregivers early in implementation of the plan
            </Text>
          </View>
        )}

        <SectionHeader id="whydx" title="Why Diagnosis Matters" />
        {isOpen("whydx") && (
          <View style={styles.tipsSectionBody}>
            <Text style={styles.creditsBody}>
              • Planning for finances, advance directives, and housing{"\n"}
              • Helps families access support and resources{"\n"}
              • Identifies safety concerns sooner{"\n"}
              • Influences medication management and future medical decision-making{"\n"}
              • Reduces risks of unsafe driving, medication self-management errors, and financial exploitation
            </Text>
          </View>
        )}

        <Text style={styles.tipsGroupLabel}>Management</Text>

        <SectionHeader id="treatment" title="Treatment Planning" />
        {isOpen("treatment") && (
          <View style={styles.tipsSectionBody}>
            <Text style={styles.creditsBody}>
              <Text style={{ fontWeight: "700" }}>Non-Pharmacologic Interventions:</Text>{"\n"}
              Emphasize:{"\n"}
              • Regular physical activity{"\n"}
              • Good sleep{"\n"}
              • Healthy diet{"\n"}
              • Cognitive stimulation{"\n"}
              • Alcohol reduction/avoidance{"\n"}
              • Hearing evaluation and treatment (better supported for prevention; less evidence once dementia is already present)
            </Text>
            <Text style={styles.creditsBody}>
              <Text style={{ fontWeight: "700" }}>Medication Principles:</Text>{"\n"}
              First review medications and reduce anticholinergic burden whenever possible.
            </Text>
            <Text style={styles.creditsBody}>
              <Text style={{ fontWeight: "700" }}>Cholinesterase Inhibitors:</Text>{"\n"}
              • Donepezil (~9–20% cognitive responder rate across the class on the MMSE; minimal BPSD response){"\n"}
              • Rivastigmine: in Parkinson's disease dementia, ~20% global/cognitive responder rate, with significant neuropsychiatric improvement on the NPI as a secondary outcome, strongest in patients with hallucinations{"\n"}
              • Most useful in mild-to-moderate dementia (donepezil is also FDA-approved for the severe stage)
            </Text>
            <Text style={styles.creditsBody}>
              <Text style={{ fontWeight: "700" }}>Memantine:</Text>{"\n"}
              Consider in moderate-to-severe dementia (NNT ~3–8 for cognitive benefit). May provide modest benefit when combined with donepezil. Small but significant effect on behavioral symptoms (NPI mean difference ~1.8 points; SMD ~0.2). May decrease the need for antipsychotics.
            </Text>
            <Text style={styles.creditsBody}>
              <Text style={{ fontWeight: "700" }}>Monitor for adverse effects:</Text>{"\n"}
              Cholinesterase inhibitors: dose-dependent GI effects (nausea, anorexia, diarrhea, vomiting), bradycardia, dizziness, nightmares. Memantine: dizziness, headache, sedation.
            </Text>
          </View>
        )}

        <SectionHeader id="counseling" title="Counseling Families and Caregivers" />
        {isOpen("counseling") && (
          <View style={styles.tipsSectionBody}>
            <Text style={styles.creditsBody}>
              • Support the family as actively as the patient{"\n"}
              • Speak to the patient first and ask permission before discussing concerns with family{"\n"}
              • Listen to caregiver experiences and validate their stress{"\n"}
              • Reassure caregivers when they are doing their best under difficult circumstances{"\n"}
              • Encourage caregivers to obtain their own support and healthcare resources{"\n"}
              • Discuss safety proactively:{"\n"}
              {"   "}Driving, Wandering, Firearms, Medication management, Food preparation and kitchen safety
            </Text>
          </View>
        )}

        <SectionHeader id="bpsd" title="Managing Behavioral Symptoms" />
        {isOpen("bpsd") && (
          <View style={styles.tipsSectionBody}>
            <Text style={styles.creditsBody}>Reassure caregivers that behavioral and psychological symptoms of dementia (BPSD) are expected in {">"} 90% of patients over the disease course. View behavioral symptoms as expressions of unmet needs.</Text>
            <Text style={styles.creditsBody}>
              Consider:{"\n"}
              • Pain or constipation{"\n"}
              • Hunger or dehydration{"\n"}
              • Incontinence{"\n"}
              • Loneliness{"\n"}
              • Overstimulation{"\n"}
              • Sundowning
            </Text>
            <Text style={styles.creditsBody}>
              <Text style={{ fontWeight: "700" }}>Use the DICE framework:</Text>{"\n"}
              • Describe{"\n"}
              • Investigate{"\n"}
              • Create a plan{"\n"}
              • Evaluate
            </Text>
            <Text style={styles.creditsBody}>Avoid attributing behavior changes to UTI without urinary symptoms.</Text>
          </View>
        )}

        <SectionHeader id="antipsychotics" title="Antipsychotic Use" />
        {isOpen("antipsychotics") && (
          <View style={styles.tipsSectionBody}>
            <Text style={styles.creditsBody}>
              Consider as last-line and only after discussing black-box warnings, primarily for:{"\n"}
              • Delusions{"\n"}
              • Hallucinations{"\n"}
              • Paranoia{"\n"}
              • Aggression
            </Text>
            <Text style={styles.creditsBody}>Antipsychotics generally do not improve: repetition, pacing, apathy, insomnia.</Text>
            <Text style={styles.creditsBody}>Start low, titrate slowly, reassess efficacy and adverse effects, and taper later. Structured interdisciplinary stewardship/deprescribing programs can substantially and safely reduce antipsychotic use in facility settings.</Text>
            <View style={styles.tipsTable}>
              <View style={styles.tipsTableHeaderRow}>
                <Text style={[styles.tipsTableHeaderCell, { flex: 2.5 }]}>Drug</Text>
                <Text style={[styles.tipsTableHeaderCell, { flex: 2 }]}>Starting dose</Text>
                <Text style={[styles.tipsTableHeaderCell, { flex: 4.5 }]}>Notes</Text>
              </View>
              <View style={styles.tipsTableRow}>
                <Text style={[styles.tipsTableCell, styles.tipsTableDrug, { flex: 2.5 }]}>Quetiapine</Text>
                <Text style={[styles.tipsTableCell, { flex: 2 }]}>25 mg HS</Text>
                <Text style={[styles.tipsTableCell, { flex: 4.5 }]}>Preferred in LBD; most sedating; least efficacy evidence</Text>
              </View>
              <View style={[styles.tipsTableRow, styles.tipsTableRowAlt]}>
                <Text style={[styles.tipsTableCell, styles.tipsTableDrug, { flex: 2.5 }]}>Olanzapine</Text>
                <Text style={[styles.tipsTableCell, { flex: 2 }]}>2.5 mg HS</Text>
                <Text style={[styles.tipsTableCell, { flex: 4.5 }]}>Moderately sedating</Text>
              </View>
              <View style={styles.tipsTableRow}>
                <Text style={[styles.tipsTableCell, styles.tipsTableDrug, { flex: 2.5 }]}>Risperidone</Text>
                <Text style={[styles.tipsTableCell, { flex: 2 }]}>0.25 mg BID</Text>
                <Text style={[styles.tipsTableCell, { flex: 4.5 }]}>Strongest evidence; highest CV/cerebrovascular risk</Text>
              </View>
              <View style={[styles.tipsTableRow, styles.tipsTableRowAlt]}>
                <Text style={[styles.tipsTableCell, styles.tipsTableDrug, { flex: 2.5 }]}>Aripiprazole</Text>
                <Text style={[styles.tipsTableCell, { flex: 2 }]}>2 mg QD</Text>
                <Text style={[styles.tipsTableCell, { flex: 4.5 }]}>Best CV safety balance; titrate toward ~10 mg</Text>
              </View>
            </View>
          </View>
        )}

        <SectionHeader id="prognosis" title="Prognosis and Ongoing Care" />
        {isOpen("prognosis") && (
          <View style={styles.tipsSectionBody}>
            <Text style={styles.creditsBody}>
              • Document the diagnosis on the problem list{"\n"}
              • Include cognitive test scores and imaging findings in the chart overview{"\n"}
              • Use FAST staging to discuss disease progression:{"\n"}
              {"   "}FAST 3–4: early stage{"\n"}
              {"   "}FAST 5–6: middle stage{"\n"}
              {"   "}FAST 7: late stage{"\n"}
              • Recognize dementia as a terminal illness and begin advance care planning early{"\n"}
              • Consider hospice when advanced functional decline and qualifying complications occur (FAST 7c + aspiration, recurrent UTI, sepsis, stage 3+ pressure ulcer, fever of unknown origin, malnutrition)
            </Text>
          </View>
        )}

        <SectionHeader id="pearls" title="Clinical Pearls" />
        {isOpen("pearls") && (
          <View style={styles.tipsSectionBody}>
            <Text style={styles.creditsBody}>
              • Always obtain collateral history{"\n"}
              • Rule out delirium and reversible causes{"\n"}
              • Be explicit when communicating the diagnosis{"\n"}
              • Treat the family unit, not just the patient{"\n"}
              • Reduce anticholinergics before adding dementia medications{"\n"}
              • Address safety issues early{"\n"}
              • Behavior changes are often unmet needs rather than psychiatric disease{"\n"}
              • Advance care planning should begin at diagnosis
            </Text>
          </View>
        )}

        <Button label="References (36)" variant="secondary" onPress={() => setScreen("dementiaTipsReferences")} />
        <Button label="Back" variant="secondary" onPress={() => setScreen("main")} />
      </ScrollView>
    );
  }

  if (screen === "dementiaTipsReferences") {
    return (
      <ScrollView key={screen} style={styles.screen} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        <Text style={styles.title}>References</Text>
        <Text style={styles.mutedSmall}>Dementia Tips for the PCP</Text>

        <Text style={styles.creditsReference}>Kramer ES, Johnson MN, Winslow B. Evaluation of Suspected Dementia. <Text style={styles.creditsJournal}>Am Fam Physician.</Text> 2025.</Text>
        <Text style={styles.creditsReference}>Arvanitakis Z, Shah RC, Bennett DA. Diagnosis and Management of Dementia: Review. <Text style={styles.creditsJournal}>JAMA.</Text> 2019.</Text>
        <Text style={styles.creditsReference}>Langa KM, Levine DA. The Diagnosis and Management of Mild Cognitive Impairment. <Text style={styles.creditsJournal}>JAMA.</Text> 2014.</Text>
        <Text style={styles.creditsReference}>Reuben DB, Kremen S, Maust DT. Dementia Prevention and Treatment. <Text style={styles.creditsJournal}>JAMA Intern Med.</Text> 2024.</Text>
        <Text style={styles.creditsReference}>Fox NC, Belder C, Ballard C, et al. Treatment for Alzheimer's Disease. <Text style={styles.creditsJournal}>Lancet.</Text> 2025.</Text>
        <Text style={styles.creditsReference}>Taylor JP, McKeith IG, Burn DJ, et al. New Evidence on the Management of Lewy Body Dementia. <Text style={styles.creditsJournal}>Lancet Neurol.</Text> 2020.</Text>
        <Text style={styles.creditsReference}>Walker Z, Possin KL, Boeve BF, Aarsland D. Lewy Body Dementias. <Text style={styles.creditsJournal}>Lancet.</Text> 2015.</Text>
        <Text style={styles.creditsReference}>Rolinski M, Fox C, Maidment I, McShane R. Cholinesterase inhibitors for dementia with Lewy bodies, Parkinson's disease dementia and cognitive impairment in Parkinson's disease. <Text style={styles.creditsJournal}>Cochrane Database Syst Rev.</Text> 2012.</Text>
        <Text style={styles.creditsReference}>Birks JS, Harvey RJ. Donepezil for Dementia Due to Alzheimer's Disease. <Text style={styles.creditsJournal}>Cochrane Database Syst Rev.</Text> 2018.</Text>
        <Text style={styles.creditsReference}>McShane R, Westby MJ, Roberts E, et al. Memantine for Dementia. <Text style={styles.creditsJournal}>Cochrane Database Syst Rev.</Text> 2019.</Text>
        <Text style={styles.creditsReference}>Tampi RR, Jeste DV. Dementia Is More Than Memory Loss: Neuropsychiatric Symptoms of Dementia and Their Nonpharmacological and Pharmacological Management. <Text style={styles.creditsJournal}>Am J Psychiatry.</Text> 2022.</Text>
        <Text style={styles.creditsReference}>Reus VI, Fochtmann LJ, Eyler AE, et al. The American Psychiatric Association Practice Guideline on the Use of Antipsychotics to Treat Agitation or Psychosis in Patients With Dementia. <Text style={styles.creditsJournal}>Am J Psychiatry.</Text> 2016.</Text>
        <Text style={styles.creditsReference}>Mühlbauer V, Möhler R, Dichter MN, et al. Antipsychotics for Agitation and Psychosis in People With Alzheimer's Disease and Vascular Dementia. <Text style={styles.creditsJournal}>Cochrane Database Syst Rev.</Text> 2021.</Text>
        <Text style={styles.creditsReference}>Yunusa I, Alsumali A, Garba AE, Regestein QR, Eguale T. Assessment of Reported Comparative Effectiveness and Safety of Atypical Antipsychotics in the Treatment of Behavioral and Psychological Symptoms of Dementia: A Network Meta-analysis. <Text style={styles.creditsJournal}>JAMA Netw Open.</Text> 2019.</Text>
        <Text style={styles.creditsReference}>Patnode CD, Perdue LA, Rossom RC, et al. Screening for Cognitive Impairment in Older Adults. <Text style={styles.creditsJournal}>JAMA.</Text> 2020.</Text>
        <Text style={styles.creditsReference}>Tsoi KK, Chan JY, Hirai HW, Wong SY, Kwok TC. Cognitive Tests to Detect Dementia: A Systematic Review and Meta-analysis. <Text style={styles.creditsJournal}>JAMA Intern Med.</Text> 2015.</Text>
        <Text style={styles.creditsReference}>Abayomi SN, Sritharan P, Yan E, et al. The Diagnostic Accuracy of the Mini-Cog Screening Tool for the Detection of Cognitive Impairment. <Text style={styles.creditsJournal}>PLoS One.</Text> 2023.</Text>
        <Text style={styles.creditsReference}>Palmqvist S, Tideman P, Mattsson-Carlgren N, et al. Blood Biomarkers to Detect Alzheimer Disease in Primary Care and Secondary Care. <Text style={styles.creditsJournal}>JAMA.</Text> 2024.</Text>
        <Text style={styles.creditsReference}>Gifford DR, Holloway RG, Vickrey BG. Systematic Review of Clinical Prediction Rules for Neuroimaging in the Evaluation of Dementia. <Text style={styles.creditsJournal}>Arch Intern Med.</Text> 2000.</Text>
        <Text style={styles.creditsReference}>Taylor-Rowan M, Edwards S, Noel-Storr AH, et al. Anticholinergic Burden for Prediction of Dementia or Cognitive Decline in Older Adults. <Text style={styles.creditsJournal}>Cochrane Database Syst Rev.</Text> 2021.</Text>
        <Text style={styles.creditsReference}>Taylor-Rowan M, Alharthi AA, Noel-Storr AH, et al. Anticholinergic Deprescribing Interventions for Reducing Risk of Cognitive Decline or Dementia. <Text style={styles.creditsJournal}>Cochrane Database Syst Rev.</Text> 2023.</Text>
        <Text style={styles.creditsReference}>Bishara D, Perera G, Harwood D, et al. The anticholinergic effect on cognition (AEC) scale. <Text style={styles.creditsJournal}>Int J Geriatr Psychiatry.</Text> 2020.</Text>
        <Text style={styles.creditsReference}>Creavin ST, Noel-Storr AH, Langdon RJ, et al. Clinical Judgement by Primary Care Physicians for the Diagnosis of All-Cause Dementia or Cognitive Impairment. <Text style={styles.creditsJournal}>Cochrane Database Syst Rev.</Text> 2022.</Text>
        <Text style={styles.creditsReference}>Mitchell SL. Advanced Dementia. <Text style={styles.creditsJournal}>N Engl J Med.</Text> 2015.</Text>
        <Text style={styles.creditsReference}>Mitchell SL, Miller SC, Teno JM, et al. Prediction of 6-Month Survival of Nursing Home Residents With Advanced Dementia Using ADEPT vs Hospice Eligibility Guidelines. <Text style={styles.creditsJournal}>JAMA.</Text> 2010.</Text>
        <Text style={styles.creditsReference}>Posar SL, Reid A, Heiser DM, Pinon J, Kinzie J. Antipsychotic Drug Reduction through the Implementation of a Neurologically Oriented, Interdisciplinary Psycho-Diagnostic and Antipsychotic Stewardship Program. <Text style={styles.creditsJournal}>J Am Med Dir Assoc.</Text> 2023.</Text>
        <Text style={styles.creditsReference}>Sleeper RB. Antipsychotic Dose-Sparing Effect With Addition of Memantine. <Text style={styles.creditsJournal}>Ann Pharmacother.</Text> 2005.</Text>
        <Text style={styles.creditsReference}>Ballard C, Thomas A, Gerry S, et al. A Double-Blind Randomized Placebo-Controlled Withdrawal Trial Comparing Memantine and Antipsychotics for the Long-Term Treatment of Function and Neuropsychiatric Symptoms in People With Alzheimer's Disease (MAIN-AD). <Text style={styles.creditsJournal}>J Am Med Dir Assoc.</Text> 2015.</Text>
        <Text style={styles.creditsReference}>Song JA, Yang Y, Kim I, et al. Effectiveness of Need-Driven Dementia-Compromised Behavior Model-Based Interventions on Behavioral and Psychological Symptoms of Dementia. <Text style={styles.creditsJournal}>Int J Nurs Stud.</Text> 2026.</Text>
        <Text style={styles.creditsReference}>Svenningsson P, Westman E, Ballard C, Aarsland D. Cognitive Impairment in Patients With Parkinson's Disease: Diagnosis, Biomarkers, and Treatment. <Text style={styles.creditsJournal}>Lancet Neurol.</Text> 2012.</Text>
        <Text style={styles.creditsReference}>Serrano-Pozo A, Escott-Price V, Grinberg LT, et al. Alzheimer's Disease. <Text style={styles.creditsJournal}>Lancet.</Text> 2026.</Text>
        <Text style={styles.creditsReference}>Cribb L, Moreno-Betancur M, Pase MP, et al. Treating Hearing Loss With Hearing Aids for the Prevention of Cognitive Decline and Dementia. <Text style={styles.creditsJournal}>Neurology.</Text> 2026.</Text>
        <Text style={styles.creditsReference}>Jaqua EE, Tran MN, Hanna M. Alzheimer Disease: Treatment of Cognitive and Functional Symptoms. <Text style={styles.creditsJournal}>Am Fam Physician.</Text> 2024.</Text>
        <Text style={styles.creditsReference}>Breton A, Casey D, Arnaoutoglou NA. Cognitive tests for the detection of mild cognitive impairment (MCI), the prodromal stage of dementia: Meta-analysis of diagnostic accuracy studies. <Text style={styles.creditsJournal}>Int J Geriatr Psychiatry.</Text> 2019.</Text>
        <Text style={styles.creditsReference}>Panjwani M, Holmes JM, Liu SH, et al. Artificial Intelligence for Detection and Staging of Alzheimer's Disease Using Retinal Images. <Text style={styles.creditsJournal}>Cochrane Database Syst Rev.</Text> 2026.</Text>
        <Text style={styles.creditsReference}>Sabayan B, Boden-Albala B, Rost NS. An Ounce of Prevention: The Growing Need for Preventive Neurologists. <Text style={styles.creditsJournal}>Neurology.</Text> 2025.</Text>

        <Button label="Back" variant="secondary" onPress={() => setScreen("dementiaTips")} />
      </ScrollView>
    );
  }

  return (
    <ScrollView key={screen} style={styles.screen} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.homeContent}>
      <Text style={[styles.title, { textAlign: "center" }]}>Cognitive Assessments</Text>
      <Pressable style={styles.assessmentCard} onPress={() => setScreen("home")}>
        <Text style={styles.assessmentCardTitle}>SLUMS</Text>
        <Text style={styles.assessmentCardSubtitle}>Saint Louis University Mental Status Exam</Text>
      </Pressable>
      <Pressable style={styles.assessmentCard} onPress={() => setScreen("rudas")}>
        <Text style={styles.assessmentCardTitle}>RUDAS</Text>
        <Text style={styles.assessmentCardSubtitle}>Rowland Universal Dementia Assessment Scale</Text>
      </Pressable>
      <Pressable style={styles.assessmentCard} onPress={() => setScreen("ad8")}>
        <Text style={styles.assessmentCardTitle}>AD8</Text>
        <Text style={styles.assessmentCardSubtitle}>AD8 Dementia Screening Interview</Text>
      </Pressable>
      <Pressable style={styles.assessmentCard} onPress={() => setScreen("iqcode")}>
        <Text style={styles.assessmentCardTitle}>IQCODE</Text>
        <Text style={styles.assessmentCardSubtitle}>Short Informant Questionnaire on Cognitive Decline</Text>
      </Pressable>
      <Pressable style={styles.assessmentCard} onPress={() => setScreen("moca")}>
        <Text style={styles.assessmentCardTitle}>MoCA</Text>
        <Text style={styles.assessmentCardSubtitle}>Montreal Cognitive Assessment</Text>
      </Pressable>
      <Pressable style={styles.assessmentCard} onPress={() => setScreen("deliriumTools")}>
        <Text style={styles.assessmentCardTitle}>Delirium Tools</Text>
        <Text style={styles.assessmentCardSubtitle}>Links to external delirium assessments</Text>
      </Pressable>
      <StatusBar style="auto" />
      <View style={styles.footerLinks}>
        <Pressable onPress={() => setShowWalkthrough(true)} style={{ alignItems: "center", marginBottom: 8 }}>
          <Text style={styles.aboutLink}>Help/Walkthrough</Text>
        </Pressable>
        <Pressable onPress={() => setScreen("dementiaTips")} style={{ alignItems: "center", marginBottom: 8 }}>
          <Text style={styles.aboutLink}>Dementia Tips</Text>
        </Pressable>
        <Pressable onPress={() => goHistory("main")} style={{ alignItems: "center", marginBottom: 8 }}>
          <Text style={styles.aboutLink}>Saved Assessments</Text>
        </Pressable>
        <Pressable onPress={() => setScreen("about")} style={{ alignItems: "center" }}>
          <Text style={styles.aboutLink}>About/Donate</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

function AppWithOnboarding() {
  const { hasCompletedOnboarding, isLoading } = useOnboarding();
  const [manualShow, setManualShow] = useState(false);

  // While AsyncStorage is being read, render nothing (splash stays visible)
  if (isLoading) return null;

  // Show walkthrough on first launch OR when triggered manually via Help
  if (!hasCompletedOnboarding || manualShow) {
    return <WalkthroughCarousel onClose={() => setManualShow(false)} />;
  }

  return <AppContent showWalkthrough={manualShow} setShowWalkthrough={setManualShow} />;
}

export default function App() {
  return (
    <OnboardingProvider>
      <AppWithOnboarding />
    </OnboardingProvider>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: "#dbe7f3",
  },
  content: {
    paddingTop: 32,
    paddingHorizontal: 16,
    paddingBottom: 64,
    gap: 12,
    backgroundColor: "#dbe7f3",
  },
  homeContent: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 32,
    gap: 12,
    backgroundColor: "#dbe7f3",
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
  },
  muted: {
    color: "#555",
  },
  mutedSmall: {
    color: "#666",
    fontSize: 12,
  },
  timerText: {
    fontSize: 22,
    fontWeight: "700",
    color: "#1a1a1a",
    textAlign: "center",
  },
  card: {
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 12,
    padding: 12,
    gap: 6,
  },
  resultCard: {
    borderWidth: 2,
    borderColor: "#1f2d5c",
    borderRadius: 12,
    padding: 16,
    gap: 6,
    backgroundColor: "#eef2ff",
  },
  questionCard: {
    borderWidth: 2,
    borderColor: "#1f2d5c",
    borderRadius: 12,
    padding: 12,
    gap: 8,
    backgroundColor: "#fff",
  },
  questionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 8,
  },
  questionTitle: {
    flex: 1,
    fontSize: 17,
    fontWeight: "700",
    color: "#121212",
  },
  maxBadge: {
    borderWidth: 2,
    borderColor: "#1f2d5c",
    borderRadius: 16,
    minWidth: 42,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
    paddingVertical: 3,
    backgroundColor: "#eef2ff",
  },
  maxBadgeText: {
    color: "#1f2d5c",
    fontWeight: "700",
  },
  activeCard: {
    borderColor: "#0d6efd",
    backgroundColor: "#eaf2ff",
  },
  cardTitle: {
    fontWeight: "700",
    fontSize: 16,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: "#eee",
    paddingTop: 10,
  },
  scoreDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: "#1f2d5c",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fff",
  },
  scoreDotSelected: {
    backgroundColor: "#1f2d5c",
  },
  scoreDotText: {
    color: "#1f2d5c",
    fontWeight: "700",
    fontSize: 12,
  },
  scoreDotTextSelected: {
    color: "#fff",
  },
  button: {
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    alignItems: "center",
  },
  buttonPrimary: {
    backgroundColor: "#0d6efd",
  },
  buttonSecondary: {
    backgroundColor: "#6c757d",
  },
  buttonText: {
    color: "#fff",
    fontWeight: "700",
  },
  savedText: {
    textAlign: "center",
    color: "#198754",
    fontWeight: "700",
    fontSize: 16,
  },
  bigText: {
    fontSize: 28,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  story: {
    lineHeight: 22,
  },
  shapesContainer: {
    flexDirection: "row",
    gap: 6,
    alignItems: "flex-end",
    justifyContent: "center",
    paddingVertical: 8,
  },
  shapeWrapper: {
    alignItems: "center",
    padding: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "transparent",
  },
  shapeSquare: {
    width: 90,
    height: 90,
    borderWidth: 2,
    borderColor: "#333",
  },
  historyRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 2,
  },
  historyDivider: {
    height: 1,
    backgroundColor: "#eee",
    marginVertical: 6,
  },
  assessmentCard: {
    borderWidth: 2,
    borderColor: "#1f2d5c",
    borderRadius: 12,
    padding: 16,
    gap: 4,
    backgroundColor: "#fff",
  },
  assessmentCardTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1f2d5c",
  },
  assessmentCardSubtitle: {
    fontSize: 13,
    color: "#555",
  },
  creditsBody: {
    fontSize: 15,
    lineHeight: 22,
    color: "#222",
  },
  creditsReference: {
    fontSize: 14,
    lineHeight: 21,
    color: "#444",
    borderLeftWidth: 3,
    borderLeftColor: "#1f2d5c",
    paddingLeft: 12,
  },
  creditsJournal: {
    fontStyle: "italic",
  },
  link: {
    color: "#0d6efd",
    textDecorationLine: "underline",
    fontSize: 15,
  },
  ad8Row: {
    flexDirection: "row",
    gap: 6,
    marginTop: 8,
  },
  ad8Choice: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#1f2d5c",
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 4,
    alignItems: "center",
  },
  fourAtChoice: {
    flex: 0,
    paddingHorizontal: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 8,
  },
  fourAtChoiceText: {
    flex: 1,
    textAlign: "left",
    marginRight: 10,
  },
  ad8ChoiceActive: {
    backgroundColor: "#1f2d5c",
  },
  ad8ChoiceText: {
    fontSize: 11,
    color: "#1f2d5c",
    textAlign: "center",
    fontWeight: "600",
  },
  ad8ChoiceTextActive: {
    color: "#fff",
  },
  shapeRectangle: {
    width: 55,
    height: 90,
    borderWidth: 2,
    borderColor: "#333",
  },
  counterRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
    paddingVertical: 8,
  },
  counterBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#1f2d5c",
    alignItems: "center",
    justifyContent: "center",
  },
  counterBtnText: {
    color: "#fff",
    fontSize: 24,
    fontWeight: "700",
    lineHeight: 28,
  },
  counterValue: {
    fontSize: 20,
    fontWeight: "700",
    minWidth: 100,
    textAlign: "center",
    fontVariant: ["tabular-nums"],
  },
  rudasInstruction: {
    color: "#333",
    fontSize: 15,
    lineHeight: 22,
  },
  footerLinks: {
    alignItems: "center",
    marginTop: 8,
    gap: 0,
  },
  aboutLink: {
    color: "#888",
    fontSize: 13,
    textDecorationLine: "underline",
  },
  privacySection: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1f2d5c",
    marginTop: 8,
  },
  tipsGroupLabel: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1,
    textTransform: "uppercase",
    color: "#8a9ab5",
    marginTop: 20,
    marginBottom: 2,
  },
  tipsSectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: "rgba(31,45,92,0.12)",
  },
  tipsSectionChevron: {
    fontSize: 18,
    color: "#1f2d5c",
    fontWeight: "600",
    opacity: 0.45,
  },
  tipsSectionBody: {
    gap: 10,
    paddingBottom: 10,
  },
  tipsTable: {
    borderWidth: 1,
    borderColor: "rgba(31,45,92,0.2)",
    borderRadius: 8,
    overflow: "hidden",
    marginTop: 8,
  },
  tipsTableHeaderRow: {
    flexDirection: "row",
    backgroundColor: "#1f2d5c",
    paddingHorizontal: 8,
    paddingVertical: 7,
  },
  tipsTableHeaderCell: {
    fontSize: 11,
    fontWeight: "700",
    color: "#ffffff",
    lineHeight: 16,
    textAlign: "center",
  },
  tipsTableRow: {
    flexDirection: "row",
    paddingHorizontal: 8,
    paddingVertical: 7,
    borderTopWidth: 1,
    borderTopColor: "rgba(31,45,92,0.1)",
  },
  tipsTableRowAlt: {
    backgroundColor: "rgba(31,45,92,0.04)",
  },
  tipsTableCell: {
    fontSize: 12,
    lineHeight: 17,
    color: "#333",
  },
  tipsTableDrug: {
    fontWeight: "700",
    color: "#1f2d5c",
  },
  buttonDisabled: {
    opacity: 0.45,
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    borderWidth: 1,
    borderColor: "#1f2d5c",
    borderRadius: 16,
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: "#fff",
  },
  chipActive: {
    backgroundColor: "#1f2d5c",
  },
  chipText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#1f2d5c",
  },
  chipTextActive: {
    color: "#fff",
  },
  numberInput: {
    width: 90,
    borderWidth: 1,
    borderColor: "#1f2d5c",
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    fontSize: 16,
    backgroundColor: "#fff",
  },
  iqcodeItemText: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: "600",
    color: "#121212",
  },
  iqcodeRatingRow: {
    flexDirection: "row",
    gap: 4,
  },
  iqcodeChoice: {
    flex: 1,
    alignItems: "center",
    gap: 2,
    borderWidth: 1,
    borderColor: "#1f2d5c",
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 2,
    backgroundColor: "#fff",
  },
  iqcodeChoiceActive: {
    backgroundColor: "#1f2d5c",
  },
  iqcodeChoiceNumber: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1f2d5c",
  },
  iqcodeChoiceLabel: {
    fontSize: 10,
    fontWeight: "600",
    textAlign: "center",
    color: "#1f2d5c",
  },
  iqcodeChoiceTextActive: {
    color: "#fff",
  },
});
