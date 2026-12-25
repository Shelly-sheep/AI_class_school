"use client";

import { useMemo, useState } from "react";
import {
  ArrowRightIcon,
  CheckCircle2Icon,
  RotateCcwIcon,
  XCircleIcon,
} from "lucide-react";
import { cn } from "cn";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  getCorrectOptionIds,
  gradeQuiz,
  isQuestionCorrect,
  type QuizAnswer,
} from "@/lib/quiz/scoring";
import type { QuizScene as QuizSceneType } from "@/lib/types/classroom";

export function QuizScene({
  scene,
  onContinue,
}: {
  scene: QuizSceneType;
  onContinue?: () => void;
}) {
  const [questionIndex, setQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, QuizAnswer>>({});
  const [selected, setSelected] = useState<string[]>([]);
  const [shortAnswer, setShortAnswer] = useState("");
  const [revealed, setRevealed] = useState(false);
  const [finished, setFinished] = useState(false);

  const question = scene.questions[questionIndex];
  const currentAnswer = answers[question.id];
  const correctOptionIds = getCorrectOptionIds(question);
  const result = useMemo(
    () => (finished ? gradeQuiz(scene, answers) : null),
    [answers, finished, scene],
  );

  const canSubmit =
    question.type === "short"
      ? shortAnswer.trim().length > 0
      : selected.length > 0;

  function toggleOption(optionId: string) {
    if (revealed) return;
    if (question.type === "single") {
      setSelected([optionId]);
      return;
    }
    setSelected((current) =>
      current.includes(optionId)
        ? current.filter((id) => id !== optionId)
        : [...current, optionId],
    );
  }

  function submitAnswer() {
    if (!canSubmit || revealed) return;

    setAnswers((current) => ({
      ...current,
      [question.id]: {
        questionId: question.id,
        selectedOptionIds:
          question.type === "short" ? [] : selected,
        shortAnswer:
          question.type === "short" ? shortAnswer.trim() : undefined,
      },
    }));
    setRevealed(true);
  }

  function selfGrade(correct: boolean) {
    setAnswers((current) => ({
      ...current,
      [question.id]: {
        ...current[question.id],
        questionId: question.id,
        selectedOptionIds: [],
        shortAnswer: shortAnswer.trim(),
        shortSelfCorrect: correct,
      },
    }));
  }

  function goNext() {
    if (questionIndex >= scene.questions.length - 1) {
      setFinished(true);
      return;
    }
    setQuestionIndex((index) => index + 1);
    setSelected([]);
    setShortAnswer("");
    setRevealed(false);
  }

  function restart() {
    setQuestionIndex(0);
    setAnswers({});
    setSelected([]);
    setShortAnswer("");
    setRevealed(false);
    setFinished(false);
  }

  if (finished && result) {
    return (
      <div className="space-y-4 rounded-xl border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-medium text-muted-foreground uppercase">
              Quiz Result
            </p>
            <h2 className="text-2xl font-semibold">{scene.title}</h2>
          </div>
          <Badge variant={result.earned === result.total ? "default" : "secondary"}>
            {result.earned} / {result.total} 分
          </Badge>
        </div>

        <div className="h-2 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full bg-primary transition-all"
            style={{
              width: `${result.total === 0 ? 0 : Math.round((result.earned / result.total) * 100)}%`,
            }}
          />
        </div>

        <ul className="space-y-2">
          {scene.questions.map((item, index) => {
            const itemResult = result.results[index];
            return (
              <li
                key={item.id}
                className="flex items-start gap-2 rounded-lg border p-3 text-sm"
              >
                {itemResult.correct ? (
                  <CheckCircle2Icon className="mt-0.5 size-4 shrink-0 text-primary" />
                ) : (
                  <XCircleIcon className="mt-0.5 size-4 shrink-0 text-destructive" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-medium">
                    {index + 1}. {item.question}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    得分 {itemResult.earned} / {itemResult.maxScore}
                  </p>
                </div>
                {!itemResult.correct ? (
                  <span className="text-xs text-muted-foreground">
                    已记录
                  </span>
                ) : null}
              </li>
            );
          })}
        </ul>

        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={restart}>
            <RotateCcwIcon />
            重做
          </Button>
          {onContinue ? (
            <Button type="button" onClick={onContinue}>
              继续下一节
              <ArrowRightIcon />
            </Button>
          ) : null}
        </div>
      </div>
    );
  }

  const answeredCorrectly =
    revealed && isQuestionCorrect(question, currentAnswer);
  const waitingSelfGrade =
    question.type === "short" &&
    revealed &&
    currentAnswer?.shortSelfCorrect === undefined;

  return (
    <div className="space-y-4 rounded-xl border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-medium text-muted-foreground uppercase">
            Quiz · 第 {questionIndex + 1} / {scene.questions.length} 题
          </p>
          <h2 className="text-xl font-semibold">{scene.title}</h2>
        </div>
        <Badge variant="outline">
          {question.type === "single"
            ? "单选"
            : question.type === "multiple"
              ? "多选"
              : "简答"}
          {" · "}
          {question.score} 分
        </Badge>
      </div>

      <p className="text-lg font-medium">{question.question}</p>

      {question.type === "short" ? (
        <Textarea
          value={shortAnswer}
          onChange={(event) => setShortAnswer(event.target.value)}
          disabled={revealed}
          placeholder="输入你的答案"
          rows={3}
        />
      ) : (
        <div className="grid gap-2">
          {question.options.map((option) => {
            const picked = selected.includes(option.id);
            const isCorrectOption = correctOptionIds.includes(option.id);
            const showCorrect = revealed && isCorrectOption;
            const showWrong = revealed && picked && !isCorrectOption;

            return (
              <button
                key={option.id}
                type="button"
                disabled={revealed}
                onClick={() => toggleOption(option.id)}
                className={cn(
                  "flex items-center gap-3 rounded-lg border px-4 py-3 text-left text-sm transition-colors",
                  showCorrect
                    ? "border-primary bg-primary/10"
                    : showWrong
                      ? "border-destructive bg-destructive/10"
                      : picked
                        ? "border-primary bg-primary/5"
                        : "hover:bg-muted/50",
                )}
              >
                <span
                  className={cn(
                    "flex size-5 shrink-0 items-center justify-center rounded-full border text-xs",
                    picked
                      ? "border-primary bg-primary text-primary-foreground"
                      : "text-muted-foreground",
                  )}
                >
                  {option.id.split("_").at(-1)}
                </span>
                <span className="flex-1">{option.text}</span>
                {showCorrect ? (
                  <CheckCircle2Icon className="size-4 text-primary" />
                ) : null}
                {showWrong ? (
                  <XCircleIcon className="size-4 text-destructive" />
                ) : null}
              </button>
            );
          })}
        </div>
      )}

      {revealed ? (
        <div className="space-y-3 rounded-lg border bg-muted/30 p-3">
          <div className="flex items-center gap-2">
            {waitingSelfGrade ? (
              <>
                <ArrowRightIcon className="size-4 text-muted-foreground" />
                <span className="text-sm font-medium">等待自评</span>
              </>
            ) : answeredCorrectly ? (
              <>
                <CheckCircle2Icon className="size-4 text-primary" />
                <span className="text-sm font-medium">回答正确</span>
              </>
            ) : (
              <>
                <XCircleIcon className="size-4 text-destructive" />
                <span className="text-sm font-medium">回答错误</span>
              </>
            )}
          </div>

          {question.type === "short" ? (
            <div className="space-y-2 text-sm">
              <p>
                <span className="font-medium">参考答案：</span>
                {question.referenceAnswer}
              </p>
              <p className="text-xs text-muted-foreground">
                简答题由你自评是否答对。
              </p>
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={
                    currentAnswer?.shortSelfCorrect === true
                      ? "default"
                      : "outline"
                  }
                  onClick={() => selfGrade(true)}
                >
                  我答对了
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={
                    currentAnswer?.shortSelfCorrect === false
                      ? "destructive"
                      : "outline"
                  }
                  onClick={() => selfGrade(false)}
                >
                  没答对
                </Button>
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              {question.explanation}
            </p>
          )}
        </div>
      ) : null}

      <div className="flex justify-end gap-2">
        {!revealed ? (
          <Button type="button" onClick={submitAnswer} disabled={!canSubmit}>
            提交答案
          </Button>
        ) : (
          <Button
            type="button"
            onClick={goNext}
            disabled={
              question.type === "short" &&
              currentAnswer?.shortSelfCorrect === undefined
            }
          >
            {questionIndex >= scene.questions.length - 1
              ? "查看成绩"
              : "下一题"}
            <ArrowRightIcon />
          </Button>
        )}
      </div>
    </div>
  );
}
