import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
  aiService,
  canFinishEarly,
  DIMENSION_LABEL,
  STATEMENT_LABEL,
  type Classified,
  type QAItem,
  type Report,
} from "@/lib/ai";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "AI职场X光｜看见你没看见的职场变化" },
      {
        name: "description",
        content:
          "AI职场X光——通过权力、资源、信息、关系、替代风险五个维度，帮你判断自己是否正在被架空、边缘化或面临替代风险。",
      },
      { property: "og:title", content: "AI职场X光｜被架空检测器" },
      {
        property: "og:description",
        content: "输入你的职场处境，AI 用五个维度帮你完成一次职场 X 光扫描。",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

type Stage = "home" | "interview" | "scanning" | "report";

function Index() {
  const [stage, setStage] = useState<Stage>("home");
  const [initial, setInitial] = useState("");
  const [history, setHistory] = useState<QAItem[]>([]);
  const [report, setReport] = useState<Report | null>(null);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <TopBar />
      {stage === "home" && (
        <div key="home" className="animate-fade-in">
        <Home
          initial={initial}
          setInitial={setInitial}
          onStart={() => {
            if (!initial.trim()) return;
            setHistory([]);
            setReport(null);
            setStage("interview");
          }}
        />
        </div>
      )}
      {stage === "interview" && (
        <div key="interview" className="animate-fade-in">
        <Interview
          initial={initial}
          history={history}
          setHistory={setHistory}
          onDone={() => setStage("scanning")}
          onBack={() => setStage("home")}
        />
        </div>
      )}
      {stage === "scanning" && (
        <div key="scanning" className="animate-fade-in">
        <Scanning
          onDone={async () => {
            const r = await aiService.generateReport(initial, history);
            setReport(r);
            setStage("report");
          }}
        />
        </div>
      )}
      {stage === "report" && report && (
        <div key="report" className="animate-fade-in">
        <ReportView
          report={report}
          onRestart={() => {
            setInitial("");
            setHistory([]);
            setReport(null);
            setStage("home");
          }}
        />
        </div>
      )}
      <Footer />
    </div>
  );
}

function TopBar() {
  return (
    <header className="border-b border-border/60">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <div className="flex items-center gap-2">
          <div className="h-2.5 w-2.5 rounded-full bg-primary shadow-[0_0_12px_var(--primary)]" />
          <span className="text-sm font-medium tracking-wider text-foreground/90">
            AI 职场 X 光
          </span>
        </div>
        <span className="text-xs text-muted-foreground">v1 · 职场局势诊断 · 被架空检测</span>
      </div>
    </header>
  );
}

function Footer() {
  return (
    <footer className="mt-16 border-t border-border/60 py-6 text-center text-xs text-muted-foreground">
      本工具仅提供职场信号分析，不构成职业建议。所有分析基于你自己提供的信息。
    </footer>
  );
}

/* -------------------- Home -------------------- */

