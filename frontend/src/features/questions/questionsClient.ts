// API client for the Eval Questions Viewer.
// Falls back cleanly to bundled real Week 4 test questions (110) + Member D dev scenarios (10)
// whenever the FastAPI backend is offline (HTTP 500 / network error), so the page stays usable.

import { W4 } from "../../data/week4";
import { MEMBER_D_SCENARIOS } from "../../data/memberDScenarios";

export interface EvalGoldSpan {
  section_id: string;
  paragraph: string | null;
}

export interface EvalQuestionItem {
  id: string;
  question: string;
  type: string;
  answerable: boolean;
  gold_answer: string;
  key_facts: string[][];
  gold_spans: EvalGoldSpan[];
  split: string;
  annotator: string;
  notes: string;
}

export interface EvalQuestionsResponse {
  available: boolean;
  message: string | null;
  total: number;
  dev_count: number;
  test_count: number;
  dev_target: number;
  test_target: number;
  by_type: Record<string, number>;
  by_annotator: Record<string, number>;
  questions: EvalQuestionItem[];
  offline_fallback?: boolean;
}

function isMockMode(): boolean {
  try {
    const globalProcess = (
      globalThis as unknown as { process?: { env?: { NODE_ENV?: string } } }
    ).process;
    if (globalProcess?.env?.NODE_ENV === "test") return true;
    const env = import.meta.env;
    if (env?.MODE === "test" || env?.VITE_USE_MOCK === "true") return true;
  } catch {
    // ignore
  }
  return false;
}

export const MOCK_EVAL_QUESTIONS: EvalQuestionsResponse = {
  available: true,
  message: null,
  total: 2,
  dev_count: 2,
  test_count: 0,
  dev_target: 40,
  test_target: 110,
  by_type: { numeric: 1, unanswerable: 1 },
  by_annotator: { C: 2 },
  questions: [
    {
      id: "dev_c_01",
      question: "How many minimum credit units (SKS) are required for Practical Work?",
      type: "numeric",
      answerable: true,
      gold_answer: "At least 60 credit units and a minimum cumulative GPA of 2.0.",
      key_facts: [
        ["60 credit units", "60 credits", "60 SKS"],
        ["cumulative GPA of 2.0", "2.0"],
      ],
      gold_spans: [{ section_id: "8.1", paragraph: null }],
      split: "dev",
      annotator: "C",
      notes: "Requirements for Practical Work",
    },
    {
      id: "dev_c_09",
      question: "What is the registration fee for USKP?",
      type: "unanswerable",
      answerable: false,
      gold_answer: "NOT_FOUND",
      key_facts: [],
      gold_spans: [],
      split: "dev",
      annotator: "C",
      notes: "Unanswerable question on exam fee",
    },
  ],
};

function buildOfflineQuestions(): EvalQuestionsResponse {
  const devItems: EvalQuestionItem[] = MEMBER_D_SCENARIOS.map((sc) => ({
    id: sc.id,
    question: sc.question,
    type: sc.type,
    answerable: sc.answerable,
    gold_answer: sc.goldAnswer,
    key_facts: [],
    gold_spans: sc.evidence.map((ev) => ({ section_id: ev.sectionId, paragraph: ev.paragraphId })),
    split: "dev",
    annotator: "D",
    notes: sc.title,
  }));

  const testItems: EvalQuestionItem[] = W4.questions.map((q) => {
    const match = /^test_([a-z])_/i.exec(q.qid);
    const annotator = match ? match[1].toUpperCase() : "Team";
    return {
      id: q.qid,
      question: q.question,
      type: q.type,
      answerable: q.answerable,
      gold_answer: q.gold,
      key_facts: [],
      gold_spans: q.goldSections.map((sid) => ({ section_id: sid, paragraph: null })),
      split: "test",
      annotator,
      notes: q.answerable ? "Locked Week 4 test split" : "Guardrail unanswerable (NOT_FOUND)",
    };
  });

  const questions = [...devItems, ...testItems];
  const by_type: Record<string, number> = {};
  const by_annotator: Record<string, number> = {};
  for (const q of questions) {
    by_type[q.type] = (by_type[q.type] ?? 0) + 1;
    by_annotator[q.annotator] = (by_annotator[q.annotator] ?? 0) + 1;
  }

  return {
    available: true,
    message: null,
    total: questions.length,
    dev_count: devItems.length,
    test_count: testItems.length,
    dev_target: 40,
    test_target: 110,
    by_type,
    by_annotator,
    questions,
    offline_fallback: true,
  };
}

export async function fetchEvalQuestions(): Promise<EvalQuestionsResponse> {
  if (isMockMode()) return MOCK_EVAL_QUESTIONS;
  try {
    const res = await fetch("/api/eval/questions");
    if (res.ok) {
      const data = (await res.json()) as EvalQuestionsResponse;
      if (data.available && Array.isArray(data.questions)) return data;
    }
  } catch {
    // Backend offline — fall through to bundled real dataset.
  }
  return buildOfflineQuestions();
}
