// AI 服务接口 - 未来可替换为真实 API（DeepSeek / 豆包 / Kimi / GPT 等）
//
// 使用方式：
//   import { aiService } from "@/lib/ai-service";
//   const q = await aiService.nextQuestion(history);
//   const report = await aiService.generateReport(history);
//
// 接入真实模型时，只需实现下面的 AIService 接口并替换默认导出。

export type QAItem = { question: string; answer: string };

export type Dimension = "power" | "resource" | "info" | "relation" | "replace";

export const DIMENSION_LABEL: Record<Dimension, string> = {
  power: "权力",
  resource: "资源",
  info: "信息",
  relation: "关系",
  replace: "替代风险",
};

export interface DimensionScore {
  key: Dimension;
  score: number; // 0-100
  level: string;
  explain: string;
}

export interface Report {
  headline: string;
  totalScore: number;
  totalLevel: string;
  dimensions: DimensionScore[];
  topSignals: string[];
  trend: {
    verdict: string;
    frequency: string;
    duration: string;
    continuous: string;
    coreResource: string;
    successor: string;
  };
  explanations: string[];
  misjudgment: string;
  reversalSpace: "高" | "中" | "低";
  observeSignals: string[];
  dontDo: string[];
  shouldDo: string[];
  actions: { in72h: string[]; in7d: string[]; in30d: string[] };
}

export interface AIService {
  nextQuestion(initial: string, history: QAItem[]): Promise<{ done: boolean; question?: string }>;
  generateReport(initial: string, history: QAItem[]): Promise<Report>;
}

/* -------------------- 模拟 AI 实现 -------------------- */

const QUESTION_BANK: { q: string; tag: Dimension }[] = [
  { q: "你最近的核心工作，跟三个月前相比，是变多、变少，还是几乎没变？请举一个最近的具体例子。", tag: "power" },
  { q: "有没有过去应该由你决定的事情，最近开始由别人拍板？如果有，是哪一类决策？", tag: "power" },
  { q: "领导最近有没有绕过你，直接安排你的下属做事？大约多久发生一次？", tag: "relation" },
  { q: "最近有没有一些本该第一时间告诉你的信息，你却是从别人那里、或者会议上才知道？", tag: "info" },
  { q: "你原来负责的核心资源（客户 / 项目 / 预算 / 数据 / 系统权限），最近有没有被转移或者分给别人一部分？", tag: "resource" },
  { q: "团队里最近有没有出现一个人，开始接触你原本熟悉的核心业务或人脉？", tag: "replace" },
  { q: "上面这些变化，大概是从什么时候开始的？是最近两周，还是持续了一两个月以上？", tag: "power" },
  { q: "有没有反过来的证据？比如领导最近仍然把某些重要事情单独交给你、或者在公开场合肯定过你？", tag: "relation" },
  { q: "关于你刚才提到的判断，你觉得哪些是你亲眼看到 / 亲耳听到的事实，哪些其实是你的推测？", tag: "info" },
];

function pick<T>(arr: T[], seed: number): T {
  return arr[seed % arr.length];
}

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function scoreFromText(text: string, keywords: string[]): number {
  let s = 0;
  for (const k of keywords) {
    if (text.includes(k)) s += 12;
  }
  // 情绪词略微降低（避免情绪当事实）
  for (const k of ["觉得", "感觉", "可能", "好像", "应该是"]) {
    if (text.includes(k)) s -= 2;
  }
  return Math.max(0, Math.min(100, 25 + s + (hash(text) % 15)));
}

function levelOf(score: number): string {
  if (score <= 20) return "正常";
  if (score <= 40) return "轻度异常";
  if (score <= 60) return "权力边缘化";
  if (score <= 80) return "高风险架空";
  return "深度架空";
}

