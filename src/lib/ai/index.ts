// AI 服务门面 - 现在完全走 Lovable AI Gateway 服务端函数
// 本地 heuristics 只作为服务端调用失败时的兜底（在 *.functions.ts 内部）

import {
  classifyAnswerFn,
  generateReportFn,
  nextTurnFn,
} from "./interview.functions";
import { canFinishEarly, chooseNextQuestion, classifyAnswer } from "./interview";
import type {
  AIService,
  Classified,
  Dimension,
  NextQuestion,
  QAItem,
  Report,
} from "./types";

export const aiService: AIService = {
  async classify(text: string): Promise<Classified> {
    return classifyAnswerFn({ data: { text } });
  },
  async nextQuestion(initial: string, history: QAItem[]): Promise<NextQuestion> {
    const res = await nextTurnFn({ data: { initial, history } });
    if (res.done) {
      return { done: true, reason: res.reason ?? undefined };
    }
    return {
      done: false,
      question: res.question ?? undefined,
      targetDimension: (res.targetDimension ?? undefined) as
        | Dimension
        | "clarify"
        | "reverse"
        | "trend"
        | undefined,
      reason: res.reason ?? undefined,
    };
  },
  async generateReport(initial: string, history: QAItem[]): Promise<Report> {
    return generateReportFn({ data: { initial, history } });
  },
};

export { canFinishEarly, chooseNextQuestion, classifyAnswer };
export * from "./types";