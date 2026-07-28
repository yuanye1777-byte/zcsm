// AI 访谈服务端函数 - 使用 Cloudflare Workers AI REST API 动态生成问题、分类回答、装配报告

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { generateReport as localReport } from "./report";
import { chooseNextQuestion as localNextQuestion, classifyAnswer as localClassify } from "./interview";
import type { Classified, Dimension, QAItem, Report } from "./types";

// NOTE: 系统提示词位于 ./prompts.server；在 handler 内动态 import，避免打进前端 bundle。

const DIMS = ["power", "resource", "info", "relation", "replace"] as const;

const ISSUE_ENUM = [
  "hollowing_out",
  "marginalization",
  "power_change",
  "resource_transfer",
  "information_loss",
  "trust_decline",
  "successor_forming",
  "loss_of_favor",
  "promotion_stagnation",
  "relationship_risk",
  "value_decline",
  "normal_adjustment",
  "org_restructure",
  "career_pivot",
  "unclear",
] as const;

// ------- 输入验证 -------
// 明确的体量上限：防止超长文本 / 超长历史被拼进 prompt，造成异常昂贵的 AI 调用。
const MAX_TEXT = 2000; // 单个用户输入字段最大字符数
const MAX_SHORT_TEXT = 500; // 分类片段等短字段
const MAX_LIST = 12; // 分类结果数组最大长度
const MAX_HISTORY = 20; // 访谈历史最大轮数

const snippet = () => z.string().max(MAX_SHORT_TEXT);

const ClassifiedSchema = z.object({
  facts: z.array(snippet()).max(MAX_LIST).default([]),
  emotions: z.array(snippet()).max(MAX_LIST).default([]),
  judgments: z.array(snippet()).max(MAX_LIST).default([]),
  inferences: z.array(snippet()).max(MAX_LIST).default([]),
  dimensions: z.array(z.enum(DIMS)).max(MAX_LIST).default([]),
  reverseEvidence: z.array(snippet()).max(MAX_LIST).default([]),
});

const QAItemSchema = z.object({
  question: z.string().max(MAX_TEXT),
  answer: z.string().max(MAX_TEXT),
  classified: ClassifiedSchema.optional(),
  targetDimension: z.string().max(64).optional(),
});

const InterviewInputSchema = z.object({
  initial: z.string().min(1).max(MAX_TEXT),
  history: z.array(QAItemSchema).max(MAX_HISTORY).default([]),
});

/**
 * 消耗一次 AI 调用配额；超出限额时返回 false，调用方回退到本地启发式引擎，
 * 不会向付费 AI 服务发起请求。
 */
async function allowAiCall(label: string): Promise<boolean> {
  try {
    const { consumeAiQuota, getClientKey } = await import("./rate-limit.server");
    const allowed = consumeAiQuota(getClientKey());
    if (!allowed) console.warn(`[ai] quota exceeded, using local engine for ${label}`);
    return allowed;
  } catch {
    return true;
  }
}

// ------- 服务端函数 -------

export const classifyAnswerFn = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({
      text: z.string().min(1).max(MAX_TEXT),
      question: z.string().max(MAX_TEXT).optional(),
    }).parse(input),
  )
  .handler(async ({ data }): Promise<Classified> => {
    try {
      if (!(await allowAiCall("classifyAnswerFn"))) return localClassify(data.text);
      const { generateText, NoObjectGeneratedError, Output } = await import("ai");
      const {
        createCloudflareAiGatewayProvider,
        requireCloudflareAccountId,
        requireCloudflareApiToken,
        requireCloudflareAiModel,
      } = await import("./cloudflare.gateway.server");
      const { CLASSIFIER_SYSTEM_PROMPT } = await import("./prompts.server");
      const gateway = createCloudflareAiGatewayProvider(
        requireCloudflareAccountId(),
        requireCloudflareApiToken(),
      );
      const model = gateway(requireCloudflareAiModel());

      const prompt = `${data.question ? `AI 上一个问题：${data.question}\n` : ""}用户回答：${data.text}`;

      try {
        const { output } = await generateText({
          model,
          system: CLASSIFIER_SYSTEM_PROMPT,
          prompt,
          output: Output.object({ schema: ClassifiedSchema }),
        });
        return normalizeClassified(output);
      } catch (error) {
        if (NoObjectGeneratedError.isInstance(error)) {
          const parsed = tryParseJson(error.text ?? "");
          if (parsed) return normalizeClassified(ClassifiedSchema.parse(parsed));
        }
        throw error;
      }
    } catch (error) {
      console.warn("classifyAnswerFn fallback to local:", (error as Error).message);
      return localClassify(data.text);
    }
  });

