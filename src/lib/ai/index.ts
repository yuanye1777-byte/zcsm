// AI 服务门面 - 组合 classifier / interview / analysis / report
// 未来接入真实模型时，只需替换 export 的 aiService 实例即可。

import { classifyText } from "./classifier";
import { canFinishEarly, chooseNextQuestion } from "./interview";
import { generateReport } from "./report";
import type { AIService, Classified, NextQuestion, QAItem, Report } from "./types";

export const mockAiService: AIService = {
  async classify(text: string): Promise<Classified> {
    return classifyText(text);
  },
  async nextQuestion(initial: string, history: QAItem[]): Promise<NextQuestion> {
    return chooseNextQuestion(initial, history);
  },
  async generateReport(initial: string, history: QAItem[]): Promise<Report> {
    return generateReport(initial, history);
  },
};

export const aiService: AIService = mockAiService;

// 未来接入真实模型示例：
//   import { createRemoteAiService } from "./providers/deepseek";
//   export const aiService = createRemoteAiService({ apiKey: process.env.DEEPSEEK_KEY! });

export { canFinishEarly, chooseNextQuestion };
export * from "./types";