// API client for the Eval Questions Viewer.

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

export async function fetchEvalQuestions(): Promise<EvalQuestionsResponse> {
  if (isMockMode()) return MOCK_EVAL_QUESTIONS;
  const res = await fetch("/api/eval/questions");
  if (!res.ok) throw new Error(`API ${res.status}`);
  return (await res.json()) as EvalQuestionsResponse;
}