export const nextTurnFn = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => InterviewInputSchema.parse(input))
  .handler(async ({ data }) => {
    try {
      if (!(await allowAiCall("nextTurnFn"))) {
        const local = localNextQuestion(data.initial, data.history as QAItem[]);
        return {
          done: local.done,
          question: local.question ?? null,
          targetDimension: (local.targetDimension ?? null) as string | null,
        };
      }
      const { generateText, NoObjectGeneratedError, Output } = await import("ai");
      const {
        createCloudflareAiGatewayProvider,
        requireCloudflareAccountId,
        requireCloudflareApiToken,
        requireCloudflareAiModel,
      } = await import("./cloudflare.gateway.server");
      const { INTERVIEWER_SYSTEM_PROMPT, formatHistoryForPrompt } = await import(
        "./prompts.server"
      );
      const gateway = createCloudflareAiGatewayProvider(
        requireCloudflareAccountId(),
        requireCloudflareApiToken(),
      );
      const model = gateway(requireCloudflareAiModel());

      const schema = z.object({
        status: z.enum(["interviewing", "ready_for_report"]),
        nextQuestion: z.string().nullable(),
        targetDimension: z.enum([...DIMS, "clarify", "reverse", "trend", "general"]).nullable(),
        reason: z.string().nullable(),
        confidence: z.number().nullable(),
        informationSufficiency: z.number().nullable().optional(),
        detectedIssues: z
          .array(
            z.object({
              type: z.enum(ISSUE_ENUM),
              confidence: z.number(),
            }),
          )
          .optional()
          .default([]),
      });

      const prompt = `${formatHistoryForPrompt(data.initial, data.history as QAItem[])}

请根据上面的完整历史，输出下一步动作。
- 如果需要继续访谈：status = "interviewing"，nextQuestion 是你根据当前信息缺口动态生成的下一个问题，
  targetDimension 说明这个问题主要在补哪个维度或类型的信息，confidence 是你当前对最终判断的信心（0~1）。
- 如果信息已经足够：status = "ready_for_report"，nextQuestion 设为 null。
- detectedIssues 是你当前识别的候选问题类型（可多个），每一项 type 只能取自：
  ${ISSUE_ENUM.join(", ")}，confidence 为 0~1。
- informationSufficiency 是当前信息完整度 0~1（内部字段，不会展示给用户）。
- reason 简短说明你为什么现在选这个问题（内部字段，不会展示给用户）。`;

      let parsed: z.infer<typeof schema> | null = null;
      try {
        const { output } = await generateText({
          model,
          system: INTERVIEWER_SYSTEM_PROMPT,
          prompt,
          output: Output.object({ schema }),
        });
        parsed = output;
      } catch (error) {
        if (NoObjectGeneratedError.isInstance(error)) {
          const raw = tryParseJson(error.text ?? "");
          if (raw) parsed = schema.parse(raw);
        }
        if (!parsed) throw error;
      }

      // 防重复：如果 AI 又出了一个已经问过的问题，退回到本地补维度逻辑
      if (
        parsed.status === "interviewing" &&
        parsed.nextQuestion &&
        data.history.some((h) => h.question.trim() === parsed!.nextQuestion!.trim())
      ) {
        const local = localNextQuestion(data.initial, data.history as QAItem[]);
        return {
          done: local.done,
          question: local.question ?? null,
          targetDimension: (local.targetDimension ?? null) as string | null,
        };
      }

      // 只向前端返回展示所需字段；detectedIssues / informationSufficiency / reason / confidence 只保留在服务端日志。
      if (process.env.NODE_ENV !== "production") {
        console.log("[interview] server-side context", {
          detectedIssues: parsed.detectedIssues,
          informationSufficiency: parsed.informationSufficiency,
          confidence: parsed.confidence,
          reason: parsed.reason,
        });
      }
      return {
        done: parsed.status === "ready_for_report",
        question: parsed.nextQuestion,
        targetDimension: parsed.targetDimension,
      };
    } catch (error) {
      console.warn("nextTurnFn fallback to local:", (error as Error).message);
      const local = localNextQuestion(data.initial, data.history as QAItem[]);
      return {
        done: local.done,
        question: local.question ?? null,
        targetDimension: (local.targetDimension ?? null) as string | null,
      };
    }
  });

