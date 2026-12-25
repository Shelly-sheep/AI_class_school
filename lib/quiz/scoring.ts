import type { QuizQuestion, QuizScene } from "@/lib/types/classroom";

export interface QuizAnswer {
  questionId: string;
  selectedOptionIds: string[];
  shortAnswer?: string;
  /** 简答题无法自动判分，由用户自评 */
  shortSelfCorrect?: boolean;
}

export interface QuestionResult {
  questionId: string;
  correct: boolean;
  earned: number;
  maxScore: number;
}

export interface QuizResult {
  earned: number;
  total: number;
  correctCount: number;
  results: QuestionResult[];
}

export function getCorrectOptionIds(question: QuizQuestion): string[] {
  if (question.type === "single") return [question.correctOptionId];
  if (question.type === "multiple") return question.correctOptionIds;
  return [];
}

export function isQuestionCorrect(
  question: QuizQuestion,
  answer: QuizAnswer | undefined,
): boolean {
  if (!answer) return false;

  if (question.type === "single") {
    return (
      answer.selectedOptionIds.length === 1 &&
      answer.selectedOptionIds[0] === question.correctOptionId
    );
  }

  if (question.type === "multiple") {
    const selected = new Set(answer.selectedOptionIds);
    if (selected.size !== question.correctOptionIds.length) return false;
    return question.correctOptionIds.every((optionId) =>
      selected.has(optionId),
    );
  }

  return answer.shortSelfCorrect === true;
}

/** 纯函数评分：不依赖 UI，便于单测与后续服务端复用 */
export function gradeQuiz(
  scene: QuizScene,
  answers: Record<string, QuizAnswer>,
): QuizResult {
  const results = scene.questions.map((question) => {
    const answer = answers[question.id];
    const correct = isQuestionCorrect(question, answer);
    return {
      questionId: question.id,
      correct,
      earned: correct ? question.score : 0,
      maxScore: question.score,
    };
  });

  return {
    earned: results.reduce((sum, result) => sum + result.earned, 0),
    total: results.reduce((sum, result) => sum + result.maxScore, 0),
    correctCount: results.filter((result) => result.correct).length,
    results,
  };
}