function Home({
  initial,
  setInitial,
  onStart,
}: {
  initial: string;
  setInitial: (v: string) => void;
  onStart: () => void;
}) {
  return (
    <section className="relative overflow-hidden">
      {/* 背景网格 */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.08]"
        style={{
          backgroundImage:
            "linear-gradient(to right, var(--foreground) 1px, transparent 1px), linear-gradient(to bottom, var(--foreground) 1px, transparent 1px)",
          backgroundSize: "56px 56px",
          maskImage:
            "radial-gradient(ellipse at 50% 30%, black 40%, transparent 75%)",
        }}
      />
      <div className="relative mx-auto max-w-4xl px-4 pt-14 pb-12 sm:px-6 sm:pt-20 sm:pb-16">
        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-border/70 bg-card/60 px-3 py-1 text-xs text-muted-foreground backdrop-blur">
          <span className="h-1.5 w-1.5 rounded-full bg-primary" />
          职场局势 AI 分析工具
        </div>
        <h1 className="text-4xl font-semibold tracking-tight sm:text-6xl">
          AI 职场 X 光
        </h1>
        <p className="mt-4 text-lg text-muted-foreground sm:text-xl">
          看见你没看见的职场变化。
        </p>

        <div className="mt-10 space-y-4 text-[15px] leading-8 text-foreground/85 sm:text-base">
          <p>你不用知道自己到底出了什么问题。</p>
          <p>
            只需要告诉我：最近职场上，有什么事情让你觉得
            <span className="text-foreground">「不太对劲」</span>？
          </p>
          <p>
            AI 会通过{" "}
            <DimPill>权力</DimPill> · <DimPill>资源</DimPill> ·{" "}
            <DimPill>信息</DimPill> · <DimPill>关系</DimPill> ·{" "}
            <DimPill>替代风险</DimPill>{" "}
            五个维度，帮你判断：
          </p>
          <p className="text-muted-foreground">
            到底是你想多了，还是你的职场位置真的发生了变化。
          </p>
        </div>

        <div className="mt-10 rounded-xl border border-border bg-card/70 p-4 shadow-2xl shadow-black/40 backdrop-blur">
          <textarea
            value={initial}
            onChange={(e) => setInitial(e.target.value)}
            placeholder={`例如：\n“领导最近越来越不找我了，但经常找我下面的人……”`}
            className="min-h-[160px] w-full resize-none bg-transparent px-2 py-2 text-[15px] leading-7 text-foreground outline-none placeholder:text-muted-foreground/70"
          />
          <div className="mt-2 flex items-center justify-between border-t border-border/60 pt-3">
            <span className="text-xs text-muted-foreground">
              由 Lovable AI 服务端动态问诊，密钥不会暴露到浏览器
            </span>
            <button
              onClick={onStart}
              disabled={!initial.trim()}
              className="inline-flex items-center gap-2 rounded-md bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
            >
              开始 X 光扫描
              <span aria-hidden>→</span>
            </button>
          </div>
        </div>

        <div className="mt-14 grid gap-4 sm:grid-cols-5">
          {(
            [
              ["权力", "决策权是否减少"],
              ["资源", "核心资源是否被转移"],
              ["信息", "关键信息是否被过滤"],
              ["关系", "领导信任是否变化"],
              ["替代风险", "是否出现潜在替代者"],
            ] as const
          ).map(([t, s]) => (
            <div
              key={t}
              className="rounded-lg border border-border/70 bg-card/40 p-4"
            >
              <div className="text-sm font-medium">{t}</div>
              <div className="mt-1 text-xs text-muted-foreground">{s}</div>
            </div>
          ))}
        </div>

        <p className="mt-8 text-xs text-muted-foreground">
          AI 不会仅凭一个事件判断你是否被架空。分析基于多个信号、持续时间、变化趋势与五个维度的综合判断。
        </p>
      </div>
    </section>
  );
}

function DimPill({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-block rounded-md border border-border/70 bg-card/60 px-2 py-0.5 text-[13px] text-foreground/90">
      {children}
    </span>
  );
}

/* -------------------- Interview -------------------- */