export const mockAiService: AIService = {
  async nextQuestion(_initial, history) {
    // 每次动态挑一个未问过的问题；根据上一轮回答长度调整方向
    const asked = new Set(history.map((h) => h.question));
    // 若最近一轮回答里含有"推测"倾向，追问一次澄清
    const last = history[history.length - 1];
    if (last) {
      const guessy = /(看我不顺眼|针对我|排挤|故意|就是想|肯定是)/.test(last.answer);
      const clarifyQ = `你刚才提到「${last.answer.slice(0, 24)}${last.answer.length > 24 ? "…" : ""}」——这是你的判断还是具体发生过的事？可以描述 1-2 个具体行为吗？`;
      if (guessy && !asked.has(clarifyQ)) {
        return { done: false, question: clarifyQ };
      }
    }
    for (const item of QUESTION_BANK) {
      if (!asked.has(item.q)) return { done: false, question: item.q };
    }
    return { done: true };
  },

  async generateReport(initial, history) {
    const all = initial + " " + history.map((h) => h.answer).join(" ");
    const dims: DimensionScore[] = [
      {
        key: "power",
        score: scoreFromText(all, ["决策", "拍板", "不让我", "不再由我", "变少", "被拿走", "绕过"]),
        level: "",
        explain: "根据你描述的决策权和核心工作变化综合评估。",
      },
      {
        key: "resource",
        score: scoreFromText(all, ["项目", "客户", "预算", "权限", "转移", "交给", "分走"]),
        level: "",
        explain: "根据核心资源是否被转移、是否出现新的承接者综合评估。",
      },
      {
        key: "info",
        score: scoreFromText(all, ["不知道", "没通知", "最后才", "会议", "群里", "别人告诉我"]),
        level: "",
        explain: "根据关键信息触达速度与渠道变化综合评估。",
      },
      {
        key: "relation",
        score: scoreFromText(all, ["领导", "不找我", "绕过", "冷淡", "不再", "私下"]),
        level: "",
        explain: "根据与关键上级 / 同级的互动频率与信任信号综合评估。",
      },
      {
        key: "replace",
        score: scoreFromText(all, ["新人", "接手", "同事", "顶替", "熟悉我的", "对接我的"]),
        level: "",
        explain: "根据是否已经出现潜在承接者、承接深度综合评估。",
      },
    ].map((d) => ({ ...d, level: levelOf(d.score) }));

    const totalScore = Math.round(dims.reduce((a, b) => a + b.score, 0) / dims.length);
    const totalLevel = levelOf(totalScore);

    const headline =
      totalScore <= 20
        ? "目前没有明显的架空信号，你可能想多了，但仍建议持续观察。"
        : totalScore <= 40
          ? "出现零散异常信号，还不构成架空，但值得警觉。"
          : totalScore <= 60
            ? "你正在从核心位置向边缘滑动，属于权力边缘化早期。"
            : totalScore <= 80
              ? "存在明显的架空趋势，核心权力和资源正在流失。"
              : "已进入深度架空状态，翻盘空间有限，需要立即决策。";

    const userFacts = history
      .map((h) => h.answer.trim())
      .filter((a) => a.length > 6)
      .slice(0, 6);

    const topSignals =
      userFacts.length > 0
        ? userFacts.slice(0, 3).map((f, i) => `信号 ${i + 1}：${f}`)
        : [
            "信号 1：核心工作出现减少迹象",
            "信号 2：关键信息触达延迟",
            "信号 3：出现潜在业务承接者",
          ];

    return {
      headline,
      totalScore,
      totalLevel,
      dimensions: dims,
      topSignals,
      trend: {
        verdict: totalScore >= 50 ? "更接近趋势，而非偶然" : "更接近偶然，但存在苗头",
        frequency: totalScore >= 50 ? "较高，多次重复出现" : "偶发",
        duration: /月|季度|半年|一年/.test(all) ? "已持续 1 个月以上" : "持续时间较短或未明确",
        continuous: totalScore >= 50 ? "多个维度连续出现" : "维度之间尚未连成一片",
        coreResource: dims.find((d) => d.key === "resource")!.score >= 50 ? "涉及核心资源" : "尚未明显触及核心资源",
        successor: dims.find((d) => d.key === "replace")!.score >= 50 ? "已出现潜在承接者" : "暂未看到明确承接者",
      },
      explanations: [
        "解释 A：组织结构 / 业务方向发生调整，你的岗位职责被动重组（可能性分析，非事实）。",
        "解释 B：上级对你的信任正在下降，正逐步减少你可触达的信息与决策（可能性分析，非事实）。",
        "解释 C：有人正在接替你的核心职责，替代关系可能已在形成（可能性分析，非事实）。",
      ],
      misjudgment:
        "你最容易犯的错误是：把「领导态度」当成「事实」，把「一两次冷落」放大成「整体判断」。请只用可观察的行为（会议、决策、资源流向、信息触达）作证据。",
      reversalSpace: totalScore <= 40 ? "高" : totalScore <= 70 ? "中" : "低",
      observeSignals: [
        "接下来 30 天：你的下属是否越来越多地被领导直接安排",
        "接下来 30 天：你的核心资源（客户/项目/权限）是否继续被转移",
        "接下来 30 天：关键会议、关键决策是否仍然把你排在圈内",
      ],
      dontDo: [
        "不要立刻找领导「问个清楚」——在信息不对称时容易加速出局。",
        "不要在同事面前抱怨或表达不满——会成为你被边缘化的「证据」。",
        "不要用赌气的方式主动放弃现有工作或权限。",
      ],
      shouldDo: [
        "把最近 30 天的异常事件写成时间线，只写事实，不写情绪。",
        "有意识地重新出现在关键会议和关键决策的桌上，制造可见度。",
        "在内部或外部同时打开 Plan B，恢复议价空间。",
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
          "评估是否需要转岗、换团队或换公司，形成明确的决策。",
        ],
      },
    };
  },
};

export const aiService: AIService = mockAiService;

// 未来接入真实模型示例：
// export const aiService: AIService = createRemoteAiService({ provider: "deepseek", apiKey: "..." });