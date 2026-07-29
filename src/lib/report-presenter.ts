// 展示层适配：只做文案清洗与信息层级整理，不改变任何分析数据或评分。
import type { Dimension, Report } from "@/lib/ai/types";

// 用户端可读的维度名称（仅展示用，不改变数据结构中的 key）
export const FRIENDLY_DIMENSION_LABEL: Record<Dimension, string> = {
  power: "决策参与",
  resource: "核心资源",
  info: "信息透明度",
  relation: "关键关系",
  replace: "岗位替代信号",
};

// 需要在用户端隐藏的内部分析标注
const INTERNAL_MARKERS = [
  "【推断，非事实】",
  "（可能性，非事实）",
  "(可能性，非事实)",
  "（推断，非事实）",
  "推断，非事实",
  "可能性，非事实",
  "人工智能推断",
  "模型推断",
  "系统判断",
  "系统性框架空",
  "AI 无法直接判断领导真实想法",
  "AI无法直接判断领导真实想法",
  "AI 无法直接判断领导的真实想法",
  "AI 无法判断",
  "AI无法判断",
  "AI 推断",
  "AI推断",
  "非事实",
];

export function cleanCopy(text: string): string {
  let out = text ?? "";
  for (const m of INTERNAL_MARKERS) out = out.split(m).join("");
  return out
    // 移除任何残留的内部分析标签，例如【推断】【AI 分析】（模型推断）（系统判断）
    .replace(/[【\[(（]\s*(AI|人工智能|模型|系统)?\s*[^】\])）]{0,12}(推断|非事实|系统判断|模型判断)[^】\])）]{0,12}\s*[】\])）]/g, "")
    .replace(/^[\s：:，,。、·\-—]+/, "")
    .replace(/[，,、]\s*(?=。)/g, "")
    .replace(/\s{2,}/g, " ")
    .replace(/^AI\s*/, "")
    .trim();
}

export function cleanList(items: string[] | undefined): string[] {
  return (items ?? []).map(cleanCopy).filter((s) => s.length > 0);
}

const ORDINALS = ["一", "二", "三", "四", "五"];

// 「解释 A：xxx，yyy。」→ { title: "可能性一：xxx", detail: "yyy。" }
export function toPossibilities(
  explanations: string[],
): { title: string; detail: string }[] {
  return cleanList(explanations)
    .slice(0, 3)
    .map((raw, i) => {
      const body = raw.replace(/^解释\s*[A-Za-z]\s*[:：]\s*/, "");
      const sep = body.search(/[，,]/);
      const head = sep > 0 ? body.slice(0, sep) : body;
      const rest = sep > 0 ? body.slice(sep + 1).trim() : "";
      return {
        title: `可能性${ORDINALS[i] ?? i + 1}：${head.replace(/[。.]$/, "")}`,
        detail: rest,
      };
    });
}

export const REPORT_DISCLAIMER =
  "本报告基于你提供的事实和可观察行为进行分析，不代表对他人主观意图的判断。";

export const JUDGEMENT_NOTE =
  "以下判断基于你目前提供的信息，仅代表当前阶段的可能性分析，后续需要通过实际行为继续验证。";

export const POSSIBILITY_NOTE =
  "以上是基于目前信息的可能性分析，后续需要通过实际行为继续验证。";

export function reversalHint(space: Report["reversalSpace"]): string {
  if (space === "高")
    return "目前仍有较大空间：通过增加关键项目参与度、恢复核心资源掌控和提高决策可见度，可以改变局面。";
  if (space === "中")
    return "仍有可调整的余地，但需要在近期主动争取关键项目与决策的参与机会。";
  return "可调整空间有限，建议在稳住现有资源的同时，同步准备其他选择。";
}