function Interview({
  initial,
  history,
  setHistory,
  onDone,
  onBack,
}: {
  initial: string;
  history: QAItem[];
  setHistory: (h: QAItem[]) => void;
  onDone: () => void;
  onBack: () => void;
}) {
  const [currentQ, setCurrentQ] = useState<string | null>(null);
  const [currentTag, setCurrentTag] = useState<QAItem["targetDimension"]>();
  const [loading, setLoading] = useState(false);
  const [answer, setAnswer] = useState("");
  const [done, setDone] = useState(false);
  const [round, setRound] = useState(0);
  const [lastClassified, setLastClassified] = useState<Classified | null>(null);
  const ref = useRef<HTMLTextAreaElement>(null);
  const TARGET_ROUNDS = 7; // 进度条参照值

  useEffect(() => {
    let cancel = false;
    setLoading(true);
    aiService.nextQuestion(initial, history).then((res) => {
      if (cancel) return;
      if (res.done) {
        setDone(true);
      } else {
        setCurrentQ(res.question ?? null);
        setCurrentTag(res.targetDimension);
      }
      setLoading(false);
      setTimeout(() => ref.current?.focus(), 50);
    });
    return () => {
      cancel = true;
    };
     
  }, [round]);

  const submit = async () => {
    if (!answer.trim() || !currentQ) return;
    const classified = await aiService.classify(answer.trim());
    setLastClassified(classified);
    const next: QAItem[] = [
      ...history,
      {
        question: currentQ,
        answer: answer.trim(),
        classified,
        targetDimension: currentTag,
      },
    ];
    setHistory(next);
    setAnswer("");
    setCurrentQ(null);
    setCurrentTag(undefined);
    setRound((r) => r + 1);
  };

  const canFinish = canFinishEarly(history);
  const progress = Math.min(
    100,
    Math.round((history.length / TARGET_ROUNDS) * 100),
  );

  return (
    <section className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
      <div className="mb-8 flex items-center justify-between text-xs text-muted-foreground">
        <button onClick={onBack} className="hover:text-foreground">
          ← 返回
        </button>
        <span>
          AI 动态问诊 · 第 {history.length + (done ? 0 : 1)} 轮
          {currentTag && !done && (
            <span className="ml-2 rounded border border-border/70 bg-secondary/60 px-1.5 py-0.5 text-[10px] text-foreground/80">
              {tagLabel(currentTag)}
            </span>
          )}
        </span>
      </div>

      <div className="mb-6 h-[3px] w-full overflow-hidden rounded-full bg-secondary">
        <div
          className="h-full bg-primary transition-all duration-500"
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* 历史 */}
      <div className="mb-8 space-y-6">
        {history.map((h, i) => (
          <div key={i} className="space-y-2 animate-fade-in">
            <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-muted-foreground">
              <span>Q{i + 1} · AI</span>
              {h.targetDimension && (
                <span className="rounded border border-border/70 bg-secondary/60 px-1.5 py-0.5 text-[10px] normal-case tracking-normal text-foreground/70">
                  {tagLabel(h.targetDimension)}
                </span>
              )}
            </div>
            <div className="rounded-lg border border-border/60 bg-card/40 p-4 text-sm leading-7">
              {h.question}
            </div>
            <div className="rounded-lg border border-border/40 bg-secondary/40 p-4 text-sm leading-7 text-foreground/90">
              {h.answer}
            </div>
            {h.classified && <ClassifiedStrip c={h.classified} />}
          </div>
        ))}
      </div>

      {/* 当前问题 */}
      {!done && (
        <div className="space-y-3">
          <div className="text-xs uppercase tracking-widest text-muted-foreground">
            AI 正在追问
          </div>
          <div className="rounded-lg border border-primary/30 bg-card/70 p-5 text-[15px] leading-8 shadow-lg shadow-black/30">
            {loading || !currentQ ? (
              <span className="inline-flex items-center gap-2 text-muted-foreground">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
                AI 正在思考下一个问题…
              </span>
            ) : (
              currentQ
            )}
          </div>
          <textarea
            ref={ref}
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === "Enter") submit();
            }}
            placeholder="尽量描述具体的行为和事实，而不是感受。Ctrl / ⌘ + Enter 提交。"
            className="min-h-[120px] w-full resize-none rounded-lg border border-border bg-card/60 p-4 text-[15px] leading-7 outline-none focus:border-primary/60"
          />
          {lastClassified && (
            <div className="rounded-md border border-border/60 bg-secondary/30 p-3 text-xs text-muted-foreground">
              AI 已识别你上一轮回答里的：
              <ClassifiedStrip c={lastClassified} inline />
            </div>
          )}
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-xs text-muted-foreground">
              AI 会区分「事实 / 情绪 / 判断 / 推测」，只把可观察行为当证据。
            </span>
            <div className="flex flex-wrap gap-2">
              {canFinish && (
                <button
                  onClick={() => setDone(true)}
                  className="rounded-md border border-border px-4 py-2 text-sm text-foreground/80 hover:bg-secondary"
                >
                  信息够了，直接扫描
                </button>
              )}
              <button
                onClick={submit}
                disabled={!answer.trim() || !currentQ}
                className="rounded-md bg-primary px-5 py-2 text-sm font-medium text-primary-foreground transition hover:brightness-110 disabled:opacity-40"
              >
                下一题 →
              </button>
            </div>
          </div>
        </div>
      )}

      {done && (
        <div className="rounded-lg border border-border bg-card/60 p-6 text-center">
          <p className="text-sm text-muted-foreground">
            信息已经足够。接下来 AI 会对你的处境进行 X 光扫描。
          </p>
          <button
            onClick={onDone}
            className="mt-4 rounded-md bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground hover:brightness-110"
          >
            开始扫描 →
          </button>
        </div>
      )}
    </section>
  );
}