export const generateReportFn = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => InterviewInputSchema.parse(input))
  .handler(async ({ data }): Promise<Report> => {
    try {
      if (!(await allowAiCall("generateReportFn"))) {
        return localReport(data.initial, data.history as QAItem[]);
      }
      const { generateText } = await import("ai");
      const {
        createCloudflareAiGatewayProvider,
        requireCloudflareAccountId,
        requireCloudflareApiToken,
        requireCloudflareAiModel,
      } = await import("./cloudflare.gateway.server");
      const { REPORT_SYSTEM_PROMPT, formatHistoryForPrompt } = await import(
        "./prompts.server"
      );
      const gateway = createCloudflareAiGatewayProvider(
        requireCloudflareAccountId(),
        requireCloudflareApiToken(),
      );
      const model = gateway(requireCloudflareAiModel());

      const prompt = `${formatHistoryForPrompt(data.initial, data.history as QAItem[])}

请基于以上完整访谈生成 JSON 格式的「AI 职场 X 光报告」，字段必须严格如下：
{
  "headline": string,
  "mainIssue": { "type": string, "label": string, "confidence": number },
  "secondaryIssues": [ { "type": string, "label": string, "confidence": number } ],
  "potentialRisks": [ { "type": string, "label": string, "confidence": number } ],
  "totalScore": number 0-100,
  "totalLevel": string,
  "dimensions": [ { "key": "power"|"resource"|"info"|"relation"|"replace",
                    "score": number, "level": string, "explain": string,
                    "supportingFacts": string[], "reverseFacts": string[] }, x5 ],
  "topSignals": string[3],
  "trend": { "verdict": string, "frequency": string, "duration": string,
             "continuous": string, "coreResource": string, "successor": string },
  "futureTrend": {
     "in30d": { "risk": "上升"|"稳定"|"下降", "note": string },
     "in3m": string[3]
  },
  "explanations": string[3],
  "knownFacts": string[],
  "inferences": string[],
  "openAssumptions": string[],
  "misjudgment": string,
  "reversalSpace": "高"|"中"|"低",
  "observeSignals": string[3],
  "dontDo": string[3],
  "shouldDo": string[3],
  "actions": { "in72h": string[3], "in7d": string[3], "in30d": string[3] }
}
mainIssue.type / secondaryIssues[].type / potentialRisks[].type 只能取自：
${ISSUE_ENUM.join(", ")}。label 用简体中文写完整名称。
只输出 JSON，不要 markdown 代码块。`;

      const { text } = await generateText({
        model,
        system: REPORT_SYSTEM_PROMPT,
        prompt,
      });

      const parsed = tryParseJson(text);
      if (parsed && looksLikeReport(parsed)) {
        return sanitizeReport(parsed);
      }
      throw new Error("AI 报告 JSON 解析失败");
    } catch (error) {
      console.warn("generateReportFn fallback to local:", (error as Error).message);
      return localReport(data.initial, data.history as QAItem[]);
    }
  });

// ------- helpers -------

function tryParseJson(text: string): unknown | null {
  if (!text) return null;
  const trimmed = text.trim().replace(/^```json\s*/i, "").replace(/```\s*$/i, "");
  try {
    return JSON.parse(trimmed);
  } catch {
    const match = trimmed.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        return JSON.parse(match[0]);
      } catch {
        return null;
      }
    }
    return null;
  }
}

function normalizeClassified(c: z.infer<typeof ClassifiedSchema>): Classified {
  return {
    facts: c.facts.slice(0, 8),
    emotions: c.emotions.slice(0, 6),
    judgments: c.judgments.slice(0, 6),
    inferences: c.inferences.slice(0, 6),
    dimensions: Array.from(new Set(c.dimensions)) as Dimension[],
    reverseEvidence: c.reverseEvidence.slice(0, 6),
  };
}

function looksLikeReport(x: unknown): x is Record<string, unknown> {
  if (!x || typeof x !== "object") return false;
  const o = x as Record<string, unknown>;
  return (
    typeof o.headline === "string" &&
    typeof o.totalScore === "number" &&
    Array.isArray(o.dimensions) &&
    Array.isArray(o.topSignals)
  );
}

function sanitizeReport(raw: Record<string, unknown>): Report {
  const r = raw as unknown as Report;
  // 确保维度按固定顺序，缺失补齐
  const byKey = new Map(r.dimensions?.map((d) => [d.key, d]) ?? []);
  const dims = DIMS.map(
    (k) =>
      byKey.get(k) ?? {
        key: k,
        score: 20,
        level: "正常状态",
        explain: `${k} 维度信息不足`,
        supportingFacts: [],
        reverseFacts: [],
      },
  );
  return {
    ...r,
    totalScore: Math.max(0, Math.min(100, Math.round(r.totalScore))),
    dimensions: dims,
    topSignals: (r.topSignals ?? []).slice(0, 3),
    explanations: (r.explanations ?? []).slice(0, 3),
    knownFacts: r.knownFacts ?? [],
    inferences: r.inferences ?? [],
    openAssumptions: r.openAssumptions ?? [],
    observeSignals: (r.observeSignals ?? []).slice(0, 3),
    dontDo: (r.dontDo ?? []).slice(0, 3),
    shouldDo: (r.shouldDo ?? []).slice(0, 3),
    actions: {
      in72h: (r.actions?.in72h ?? []).slice(0, 3),
      in7d: (r.actions?.in7d ?? []).slice(0, 3),
      in30d: (r.actions?.in30d ?? []).slice(0, 3),
    },
    mainIssue: r.mainIssue,
    secondaryIssues: (r.secondaryIssues ?? []).slice(0, 4),
    potentialRisks: (r.potentialRisks ?? []).slice(0, 4),
    futureTrend: r.futureTrend
      ? {
          in30d: r.futureTrend.in30d,
          in3m: (r.futureTrend.in3m ?? []).slice(0, 3),
        }
      : undefined,
  };
}