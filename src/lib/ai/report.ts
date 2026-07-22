// 报告生成 - 从问诊记录和维度分数装配一份 X 光报告

import { aggregateTotal, scoreDimensions } from "./analysis";
import type { DimensionScore, QAItem, Report } from "./types";

function collectByKind(history: QAItem[]) {
  const facts: string[] = [];
  const emotions: string[] = [];
  const judgments: string[] = [];
  const inferences: string[] = [];
  const reverse: string[] = [];
  for (const h of history) {
    const c = h.classified;
    if (!c) continue;
    facts.push(...c.facts);
    emotions.push(...c.emotions);
    judgments.push(...c.judgments);
    inferences.push(...c.inferences);
    reverse.push(...c.reverseEvidence);
  }
  return { facts, emotions, judgments, inferences, reverse };
}

function pickTopSignals(dims: DimensionScore[], factsFallback: string[]): string[] {
  const bucket: { score: number; text: string }[] = [];
  for (const d of dims) {
    for (const f of d.supportingFacts) {
      bucket.push({ score: d.score, text: f });
    }
  }
  bucket.sort((a, b) => b.score - a.score);
  const uniq: string[] = [];
  const seen = new Set<string>();
  for (const b of bucket) {
    if (seen.has(b.text)) continue;
    seen.add(b.text);
    uniq.push(b.text);
    if (uniq.length === 3) break;
  }
  while (uniq.length < 3 && factsFallback.length > 0) {
    const f = factsFallback.shift()!;
    if (!seen.has(f)) {
      uniq.push(f);
      seen.add(f);
    }
  }
  if (uniq.length === 0) {
    return [
      "暂无强信号：从你目前的描述来看，尚不足以判定为架空。",
      "但仍存在若干弱信号，值得未来 30 天持续观察。",
      "建议按下方"未来观察"清单记录事件。",
    ];
  }
  return uniq;
}

function buildHeadline(total: number): string {
  if (total <= 20) return "目前没有明显的架空信号，你可能想多了，但仍建议持续观察。";
  if (total <= 40) return "出现零散异常信号，还不构成架空，属于早期预警区间。";
  if (total <= 60) return "你正在从核心位置向边缘滑动，属于权力边缘化早期。";
  if (total <= 80) return "存在明显的架空趋势，核心权力与资源正在流失。";
  return "已进入深度架空状态，翻盘空间有限，需要立即决策。";
}

function reversalOf(total: number, reverseCount: number): "高" | "中" | "低" {
  const boost = reverseCount >= 2 ? 1 : 0;
  if (total <= 40) return "高";
  if (total <= 65) return boost ? "高" : "中";
  if (total <= 80) return boost ? "中" : "低";
  return "低";
}