/* -------------------- Scanning -------------------- */

function Scanning({ onDone }: { onDone: () => void }) {
  const steps = [
    "分析权力变化",
    "分析核心资源",
    "检查信息流向",
    "分析关键关系",
    "检测潜在替代风险",
    "判断这是偶然还是趋势",
  ];
  const [done, setDone] = useState<number>(0);
  const firedRef = useRef(false);

  useEffect(() => {
    if (done >= steps.length) {
      if (firedRef.current) return;
      firedRef.current = true;
      const t = setTimeout(onDone, 600);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setDone((d) => d + 1), 650);
    return () => clearTimeout(t);
  }, [done, onDone, steps.length]);

  return (
    <section className="mx-auto flex min-h-[70vh] max-w-2xl flex-col items-center justify-center px-6">
      <div className="mb-8 flex items-center gap-3">
        <div className="relative h-3 w-3">
          <span className="absolute inset-0 animate-ping rounded-full bg-primary/60" />
          <span className="absolute inset-0 rounded-full bg-primary" />
        </div>
        <span className="text-sm tracking-widest text-muted-foreground">
          正在完成你的职场 X 光扫描……
        </span>
      </div>

      <ul className="w-full space-y-3">
        {steps.map((s, i) => {
          const state = i < done ? "done" : i === done ? "doing" : "wait";
          return (
            <li
              key={s}
              className={`flex items-center gap-3 rounded-lg border px-4 py-3 text-sm transition-all duration-300 ${
                state === "done"
                  ? "border-primary/40 bg-card/60 text-foreground"
                  : state === "doing"
                    ? "border-primary/60 bg-card/70 text-foreground"
                    : "border-border/50 bg-card/20 text-muted-foreground"
              }`}
            >
              <span
                className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] ${
                  state === "done"
                    ? "bg-primary text-primary-foreground"
                    : state === "doing"
                      ? "bg-primary/30 text-foreground"
                      : "bg-secondary text-muted-foreground"
                }`}
              >
                {state === "done" ? "✓" : state === "doing" ? "…" : "•"}
              </span>
              {s}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* -------------------- Report -------------------- */

function ReportView({ report, onRestart }: { report: Report; onRestart: () => void }) {
  return (
    <section className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-xs uppercase tracking-[0.3em] text-muted-foreground">
            AI JOB X-RAY REPORT
          </div>
          <h2 className="mt-2 text-xl font-semibold tracking-tight sm:text-3xl">
            你的 AI 职场 X 光报告
          </h2>
        </div>
        <button
          onClick={onRestart}
          className="rounded-md border border-border px-4 py-2 text-sm text-foreground/80 hover:bg-secondary"
        >
          重新扫描
        </button>
      </div>

      {/* 一句话结论 + 总分 */}
      <div className="grid gap-4 lg:grid-cols-[1.4fr,1fr]">
        <div className="rounded-xl border border-border bg-card/60 p-6">
          <div className="text-xs text-muted-foreground">一句话结论</div>
          <p className="mt-3 text-lg leading-8 text-foreground">{report.headline}</p>
          {(report.mainIssue || (report.secondaryIssues && report.secondaryIssues.length > 0) || (report.potentialRisks && report.potentialRisks.length > 0)) && (
            <div className="mt-5 space-y-2 border-t border-border/60 pt-4 text-xs">
              {report.mainIssue && (
                <IssueRow k="主问题" tone="primary" issue={report.mainIssue} />
              )}
              {report.secondaryIssues && report.secondaryIssues.length > 0 && (
                <IssueRow k="次级问题" tone="warn" issues={report.secondaryIssues} />
              )}
              {report.potentialRisks && report.potentialRisks.length > 0 && (
                <IssueRow k="潜在风险" tone="mute" issues={report.potentialRisks} />
              )}
            </div>
          )}
        </div>
        <div className="rounded-xl border border-border bg-card/60 p-6">
          <div className="text-xs text-muted-foreground">综合风险评分</div>
          <div className="mt-2 flex items-baseline gap-3">
            <span className="text-5xl font-semibold tabular-nums">
              {report.totalScore}
            </span>
            <span className="text-sm text-muted-foreground">/ 100</span>
            <span className="ml-auto rounded-md border border-border bg-secondary/60 px-2 py-1 text-xs">
              {report.totalLevel}
            </span>
          </div>
          <Bar value={report.totalScore} className="mt-4" />
          <div className="mt-2 grid grid-cols-5 gap-1 text-[10px] text-muted-foreground">
            <span>正常</span>
            <span>轻度</span>
            <span>边缘化</span>
            <span>高风险</span>
            <span>深度</span>
          </div>
        </div>
      </div>

      {/* 五维扫描 */}
      <h3 className="mt-10 mb-4 text-sm font-medium tracking-wider text-muted-foreground">
        五维扫描
      </h3>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {report.dimensions.map((d) => (
          <div key={d.key} className="rounded-xl border border-border bg-card/60 p-5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">{DIMENSION_LABEL[d.key]}</span>
              <span className="text-xs text-muted-foreground">{d.level}</span>
            </div>
            <div className="mt-3 flex items-baseline gap-1">
              <span className="text-3xl font-semibold tabular-nums">{d.score}</span>
              <span className="text-xs text-muted-foreground">/100</span>
            </div>
            <Bar value={d.score} className="mt-3" />
            <p className="mt-3 text-xs leading-6 text-muted-foreground">{d.explain}</p>
          </div>
        ))}
      </div>

      {/* Top 3 信号 */}
      <Section title="你目前最值得警惕的 3 个信号">
        <ol className="space-y-3">
          {report.topSignals.map((s, i) => (
            <li key={i} className="rounded-lg border border-border/70 bg-secondary/30 p-4 text-sm leading-7">
              <span className="mr-2 text-primary">#{i + 1}</span>
              {s}
            </li>
          ))}
        </ol>
        <p className="mt-3 text-xs text-muted-foreground">
          以上信号引用自你自己在问诊中提供的描述。
        </p>
      </Section>

      {/* 事实 / 推断 / 假设 三分区 */}
      <Section title="事实 · AI 推断 · 待验证假设">
        <div className="grid gap-4 lg:grid-cols-3">
          <FactCard
            title="已知事实"
            hint="你提供的可观察行为"
            tone="fact"
            items={report.knownFacts}
          />
          <FactCard
            title="AI 推断"
            hint="基于事实的可能性分析，非事实"
            tone="inference"
            items={report.inferences}
          />
          <FactCard
            title="待验证假设"
            hint="你的判断/推测，尚需证据"
            tone="assumption"
            items={report.openAssumptions}
          />
        </div>
      </Section>

      {/* 偶然 vs 趋势 */}
      <Section title='你的变化是"偶然"还是"趋势"'>
        <div className="rounded-xl border border-border bg-card/50 p-5">
          <div className="text-sm font-medium">{report.trend.verdict}</div>
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <TrendRow k="发生频率" v={report.trend.frequency} />
            <TrendRow k="持续时间" v={report.trend.duration} />
            <TrendRow k="是否连续发生" v={report.trend.continuous} />
            <TrendRow k="是否涉及核心资源" v={report.trend.coreResource} />
            <TrendRow k="是否存在新的承接者" v={report.trend.successor} />
          </dl>
        </div>
      </Section>

      {/* 最可能的 3 种解释 */}
      <Section title="最可能的 3 种解释">
        <ul className="space-y-3">
          {report.explanations.map((e, i) => (
            <li key={i} className="rounded-lg border border-border/70 bg-card/40 p-4 text-sm leading-7">
              {e}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-muted-foreground">
          注意：这是可能性分析，不是事实。AI 无法直接判断领导的真实想法。
        </p>
      </Section>

      {/* 误判 */}
      <Section title="你最容易误判的地方">
        <div className="rounded-lg border border-border/70 bg-secondary/40 p-4 text-sm leading-7">
          {report.misjudgment}
        </div>
      </Section>

      {/* 翻盘空间 */}
      <Section title="当前翻盘空间">
        <div className="flex items-center gap-4">
          <span className="text-4xl font-semibold">{report.reversalSpace}</span>
          <span className="text-sm text-muted-foreground">
            越早识别、越早行动，翻盘空间越大。
          </span>
        </div>
      </Section>

      {/* 未来 30 天观察 */}
      <Section title="未来 30 天最应该观察的 3 个信号">
        <ul className="grid gap-3 sm:grid-cols-3">
          {report.observeSignals.map((s, i) => (
            <li key={i} className="rounded-lg border border-border/70 bg-card/50 p-4 text-sm leading-7">
              {s}
            </li>
          ))}
        </ul>
      </Section>

      {report.futureTrend && (
        <Section title="未来趋势判断（AI 推测，非事实）">
          <div className="grid gap-4 lg:grid-cols-[1fr,1.4fr]">
            <div className="rounded-xl border border-border bg-card/50 p-5">
              <div className="text-xs text-muted-foreground">未来 30 天风险</div>
              <div className="mt-2 flex items-baseline gap-3">
                <span className="text-4xl font-semibold">{report.futureTrend.in30d.risk}</span>
              </div>
              <p className="mt-3 text-xs leading-6 text-muted-foreground">
                {report.futureTrend.in30d.note}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card/50 p-5">
              <div className="mb-3 text-xs text-muted-foreground">未来 3 个月观察点</div>
              <ul className="space-y-2 text-sm leading-7">
                {report.futureTrend.in3m.map((s, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="text-primary">·</span>
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            以上是 AI 基于当前访谈信息的趋势推测，不是事实。
          </p>
        </Section>
      )}

      {/* Do / Don't */}
      <div className="mt-10 grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-destructive/40 bg-card/50 p-5">
          <div className="mb-3 text-sm font-medium text-destructive">
            现在不要做的 3 件事
          </div>
          <ul className="space-y-2 text-sm leading-7">
            {report.dontDo.map((s, i) => (
              <li key={i}>× {s}</li>
            ))}
          </ul>
        </div>
        <div className="rounded-xl border border-primary/40 bg-card/50 p-5">
          <div className="mb-3 text-sm font-medium text-primary">
            现在应该做的 3 件事
          </div>
          <ul className="space-y-2 text-sm leading-7">
            {report.shouldDo.map((s, i) => (
              <li key={i}>✓ {s}</li>
            ))}
          </ul>
        </div>
      </div>

      {/* 时间轴行动 */}
      <Section title="行动清单">
        <div className="grid gap-4 lg:grid-cols-3">
          <ActionCard title="72 小时行动" items={report.actions.in72h} />
          <ActionCard title="7 天行动" items={report.actions.in7d} />
          <ActionCard title="30 天行动" items={report.actions.in30d} />
        </div>
      </Section>

      <div className="mt-12 rounded-lg border border-border/60 bg-card/30 p-5 text-xs leading-6 text-muted-foreground">
        分析原则：不根据情绪判断局势 · 不根据单一事件下结论 · 不直接猜测领导内心 · 不把用户的推测当作事实。AI 会区分：偶然事件 / 正常工作调整 / 组织结构变化 / 信任下降 / 权力削弱 / 资源转移 / 替代关系形成 / 深度架空。
      </div>
    </section>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mt-10">
      <h3 className="mb-4 text-sm font-medium tracking-wider text-muted-foreground">
        {title}
      </h3>
      {children}
    </div>
  );
}

function Bar({ value, className = "" }: { value: number; className?: string }) {
  const color =
    value <= 20
      ? "bg-emerald-500/70"
      : value <= 40
        ? "bg-yellow-500/70"
        : value <= 60
          ? "bg-orange-500/70"
          : value <= 80
            ? "bg-red-500/70"
            : "bg-red-600";
  return (
    <div className={`h-1.5 w-full overflow-hidden rounded-full bg-secondary ${className}`}>
      <div className={`h-full ${color} transition-all`} style={{ width: `${value}%` }} />
    </div>
  );
}

function TrendRow({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-border/50 pb-2 last:border-b-0">
      <span className="text-muted-foreground">{k}</span>
      <span className="text-right text-foreground/90">{v}</span>
    </div>
  );
}

function IssueRow({
  k,
  tone,
  issue,
  issues,
}: {
  k: string;
  tone: "primary" | "warn" | "mute";
  issue?: { type: string; label: string; confidence: number };
  issues?: Array<{ type: string; label: string; confidence: number }>;
}) {
  const list = issues ?? (issue ? [issue] : []);
  if (list.length === 0) return null;
  const border =
    tone === "primary"
      ? "border-primary/50 text-foreground"
      : tone === "warn"
        ? "border-yellow-500/40 text-yellow-100/90"
        : "border-border text-muted-foreground";
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-muted-foreground">{k}</span>
      {list.map((it, i) => (
        <span
          key={`${it.type}-${i}`}
          className={`inline-flex items-center gap-1 rounded border bg-card/40 px-2 py-0.5 ${border}`}
        >
          {it.label}
          <span className="text-[10px] text-muted-foreground">
            {Math.round((it.confidence ?? 0) * 100)}%
          </span>
        </span>
      ))}
    </div>
  );
}

function ActionCard({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="rounded-xl border border-border bg-card/50 p-5">
      <div className="mb-3 text-sm font-medium">{title}</div>
      <ol className="space-y-2 text-sm leading-7">
        {items.map((s, i) => (
          <li key={i} className="flex gap-2">
            <span className="text-primary">{i + 1}.</span>
            <span>{s}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function FactCard({
  title,
  hint,
  tone,
  items,
}: {
  title: string;
  hint: string;
  tone: "fact" | "inference" | "assumption";
  items: string[];
}) {
  const border =
    tone === "fact"
      ? "border-primary/40"
      : tone === "inference"
        ? "border-orange-500/40"
        : "border-yellow-500/40";
  const dot =
    tone === "fact"
      ? "bg-primary"
      : tone === "inference"
        ? "bg-orange-400"
        : "bg-yellow-400";
  return (
    <div className={`rounded-xl border bg-card/50 p-5 ${border}`}>
      <div className="mb-1 flex items-center gap-2 text-sm font-medium">
        <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
        {title}
      </div>
      <div className="mb-3 text-[11px] text-muted-foreground">{hint}</div>
      <ul className="space-y-2 text-sm leading-7">
        {items.map((s, i) => (
          <li key={i} className="text-foreground/90">
            · {s}
          </li>
        ))}
      </ul>
    </div>
  );
}

/* -------------------- shared helpers -------------------- */

function tagLabel(tag: NonNullable<QAItem["targetDimension"]>): string {
  if (tag === "clarify") return "澄清";
  if (tag === "reverse") return "反向验证";
  if (tag === "trend") return "时间趋势";
  return DIMENSION_LABEL[tag];
}

function ClassifiedStrip({
  c,
  inline = false,
}: {
  c: Classified;
  inline?: boolean;
}) {
  const items = (
    [
      { kind: "fact", count: c.facts.length },
      { kind: "emotion", count: c.emotions.length },
      { kind: "judgment", count: c.judgments.length },
      { kind: "inference", count: c.inferences.length },
    ] as { kind: keyof typeof STATEMENT_LABEL; count: number }[]
  ).filter((x) => x.count > 0);
  if (items.length === 0) return null;
  const styleFor = (k: string) =>
    k === "fact"
      ? "border-primary/40 text-foreground/90"
      : k === "emotion"
        ? "border-border text-muted-foreground"
        : k === "judgment"
          ? "border-yellow-500/40 text-yellow-200/90"
          : "border-orange-500/40 text-orange-200/90";
  return (
    <div
      className={`flex flex-wrap gap-1.5 ${inline ? "mt-2" : "mt-1"} text-[11px]`}
    >
      {items.map((it) => (
        <span
          key={it.kind}
          className={`rounded border bg-card/40 px-1.5 py-0.5 ${styleFor(it.kind)}`}
        >
          {STATEMENT_LABEL[it.kind]} × {it.count}
        </span>
      ))}
      {c.reverseEvidence.length > 0 && (
        <span className="rounded border border-emerald-500/40 bg-card/40 px-1.5 py-0.5 text-emerald-200/90">
          反向证据 × {c.reverseEvidence.length}
        </span>
      )}
    </div>
  );
}
