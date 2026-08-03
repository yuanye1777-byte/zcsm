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
import {
  abandonAssessmentFn,
  completeAssessmentFn,
  startAssessmentFn,
} from "@/lib/data/tracking.functions";
import {
  cleanCopy,
  cleanList,
  conclusionBlocks,
  dynamicObserveSignals,
  FRIENDLY_DIMENSION_LABEL,
  friendlyLevel,
  headlineFor,
  JUDGEMENT_NOTE,
  POSSIBILITY_NOTE,
  REPORT_DISCLAIMER,
  reversalAssessment,
  toPossibilities,
} from "@/lib/report-presenter";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "AI职场X光｜看见你没看见的职场变化" },
      {
        name: "description",
        content:
          "AI职场X光——通过决策参与、核心资源、信息透明度、关键关系、岗位替代信号五个维度，帮你识别职场局势的真实变化与趋势。",
      },
      { property: "og:title", content: "AI职场X光｜职场局势诊断" },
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
  const assessmentIdRef = useRef<string | null>(null);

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
            // 数据层：静默创建检测记录，失败不影响问诊
            assessmentIdRef.current = null;
            startAssessmentFn({ data: { type: "INITIAL" } })
              .then((r) => {
                assessmentIdRef.current = r.assessmentId;
              })
              .catch(() => {});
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
          onBack={() => {
            const id = assessmentIdRef.current;
            if (id) abandonAssessmentFn({ data: { assessmentId: id } }).catch(() => {});
            assessmentIdRef.current = null;
            setStage("home");
          }}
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
            const id = assessmentIdRef.current;
            if (id) {
              completeAssessmentFn({
                data: {
                  assessmentId: id,
                  initial,
                  history: history.map((h) => ({
                    question: h.question,
                    answer: h.answer,
                    targetDimension: h.targetDimension,
                    classified: h.classified,
                  })),
                  report: r as unknown as Record<string, unknown>,
                },
              }).catch(() => {});
            }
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
        <span className="text-xs text-muted-foreground">v1 · 职场局势诊断</span>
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
            <DimPill>决策参与</DimPill> · <DimPill>核心资源</DimPill> ·{" "}
            <DimPill>信息透明度</DimPill> · <DimPill>关键关系</DimPill> ·{" "}
            <DimPill>岗位替代信号</DimPill>{" "}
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
              ["决策参与", "决策参与度是否下降"],
              ["核心资源", "核心资源是否被转移"],
              ["信息透明度", "关键信息是否被过滤"],
              ["关键关系", "关键关系是否变化"],
              ["岗位替代信号", "是否出现明确的职责承接者"],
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
          AI 不会仅凭单一事件下结论。分析基于多个信号、持续时间、变化趋势与五个维度的综合判断。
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
  const possibilities = toPossibilities(report.explanations);
  const knownFacts = cleanList(report.knownFacts);
  const judgements = cleanList(report.inferences);
  const assumptions = cleanList(report.openAssumptions);
  const conclusion = conclusionBlocks(report);
  const observe = dynamicObserveSignals(report);
  const reversal = reversalAssessment(report);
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

      {/* 1. 当前状态 */}
      <h3 className="mb-4 text-sm font-medium tracking-wider text-muted-foreground">
        你的当前职场状态
      </h3>
      <div className="grid gap-4 lg:grid-cols-[1.4fr,1fr]">
        <div className="rounded-xl border border-border bg-card/60 p-6">
          <div className="text-xs text-muted-foreground">一句话结论</div>
          <p className="mt-3 text-lg leading-8 text-foreground">
            {headlineFor(report)}
          </p>
          {report.mainIssue && (
            <div className="mt-5 border-t border-border/60 pt-4 text-xs">
              <IssueRow k="当前主要情况" tone="primary" issue={report.mainIssue} />
            </div>
          )}
        </div>
        <div className="rounded-xl border border-border bg-card/60 p-6">
          <div className="text-xs text-muted-foreground">当前风险等级</div>
          <div className="mt-1 text-lg font-medium">{friendlyLevel(report.totalLevel)}</div>
          <div className="mt-4 text-xs text-muted-foreground">综合风险评分</div>
          <div className="mt-2 flex items-baseline gap-3">
            <span className="text-5xl font-semibold tabular-nums">
              {report.totalScore}
            </span>
            <span className="text-sm text-muted-foreground">/ 100</span>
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

      {/* 2. 最值得关注的 3 个信号 */}
      <Section title="目前最值得关注的 3 个信号">
        <ol className="grid gap-3 sm:grid-cols-3">
          {cleanList(report.topSignals).map((s, i) => (
            <li key={i} className="rounded-lg border border-border/70 bg-secondary/30 p-4 text-sm leading-7">
              <span className="mr-2 text-primary">#{i + 1}</span>
              {s}
            </li>
          ))}
        </ol>
        <p className="mt-3 text-xs text-muted-foreground">
          以上信号来自你在问诊中提供的描述。
        </p>
      </Section>

      {/* 3. 五维扫描 */}
      <h3 className="mt-10 mb-4 text-sm font-medium tracking-wider text-muted-foreground">
        五维扫描
      </h3>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {report.dimensions.map((d) => (
          <div key={d.key} className="rounded-xl border border-border bg-card/60 p-5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">
                {FRIENDLY_DIMENSION_LABEL[d.key]}
              </span>
              <span className="text-xs text-muted-foreground">{friendlyLevel(d.level)}</span>
            </div>
            <div className="mt-3 flex items-baseline gap-1">
              <span className="text-3xl font-semibold tabular-nums">{d.score}</span>
              <span className="text-xs text-muted-foreground">/100</span>
            </div>
            <Bar value={d.score} className="mt-3" />
            <p className="mt-3 text-xs leading-6 text-muted-foreground">
              {cleanCopy(d.explain)}
            </p>
          </div>
        ))}
      </div>

      {/* 4. 事实与判断 */}
      <Section title="事实与判断">
        <p className="mb-4 text-xs leading-6 text-muted-foreground">
          {JUDGEMENT_NOTE}
        </p>
        <div className="grid gap-4 lg:grid-cols-2">
          <FactCard
            title="已确认的情况"
            hint="你明确描述过的事实"
            tone="fact"
            items={knownFacts}
          />
          <FactCard
            title="目前的判断"
            hint="基于以上事实的分析"
            tone="inference"
            items={[...judgements, ...assumptions]}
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

      {/* 5. 目前可能存在的 3 种情况 */}
      <Section title="目前可能存在的 3 种情况">
        <p className="mb-4 text-xs leading-6 text-muted-foreground">
          {POSSIBILITY_NOTE}
        </p>
        <ul className="grid gap-3 sm:grid-cols-3">
          {possibilities.map((p, i) => (
            <li key={i} className="rounded-lg border border-border/70 bg-card/40 p-4 text-sm leading-7">
              <div className="font-medium">{p.title}</div>
              {p.detail && (
                <p className="mt-1 text-muted-foreground">{p.detail}</p>
              )}
            </li>
          ))}
        </ul>
      </Section>

      {/* 6. 误判 */}
      <Section title="这件事，现在还不能下结论">
        <div className="grid gap-3 rounded-lg border border-border/70 bg-secondary/40 p-4 text-sm leading-7">
          <div>
            <span className="text-muted-foreground">目前可以确认：</span>
            {conclusion.confirmed}
          </div>
          <div>
            <span className="text-muted-foreground">目前不能确认：</span>
            {conclusion.unconfirmed}
          </div>
          <div>
            <div className="text-muted-foreground">还需要观察：</div>
            <ul className="mt-1 space-y-1">
              {conclusion.observe.map((s, i) => (
                <li key={i} className="flex gap-2">
                  <span className="text-primary">·</span>
                  <span>{s}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Section>

      {/* 7. 可调整空间 */}
      <Section title="当前可调整空间">
        <div className="flex items-start gap-4 rounded-lg border border-border/70 bg-card/40 p-4">
          <span className="whitespace-nowrap text-2xl font-semibold leading-none">
            {reversal.label}
          </span>
          <span className="text-sm leading-7 text-muted-foreground">
            {reversal.hint}
          </span>
        </div>
      </Section>

      {/* 8. 未来 30 天观察 */}
      <Section title="未来 30 天，重点观察这 3 个信号">
        <ul className="grid gap-3 sm:grid-cols-3">
          {observe.map((s, i) => (
            <li key={i} className="rounded-lg border border-border/70 bg-card/50 p-4 text-sm leading-7">
              {s}
            </li>
          ))}
        </ul>
      </Section>

      {report.futureTrend && (
        <Section title="未来趋势判断">
          <div className="grid gap-4 lg:grid-cols-[1fr,1.4fr]">
            <div className="rounded-xl border border-border bg-card/50 p-5">
              <div className="text-xs text-muted-foreground">未来 30 天风险</div>
              <div className="mt-2 flex items-baseline gap-3">
                <span className="text-4xl font-semibold">{report.futureTrend.in30d.risk}</span>
              </div>
              <p className="mt-3 text-xs leading-6 text-muted-foreground">
                {cleanCopy(report.futureTrend.in30d.note)}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card/50 p-5">
              <div className="mb-3 text-xs text-muted-foreground">未来 3 个月观察点</div>
              <ul className="space-y-2 text-sm leading-7">
                {cleanList(report.futureTrend.in3m).map((s, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="text-primary">·</span>
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Section>
      )}

      {/* Do / Don't */}
      <div className="mt-10 grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-destructive/40 bg-card/50 p-5">
          <div className="mb-3 text-sm font-medium text-destructive">
            现在最容易做错的 3 件事
          </div>
          <ul className="space-y-2 text-sm leading-7">
            {cleanList(report.dontDo).map((s, i) => (
              <li key={i}>× {s}</li>
            ))}
          </ul>
        </div>
        <div className="rounded-xl border border-primary/40 bg-card/50 p-5">
          <div className="mb-3 text-sm font-medium text-primary">
            现在应该做的 3 件事
          </div>
          <ul className="space-y-2 text-sm leading-7">
            {cleanList(report.shouldDo).map((s, i) => (
              <li key={i}>✓ {s}</li>
            ))}
          </ul>
        </div>
      </div>

      {/* 9. 接下来怎么做 */}
      <Section title="接下来怎么做">
        <div className="grid gap-4 lg:grid-cols-3">
          <ActionCard title="72 小时 · 短期动作" items={cleanList(report.actions.in72h)} />
          <ActionCard title="7 天 · 近期动作" items={cleanList(report.actions.in7d)} />
          <ActionCard title="30 天 · 中期动作" items={cleanList(report.actions.in30d)} />
        </div>
      </Section>

      <div className="mt-12 rounded-lg border border-border/60 bg-card/30 p-5 text-xs leading-6 text-muted-foreground">
        {REPORT_DISCLAIMER}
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