export function generateReport(initial: string, history: QAItem[]): Report {
  const dims = scoreDimensions(history);
  const { total, level } = aggregateTotal(dims);
  const { facts, judgments, inferences, reverse } = collectByKind(history);

  const trendAnswer = history.find((h) => h.targetDimension === "trend")?.answer ?? "";
  const reverseAnswer = history.find((h) => h.targetDimension === "reverse")?.answer ?? "";
  const isTrend = total >= 50;
  const resourceDim = dims.find((d) => d.key === "resource")!;
  const replaceDim = dims.find((d) => d.key === "replace")!;

  const knownFacts = Array.from(new Set(facts)).slice(0, 6);
  const aiInferences = buildAIInferences(dims);
  const openAssumptions = buildAssumptions(judgments, inferences);

  const explanations = buildExplanations(dims);

  const report: Report = {
    headline: buildHeadline(total),
    totalScore: total,
    totalLevel: level,
    dimensions: dims,
    topSignals: pickTopSignals(dims, [...knownFacts]),
    trend: {
      verdict: isTrend ? "更接近趋势，而非偶然" : "更接近偶然，但存在苗头",
      frequency: isTrend ? "较高：多次重复出现" : "偶发：目前次数有限",
      duration:
        /(三个月|3个月|半年|一年|一直|持续)/.test(trendAnswer)
          ? "已持续 1 个月以上"
          : trendAnswer
            ? "持续时间较短或尚未明确"
            : "未获取到明确时间线",
      continuous: isTrend ? "多个维度同时出现负面信号" : "维度之间尚未连成一片",
      coreResource: resourceDim.score >= 50 ? "已涉及核心资源" : "尚未明显触及核心资源",
      successor: replaceDim.score >= 50 ? "已出现潜在承接者" : "暂未看到明确承接者",
    },
    explanations,
    knownFacts:
      knownFacts.length > 0
        ? knownFacts
        : ["你在问诊中提供的描述较多为感受和判断，可观察事实较少。"],
    inferences: aiInferences,
    openAssumptions,
    misjudgment: buildMisjudgment(judgments, inferences, reverse),
    reversalSpace: reversalOf(total, reverse.length),
    observeSignals: [
      "下属是否越来越多地被领导直接安排，绕过你",
      "你手上的核心资源（客户 / 项目 / 权限）是否继续被转移",
      "关键会议与关键决策，你是否仍稳定出现在名单中",
    ],
    dontDo: [
      "不要立刻找领导「问个清楚」——在信息不对称时容易加速出局。",
      "不要在同事面前抱怨或表达不满——会成为你被边缘化的「证据」。",
      "不要用赌气的方式主动放弃现有工作、权限或核心资源。",
    ],
    shouldDo: [
      "把最近 30 天的异常事件写成时间线，只写事实，不写情绪。",
      "有意识地重新出现在关键会议和关键决策的桌上，制造可见度。",
      "在内部和外部同时打开 Plan B，恢复议价空间。",
    ],
    actions: {
      in72h: [
        "整理事实时间线：过去 30 天所有异常事件，按时间排列。",
        "列出你手上剩余的核心资源清单（客户 / 项目 / 数据 / 权限）。",
        "识别出你在组织里最重要的 3 个关键人。",
      ],
      in7d: [
        "主动争取 1 次和直接上级的一对一沟通，只谈业务，不谈情绪。",
        "在 1 个重要会议或决策中主动承担一件可见的事情。",
        "更新一份对外简历 / 作品集，重建议价空间。",
      ],
      in30d: [
        "让至少一个新的关键人看到你的稳定输出。",
        "拿回或稳住至少一个核心资源的主导权。",
        "评估是否需要转岗、换团队或换公司，形成明确决策。",
      ],
    },
  };

  // 避免 initial 未使用告警（未来接入 LLM 时会传递）
  void initial;
  return report;
}

function buildAIInferences(dims: DimensionScore[]): string[] {
  const out: string[] = [];
  for (const d of dims) {
    if (d.score >= 55) {
      out.push(
        `【推断，非事实】${d.explain.replace("维度", "")} 可能意味着该维度上你正在流失位势。`,
      );
    }
  }
  if (out.length === 0) {
    out.push("【推断，非事实】当前信号不足以推断存在系统性架空。");
  }
  return out.slice(0, 4);
}

function buildAssumptions(judgments: string[], inferences: string[]): string[] {
  const out: string[] = [];
  for (const j of judgments.slice(0, 2)) {
    out.push(`「${j}」——这是你的定性判断，尚未被具体行为验证。`);
  }
  for (const i of inferences.slice(0, 2)) {
    out.push(`「${i}」——这是你的推测，需要更多可观察证据支持。`);
  }
  if (out.length === 0) {
    out.push("目前没有明显的未验证假设。继续保持只记录事实的习惯。");
  }
  return out;
}

function buildExplanations(dims: DimensionScore[]): string[] {
  const sorted = [...dims].sort((a, b) => b.score - a.score);
  const top = sorted[0];
  const set = new Set<string>();
  set.add("解释 A：组织结构 / 业务方向调整，导致你的岗位职责被动重组（可能性，非事实）。");
  if (top.key === "relation" || top.key === "power") {
    set.add("解释 B：上级对你的信任正在下降，正逐步减少你可触达的信息与决策（可能性，非事实）。");
  }
  if (top.key === "replace" || top.key === "resource") {
    set.add("解释 C：有人正在接替你的核心职责，替代关系可能已在形成（可能性，非事实）。");
  }
  set.add("解释 D：短期项目节奏变化 / 领导个人风格变化造成的假象（可能性，非事实）。");
  return Array.from(set).slice(0, 3);
}

function buildMisjudgment(
  judgments: string[],
  inferences: string[],
  reverse: string[],
): string {
  const parts: string[] = [];
  if (judgments.length > 0) {
    parts.push("你倾向于把「他对我不满」这类判断当作前提，但你没有对应的具体行为证据。");
  }
  if (inferences.length > 0) {
    parts.push("你把「所以他想让我走」这类推测直接当成结论，AI 无法据此判定他的真实意图。");
  }
  if (reverse.length > 0) {
    parts.push("你的描述中同时存在反向证据（例如仍然被单独交付重要事情），说明局势尚未定型。");
  }
  if (parts.length === 0) {
    parts.push("你的描述较克制，主要基于可观察事实，误判风险较低。");
  }
  parts.push("请只用可观察行为（会议、决策、资源流向、信息触达）作证据。");
  return parts.join(" ");
}