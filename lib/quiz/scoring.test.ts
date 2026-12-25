import assert from "node:assert/strict";

import {
  gradeQuiz,
  isQuestionCorrect,
  type QuizAnswer,
} from "@/lib/quiz/scoring";
import type { QuizScene } from "@/lib/types/classroom";

const scene: QuizScene = {
  type: "quiz",
  title: "评分测试",
  totalScore: 100,
  actions: [
    {
      id: "a1",
      type: "speech",
      roleId: "t1",
      text: "开始测验",
      timeDelay: 0,
      durationMs: 500,
    },
  ],
  questions: [
    {
      type: "single",
      id: "q1",
      question: "2 + 2 等于？",
      options: [
        { id: "o1", text: "3" },
        { id: "o2", text: "4" },
        { id: "o3", text: "5" },
        { id: "o4", text: "6" },
      ],
      correctOptionId: "o2",
      explanation: "2 + 2 = 4。",
      score: 30,
    },
    {
      type: "multiple",
      id: "q2",
      question: "以下哪些是偶数？",
      options: [
        { id: "o1", text: "2" },
        { id: "o2", text: "3" },
        { id: "o3", text: "4" },
        { id: "o4", text: "5" },
      ],
      correctOptionIds: ["o1", "o3"],
      explanation: "2 和 4 是偶数。",
      score: 30,
    },
    {
      type: "short",
      id: "q3",
      question: "写出一个质数。",
      referenceAnswer: "2（或 3、5、7 等）",
      score: 40,
    },
  ],
};

function test(name: string, run: () => void) {
  try {
    run();
    console.log(`[OK] ${name}`);
  } catch (error) {
    console.error(`[FAIL] ${name}`);
    throw error;
  }
}

test("单选题选中正确项得分，选中错误项不得分", () => {
  assert.equal(
    isQuestionCorrect(scene.questions[0], {
      questionId: "q1",
      selectedOptionIds: ["o2"],
    }),
    true,
  );
  assert.equal(
    isQuestionCorrect(scene.questions[0], {
      questionId: "q1",
      selectedOptionIds: ["o1"],
    }),
    false,
  );
});

test("多选题必须与正确集合完全一致，顺序无关", () => {
  assert.equal(
    isQuestionCorrect(scene.questions[1], {
      questionId: "q2",
      selectedOptionIds: ["o3", "o1"],
    }),
    true,
  );
  assert.equal(
    isQuestionCorrect(scene.questions[1], {
      questionId: "q2",
      selectedOptionIds: ["o1"],
    }),
    false,
  );
  assert.equal(
    isQuestionCorrect(scene.questions[1], {
      questionId: "q2",
      selectedOptionIds: ["o1", "o2", "o3"],
    }),
    false,
  );
});

test("简答题按用户自评计分", () => {
  assert.equal(
    isQuestionCorrect(scene.questions[2], {
      questionId: "q3",
      selectedOptionIds: [],
      shortAnswer: "3",
      shortSelfCorrect: true,
    }),
    true,
  );
  assert.equal(
    isQuestionCorrect(scene.questions[2], {
      questionId: "q3",
      selectedOptionIds: [],
      shortAnswer: "9",
      shortSelfCorrect: false,
    }),
    false,
  );
});

test("整套测验全对得满分 100，并统计正确题数", () => {
  const answers: Record<string, QuizAnswer> = {
    q1: { questionId: "q1", selectedOptionIds: ["o2"] },
    q2: { questionId: "q2", selectedOptionIds: ["o1", "o3"] },
    q3: {
      questionId: "q3",
      selectedOptionIds: [],
      shortAnswer: "2",
      shortSelfCorrect: true,
    },
  };

  const result = gradeQuiz(scene, answers);
  assert.equal(result.earned, 100);
  assert.equal(result.total, 100);
  assert.equal(result.correctCount, 3);
});

test("部分错误时只累计正确题目分数", () => {
  const answers: Record<string, QuizAnswer> = {
    q1: { questionId: "q1", selectedOptionIds: ["o1"] },
    q2: { questionId: "q2", selectedOptionIds: ["o1", "o3"] },
    q3: { questionId: "q3", selectedOptionIds: [] },
  };

  const result = gradeQuiz(scene, answers);
  assert.equal(result.earned, 30);
  assert.equal(result.correctCount, 1);
});

console.log("[DONE] quiz scoring tests passed");
