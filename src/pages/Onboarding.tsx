import { useState } from "react";
import { useNavigate } from "react-router";
import { motion, AnimatePresence } from "framer-motion";
import { trpc } from "@/providers/trpc";
import { useLearningStore } from "@/stores/useLearningStore";
import { aiService } from "@/services/aiService";
import { getBookOrder, type BookPlan } from "@shared/bookPlan";
import { GENRES, GENRE_KEYS } from "@shared/genres";
import { TRACKS, TRACK_KEYS } from "@shared/tracks";
import { FIELDS, FIELD_KEYS } from "@shared/fields";
import { dayUnit, planVoice, resolveSubtype } from "@shared/subtypes";
import type { PlanKind } from "@shared/bookPlan";
import { LEARNING_TYPES, TYPE_LABELS, type LearningType, type TypeDetection } from "@shared/typeEngine";
import type { OutlineItem } from "@shared/outlineTypes";
import { MAX_ACTIVE_PLANS } from "@shared/plans";
import WireframeSphere from "@/components/3d/WireframeSphere";
import MathText from "@/components/markdown/MathText";
import {
  Sparkles,
  ArrowRight,
  BookOpen,
  Brain,
  Target,
  Zap,
  AlertCircle,
  ArrowLeft,
  Loader2,
  CheckCircle2,
  XCircle,
  Lightbulb,
  Award,
} from "lucide-react";

type Difficulty = "basic" | "intermediate" | "advanced" | "expert";
type Step = "welcome" | "input" | "detecting_type" | "confirm_type" | "generating_quiz" | "assessing" | "generating_plan" | "outline_preview" | "complete" | "limit";

interface QuizQuestion {
  id?: number;
  questionIndex: number;
  question: string;
  optionsA: string;
  optionsB: string;
  optionsC: string;
  optionsD: string;
  correctAnswer: string;
  explanation: string | null;
  difficulty: Difficulty;
  userAnswer?: string;
  isCorrect?: boolean;
}

const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  basic: "基础", intermediate: "进阶", advanced: "高级", expert: "专家",
};
const DIFFICULTY_COLORS: Record<Difficulty, string> = {
  basic: "var(--color-success)", intermediate: "var(--color-info)", advanced: "var(--color-warning)", expert: "var(--color-danger)",
};
const LEVEL_NAMES: Record<string, string> = {
  l1: "零基础", l2: "入门", l3: "中级", l4: "进阶", l5: "高级",
};
const LEVEL_COLORS: Record<string, string> = {
  l1: "var(--color-danger)", l2: "var(--color-warning)", l3: "var(--color-info)", l4: "var(--brand-secondary)", l5: "var(--color-success)",
};

const suggestedGoals = [
  "Python 量化交易",
  "托福词汇突破",
  "React 前端开发",
  "机器学习入门",
  "数据分析实战",
];

export default function Onboarding() {
  const navigate = useNavigate();
  const store = useLearningStore();

  const [step, setStep] = useState<Step>("welcome");
  const [goalInput, setGoalInput] = useState("");
  const [totalDays, setTotalDays] = useState(30);
  const [selectedGoal, setSelectedGoal] = useState<string | null>(null);

  // 评估相关状态
  const [assessmentId, setAssessmentId] = useState<number | null>(null);
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([]);
  const [currentQIndex, setCurrentQIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [answerSubmitted, setAnswerSubmitted] = useState(false);
  const [skillLevel, setSkillLevel] = useState<string>("l1");
  const [assessmentScore, setAssessmentScore] = useState(0);
  const [quizError, setQuizError] = useState("");
  const [planError, setPlanError] = useState("");
  const [pendingPlanId, setPendingPlanId] = useState<number | null>(null);
  const [pendingOutline, setPendingOutline] = useState<OutlineItem[]>([]);
  // 与 pendingOutline 对应的全书结构，仅网络关联型子类有
  const [bookPlan, setBookPlan] = useState<BookPlan | null>(null);
  const [isSavingOutline, setIsSavingOutline] = useState(false);

  // 学习类型检测
  const [detectedType, setDetectedType] = useState<LearningType>("abstract_logic");
  const [detection, setDetection] = useState<TypeDetection | null>(null);
  // 网络关联型或操作逻辑型的子类，null 为通用写法
  const [genre, setGenre] = useState<PlanKind | null>(null);

  // 用于 complete 页面显示
  const finalGoal = selectedGoal || goalInput;

  const { data: existingPlans } = trpc.learning.getPlans.useQuery();
  const activePlanCount = existingPlans?.filter((p) => p.status === "active").length || 0;
  const canCreate = activePlanCount < MAX_ACTIVE_PLANS;

  const utils = trpc.useUtils();
  const createPlanMut = trpc.learning.createPlan.useMutation({
    onSuccess: () => {
      void utils.learning.getPlans.invalidate();
    },
  });
  const saveOutlineMut = trpc.learning.saveOutline.useMutation({
    onSuccess: (_data, variables) => {
      void utils.learning.getPlans.invalidate();
      void utils.learning.getPlan.invalidate({ planId: variables.planId });
      void utils.learning.getOutline.invalidate({ planId: variables.planId });
    },
  });
  const createAssessmentMut = trpc.assessment.create.useMutation();
  const submitAnswerMut = trpc.assessment.submitAnswer.useMutation();
  const completeAssessmentMut = trpc.assessment.complete.useMutation();

  // ============ Step 1: 开始 ============
  const handleStart = () => {
    if (!canCreate) { setStep("limit"); } else { setStep("input"); }
  };

  // ============ Step 2: 提交目标 → 识别类型，由用户确认 ============
  const handleSubmitGoal = async () => {
    if (!finalGoal.trim()) return;
    setQuizError("");
    setPlanError("");
    setStep("detecting_type");

    try {
      const result = await aiService.detectLearningType(finalGoal);
      setDetection(result);
      setDetectedType(result.type);
      setGenre(result.genre);
      setStep("confirm_type");
    } catch (err) {
      console.error("类型识别失败:", err);
      setQuizError("学习类型识别失败，请重试");
      setStep("input");
    }
  };

  // ============ 确认类型 → 生成评估题 ============
  const handleConfirmType = async () => {
    setQuizError("");
    setStep("generating_quiz");

    try {
      const questions = await aiService.generateAssessmentQuestions(finalGoal, detectedType);

      // 创建评估记录
      const { assessmentId: aid } = await createAssessmentMut.mutateAsync({
        planId: 0, goal: finalGoal,
        questions: questions.map((q, i) => ({ ...q, questionIndex: i + 1 })),
      });
      setAssessmentId(aid);

      // 从数据库获取完整题目
      const data = await utils.assessment.getQuestions.fetch({ assessmentId: aid });
      if (data && data.questions.length > 0) {
        setQuizQuestions(data.questions.map((q) => ({
          id: q.id, questionIndex: q.questionIndex, question: q.question,
          optionsA: q.optionsA, optionsB: q.optionsB, optionsC: q.optionsC, optionsD: q.optionsD,
          correctAnswer: q.correctAnswer, explanation: q.explanation, difficulty: q.difficulty as Difficulty,
        })));
        setCurrentQIndex(0);
        setSelectedOption(null);
        setAnswerSubmitted(false);
        setStep("assessing");
      } else {
        throw new Error("题目生成失败");
      }
    } catch (err) {
      console.error("流程失败:", err);
      setQuizError("评估题目生成失败，请重试");
      setStep("confirm_type");
    }
  };

  // ============ Step 3: 评估答题 ============
  const handleSelectOption = (opt: string) => { if (!answerSubmitted) setSelectedOption(opt); };

  const handleSubmitAnswer = async () => {
    if (!selectedOption || !quizQuestions[currentQIndex].id) return;
    const q = quizQuestions[currentQIndex];
    try {
      const res = await submitAnswerMut.mutateAsync({ answerId: q.id!, userAnswer: selectedOption });
      setAnswerSubmitted(true);
      setQuizQuestions((prev) => prev.map((item, i) =>
        i === currentQIndex ? { ...item, userAnswer: selectedOption, isCorrect: res.isCorrect } : item
      ));
    } catch { /* ignore */ }
  };

  const handleNextQuestion = async () => {
    if (currentQIndex < quizQuestions.length - 1) {
      setCurrentQIndex((p) => p + 1);
      setSelectedOption(null);
      setAnswerSubmitted(false);
    } else {
      // 全部答完，计算等级
      let finalSkillLevel = skillLevel; // 使用当前 state 中的值作为默认
      if (assessmentId) {
        try {
          const result = await completeAssessmentMut.mutateAsync({ assessmentId });
          finalSkillLevel = result.skillLevel; // 使用评估返回的真实等级
          setSkillLevel(result.skillLevel);
          setAssessmentScore(result.score);
        } catch (e) {
          console.error("完成评估失败:", e);
          /* 失败时使用默认值继续 */
        }
      }
      // 进入计划生成阶段，传入确定的 skillLevel（避免闭包延迟问题）
      await generateOutline(finalSkillLevel, "assessing");
    }
  };

  // ============ Step 4: 根据评估结果生成大纲 ============
  const generateOutline = async (levelToUse: string, failStep: "assessing" | "outline_preview") => {
    setStep("generating_plan");
    const planGenre = resolveSubtype(detectedType, genre);
    const voice = planVoice(planGenre);
    store.setGenerationProgress(
      planGenre ? 20 : 40,
      planGenre
        ? voice === "theory"
          ? "先定课程结构：怎样推进、分几个阶段、最后能推导什么..."
          : voice === "course"
            ? "先定课程结构：怎样推进、分几个阶段、最后做出什么..."
            : "先定全书结构：怎样推进、分几部、必须讲到什么..."
        : `根据「${LEVEL_NAMES[levelToUse] || "零基础"}」水平生成${TYPE_LABELS[detectedType]?.name || ""}大纲...`,
    );
    setPlanError("");
    try {
      let nextPlan: BookPlan | null = null;
      if (planGenre) {
        nextPlan = await aiService.planBook(finalGoal, totalDays, planGenre, levelToUse);
        store.setGenerationProgress(50, voice === "book" ? "结构已定，正在安排每一章..." : "结构已定，正在安排每一天...");
      }
      const outline = await aiService.generateOutline(finalGoal, totalDays, detectedType, levelToUse, planGenre, nextPlan);
      if (outline.length === 0) throw new Error("大纲生成结果为空，请重试");
      setBookPlan(nextPlan);
      setPendingOutline(outline);
      store.setGenerationProgress(100, "大纲生成完成，请确认");
      setStep("outline_preview");
    } catch (error) {
      console.error("大纲生成失败:", error);
      setPlanError(error instanceof Error ? error.message : "大纲生成失败，请重试");
      setStep(failStep);
    }
  };

  const createPlan = async () => {
    const { planId } = await createPlanMut.mutateAsync({
      goal: finalGoal, subject: finalGoal, totalDays,
      learningType: detectedType, genre: resolveSubtype(detectedType, genre),
    });
    setPendingPlanId(planId);
    // 评估早于计划创建，这里补上关联并同步等级；失败不影响学习
    if (assessmentId) {
      await utils.client.assessment.updatePlanId
        .mutate({ assessmentId, planId })
        .catch((error) => console.error("评估关联计划失败:", error));
    }
    return planId;
  };

  // 确认大纲后才创建计划，中途失败或离开不会留下空计划
  const handleConfirmOutline = async () => {
    if (pendingOutline.length === 0) return;
    setIsSavingOutline(true);
    setPlanError("");
    try {
      const planId = pendingPlanId ?? (await createPlan());
      await saveOutlineMut.mutateAsync({
        planId,
        outline: pendingOutline.map((item) => ({
          dayNumber: item.dayNumber,
          title: item.title,
          goal: item.goal,
          keywords: item.keywords,
          estimatedMinutes: item.estimatedMinutes,
          phaseName: item.phaseName,
          phaseOrder: item.phaseOrder,
          difficulty: item.difficulty,
          prerequisites: item.prerequisites,
          learningObjective: item.learningObjective,
          anchor: item.anchor,
          chapterForm: item.chapterForm,
          beat: item.beat,
          hook: item.hook,
        })),
        bookPlan,
      });
      store.setCurrentPlan(planId, finalGoal, finalGoal, totalDays);
      store.setOutline(pendingOutline);
      store.setCurrentDay(1);
      setStep("complete");
    } catch (error) {
      setPlanError(error instanceof Error ? error.message : "保存大纲失败，请重试");
    } finally {
      setIsSavingOutline(false);
    }
  };

  const planGenre = resolveSubtype(detectedType, genre);
  const bookOrder = planGenre && bookPlan ? getBookOrder(planGenre, bookPlan.order) : null;

  const outlinePhaseGroups = pendingOutline.reduce<
    Array<{ phaseName: string; phaseOrder: number; items: OutlineItem[] }>
  >((acc, item) => {
    const phaseName = item.phaseName || "学习阶段";
    const phaseOrder = item.phaseOrder ?? 0;
    const existing = acc.find((g) => g.phaseName === phaseName && g.phaseOrder === phaseOrder);
    if (existing) existing.items.push(item);
    else acc.push({ phaseName, phaseOrder, items: [item] });
    return acc;
  }, []).sort((a, b) => a.phaseOrder - b.phaseOrder);

  // ============ 跳过评估 ============
  const handleSkipAssessment = async () => {
    setSkillLevel("l1"); // 未评估默认零基础
    await generateOutline("l1", "assessing");
  };

  // 推荐的类型和备选排在最前面
  const typeOptions = [
    ...new Set([detection?.type, detection?.alternative, ...LEARNING_TYPES]),
  ].filter((type): type is LearningType => !!type);

  const currentQ = quizQuestions[currentQIndex];
  const quizProgress = quizQuestions.length > 0 ? ((currentQIndex + (answerSubmitted ? 1 : 0)) / quizQuestions.length) * 100 : 0;

  // ===================================================================
  // RENDER
  // ===================================================================
  return (
    <div className="h-full flex flex-col items-center justify-center overflow-hidden relative safe-area-pt" style={{ backgroundColor: "var(--bg-primary)" }}>
      <WireframeSphere opacity={0.15} />
      <AnimatePresence mode="wait">

        {/* ====== WELCOME ====== */}
        {step === "welcome" && (
          <motion.div key="welcome" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -30 }}
            className="relative z-10 text-center max-w-2xl px-4 md:px-6">
            <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 200, damping: 15, delay: 0.2 }}
              className="w-16 h-16 md:w-20 md:h-20 mx-auto mb-6 md:mb-8 rounded-2xl overflow-hidden">
              <img src="/logo.png" alt="弈智" className="w-full h-full object-cover" />
            </motion.div>
            <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
              className="text-3xl md:text-5xl font-semibold text-token-primary mb-3 md:mb-4" style={{ letterSpacing: "-0.02em" }}>
              欢迎来到 <span className="text-token-brand-light">弈智</span>
            </motion.h1>
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }}
              className="text-base md:text-lg text-token-secondary mb-8 md:mb-10">
              你的 AI 驱动的自适应学习伙伴
            </motion.p>
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.7 }}
              className="grid grid-cols-2 gap-2 md:gap-4 mb-8 md:mb-10 max-w-md mx-auto">
              {[{ icon: Brain, text: "AI 个性化教学" }, { icon: Target, text: "精准知识图谱" }, { icon: Zap, text: "实时进度追踪" }, { icon: BookOpen, text: "系统化课程" }].map((f, i) => (
                <motion.div key={i} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.8 + i * 0.1 }}
                  className="flex items-center gap-2 md:gap-3 p-2 md:p-3 rounded-xl liquid-glass text-left">
                  <f.icon size={18} className="text-token-brand flex-shrink-0" />
                  <span className="text-xs md:text-sm text-token-primary">{f.text}</span>
                </motion.div>
              ))}
            </motion.div>
            <motion.button initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.2 }}
              whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} onClick={handleStart}
              className="btn-brand inline-flex items-center gap-2 px-6 md:px-8 py-3 md:py-4 rounded-2xl font-medium text-base md:text-lg brand-glow">
              开始学习之旅 <ArrowRight size={20} />
            </motion.button>
          </motion.div>
        )}

        {/* ====== INPUT ====== */}
        {step === "input" && (
          <motion.div key="input" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -30 }}
            className="relative z-10 w-full max-w-lg px-4 md:px-6">
            {quizError && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mb-3 p-3 rounded-xl bg-[rgba(255,59,48,0.08)] border border-[rgba(255,59,48,0.15)] text-xs text-[var(--color-danger)] text-center">
                {quizError}
              </motion.div>
            )}
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
              className="liquid-glass rounded-2xl md:rounded-3xl p-5 md:p-8">
              <div className="flex items-center gap-2 md:gap-3 mb-2">
                <Sparkles size={20} className="text-token-brand" />
                <h2 className="text-lg md:text-2xl font-semibold text-token-primary">设定你的学习目标</h2>
              </div>
              <p className="text-xs md:text-sm text-token-secondary mb-4 md:mb-6">
                告诉我们你想学什么，AI 将先评估你的水平，再为你定制个性化学习路径
              </p>
              <div className="relative mb-4 md:mb-6">
                <input type="text" value={goalInput} onChange={(e) => { setGoalInput(e.target.value); setSelectedGoal(null); }}
                  placeholder="例如：学习 Python 编程..."
                  className="input-field w-full px-4 md:px-5 py-3 md:py-4 rounded-xl md:rounded-2xl text-sm md:text-base" />
              </div>
              <div className="mb-4 md:mb-6">
                <p className="type-caption md:text-xs text-token-secondary uppercase tracking-wider mb-2 md:mb-3">热门学习目标</p>
                <div className="flex flex-wrap gap-1.5 md:gap-2">
                  {suggestedGoals.map((sg) => (
                    <button key={sg} onClick={() => { setSelectedGoal(sg); setGoalInput(sg); }}
                      className={`choice-chip px-3 py-1.5 md:px-4 md:py-2 rounded-lg md:rounded-xl text-xs md:text-sm ${
                        selectedGoal === sg ? "choice-chip--active" : ""
                      }`}>{sg}</button>
                  ))}
                </div>
              </div>
              <div className="mb-6 md:mb-8">
                <p className="type-caption md:text-xs text-token-secondary uppercase tracking-wider mb-2 md:mb-3">学习周期</p>
                <div className="grid grid-cols-5 gap-1.5 md:gap-3">
                  {[7, 14, 30, 60, 90].map((days) => (
                    <button key={days} onClick={() => setTotalDays(days)}
                      className={`choice-chip py-2 md:py-3 rounded-lg md:rounded-xl text-xs md:text-sm font-medium ${
                        totalDays === days ? "choice-chip--active" : ""
                      }`}>{days}天</button>
                  ))}
                </div>
              </div>
              <motion.button whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }} onClick={handleSubmitGoal}
                disabled={!goalInput.trim() && !selectedGoal}
                className="btn-brand w-full flex items-center justify-center gap-2 py-3 md:py-4 rounded-xl md:rounded-2xl font-medium text-base md:text-lg brand-glow">
                <Target size={18} /> 进入能力评估
              </motion.button>
            </motion.div>
          </motion.div>
        )}

        {/* ====== DETECTING TYPE ====== */}
        {step === "detecting_type" && (
          <motion.div key="detecting_type" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="relative z-10 text-center px-4">
            <Loader2 size={40} className="mx-auto mb-4 text-token-brand animate-spin" />
            <h2 className="text-lg md:text-xl font-semibold text-token-primary mb-2">正在分析学习类型...</h2>
            <p className="text-sm text-token-secondary">AI 正在根据「{selectedGoal || goalInput}」判定最适合的学习模式</p>
          </motion.div>
        )}

        {/* ====== CONFIRM TYPE ====== */}
        {step === "confirm_type" && detection && (
          <motion.div key="confirm_type" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            className="relative z-10 w-full max-w-lg px-4 md:px-6 max-h-full overflow-y-auto py-4">
            {quizError && (
              <div role="alert" className="mb-3 p-3 rounded-xl bg-[rgba(255,59,48,0.08)] border border-[rgba(255,59,48,0.15)] text-xs text-[var(--color-danger)] text-center">
                {quizError}
              </div>
            )}
            <div className="liquid-glass rounded-2xl md:rounded-3xl p-5 md:p-8">
              <h2 id="confirm-type-title" className="text-lg md:text-2xl font-semibold text-token-primary mb-2">确认学习方式</h2>
              <p className="text-xs md:text-sm text-token-secondary mb-4">
                {detection.confidence === "low"
                  ? `不太确定「${finalGoal}」适合哪种方式，请选最接近的一种`
                  : `「${finalGoal}」建议用「${TYPE_LABELS[detection.type].name}」方式学习`}
                {detection.reason ? `：${detection.reason}` : ""}。学习方式决定题目、大纲和正文的写法，创建计划后不能更改。
              </p>
              <div role="radiogroup" aria-labelledby="confirm-type-title" className="space-y-1.5 mb-5">
                {typeOptions.map((type) => (
                  <button key={type} type="button" role="radio" aria-checked={detectedType === type}
                    onClick={() => { setDetectedType(type); setGenre(resolveSubtype(type, detection?.genre)); }}
                    className={`choice-chip w-full flex items-center gap-3 px-3 py-2 rounded-xl text-left ${
                      detectedType === type ? "choice-chip--active" : ""
                    }`}>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium">{TYPE_LABELS[type].name}</span>
                      <span className="block text-xs opacity-80">{TYPE_LABELS[type].desc}</span>
                    </span>
                    {type === detection.type && detection.confidence !== "low" && <span className="text-xs flex-shrink-0">推荐</span>}
                    {type === detection.alternative && <span className="text-xs flex-shrink-0">也可以</span>}
                  </button>
                ))}
              </div>
              {(detectedType === "network_assoc" || detectedType === "operation_logic" || detectedType === "abstract_logic") && (() => {
                const theory = detectedType === "abstract_logic";
                const course = detectedType === "operation_logic";
                const options: Array<{ key: PlanKind | null; name: string }> = theory
                  ? [...FIELD_KEYS.map((key) => ({ key, name: FIELDS[key].name })), { key: null, name: "通用" }]
                  : course
                    ? [...TRACK_KEYS.map((key) => ({ key, name: TRACKS[key].name })), { key: null, name: "通用" }]
                    : [...GENRE_KEYS.map((key) => ({ key, name: GENRES[key].name })), { key: null, name: "通用" }];
                const picked = resolveSubtype(detectedType, genre);
                const desc = picked
                  ? theory
                    ? FIELDS[picked as keyof typeof FIELDS].desc
                    : course
                      ? TRACKS[picked as keyof typeof TRACKS].desc
                      : GENRES[picked as keyof typeof GENRES].desc
                  : theory
                    ? "其他需要推导的内容，按通用方式安排"
                    : course
                      ? "其他动手操作的内容，按通用方式安排"
                      : "哲学、生物、医学、心理等，按知识点讲解";
                return (
                  <div className="mb-5">
                    <h3 id="confirm-genre-title" className="text-sm font-medium text-token-primary mb-1">
                      {theory || course ? "按哪类课来学" : "像哪类书一样写"}
                    </h3>
                    <p className="text-xs text-token-secondary mb-3">{desc}</p>
                    <div role="radiogroup" aria-labelledby="confirm-genre-title" className="flex flex-wrap gap-2">
                      {options.map(({ key, name }) => (
                        <button key={key ?? "general"} type="button" role="radio" aria-checked={picked === key}
                          onClick={() => setGenre(key)}
                          className={`choice-chip px-3 py-2 rounded-xl text-sm ${picked === key ? "choice-chip--active" : ""}`}>
                          {name}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })()}
              <div className="flex gap-3">
                <button type="button" onClick={() => setStep("input")} className="btn-ghost flex-1 px-4 py-3 rounded-xl text-sm">
                  修改目标
                </button>
                <button type="button" onClick={handleConfirmType}
                  className="btn-brand flex-[2] inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-medium text-sm">
                  开始评估 <ArrowRight size={16} />
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {/* ====== GENERATING QUIZ ====== */}
        {step === "generating_quiz" && (
          <motion.div key="generating_quiz" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="relative z-10 text-center px-4">
            <Loader2 size={40} className="mx-auto mb-4 text-token-brand animate-spin" />
            <h2 className="text-lg md:text-xl font-semibold text-token-primary mb-2">正在生成评估题目...</h2>
            <p className="text-sm text-token-secondary">
              按「{TYPE_LABELS[detectedType].name}」方式出题
            </p>
          </motion.div>
        )}

        {/* ====== ASSESSING ====== */}
        {step === "assessing" && currentQ && (
          <motion.div key="assessing" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="relative z-10 w-full max-w-xl px-3 md:px-6 flex flex-col h-full">
            {/* 内容区：可滚动 */}
            <div className="flex-1 overflow-y-auto pb-16 md:pb-6 pt-4">
              {/* 错误提示 - 计划生成失败时显示 */}
              {planError && (
                <div className="mb-4 p-4 rounded-xl bg-[rgba(255,59,48,0.1)] border border-[rgba(255,59,48,0.2)]">
                  <p className="text-sm text-[var(--color-danger)] font-medium mb-1">计划生成遇到问题</p>
                  <p className="text-xs text-[var(--color-danger)] opacity-80 mb-3">{planError}</p>
                  <button onClick={() => { void generateOutline(skillLevel, "assessing"); }}
                    className="px-4 py-2 bg-[var(--color-danger)] hover:bg-[var(--color-danger)] text-white rounded-lg text-xs font-medium transition-colors">
                    重新生成
                  </button>
                </div>
              )}
              {/* 进度条 */}
            <div className="w-full mb-4">
              <div className="flex items-center justify-between mb-2">
                <span className="type-caption md:text-xs text-token-secondary">能力评估 · 第 {currentQIndex + 1}/{quizQuestions.length} 题</span>
                <button onClick={handleSkipAssessment} className="type-caption md:text-xs text-token-secondary hover:text-token-primary transition-colors">
                  跳过评估
                </button>
              </div>
              <div className="h-1 progress-track rounded-full overflow-hidden">
                <motion.div className="h-full rounded-full" style={{ background: "linear-gradient(90deg, var(--brand-primary), var(--brand-secondary))" }}
                  animate={{ width: `${quizProgress}%` }} transition={{ duration: 0.3 }} />
              </div>
            </div>

            {/* 难度标签 */}
            <div className="flex items-center gap-2 mb-3">
              <span className="type-caption px-2 py-0.5 rounded-full font-medium" style={{
                color: DIFFICULTY_COLORS[currentQ.difficulty],
                background: `${DIFFICULTY_COLORS[currentQ.difficulty]}15`,
              }}>{DIFFICULTY_LABELS[currentQ.difficulty]}</span>
            </div>

            {/* 题目 */}
            <h2 className="text-base md:text-lg font-medium text-token-primary mb-5 leading-relaxed"><MathText text={currentQ.question} /></h2>

            {/* 选项 */}
            <div className="space-y-2.5 mb-5">
              {(["A", "B", "C", "D"] as const).map((opt) => {
                const optionText = currentQ[`options${opt}` as keyof QuizQuestion] as string;
                const isSelected = selectedOption === opt;
                const isCorrect = currentQ.correctAnswer === opt;
                const isWrong = answerSubmitted && isSelected && !isCorrect;
                const showCorrect = answerSubmitted && isCorrect;

                return (
                  <button key={opt} onClick={() => handleSelectOption(opt)} disabled={answerSubmitted}
                    className={`quiz-option w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left ${
                      showCorrect ? "quiz-option--correct" :
                      isWrong ? "quiz-option--wrong" :
                      isSelected ? "quiz-option--selected" : ""
                    }`}>
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 text-sm font-semibold ${
                      showCorrect ? "bg-[var(--color-success)] text-white" : isWrong ? "bg-[var(--color-danger)] text-white" :
                      isSelected ? "bg-[var(--brand-primary)] text-[var(--brand-foreground)]" : "quiz-option-letter"
                    }`}>
                      {showCorrect ? <CheckCircle2 size={16} /> : isWrong ? <XCircle size={16} /> : opt}
                    </div>
                    <MathText text={optionText} className="text-sm text-token-primary flex-1" />
                  </button>
                );
              })}
            </div>

            {/* 解析 */}
            <AnimatePresence>
              {answerSubmitted && (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="mb-5">
                  <div className="p-4 rounded-xl surface-panel">
                    <div className="flex items-center gap-2 mb-2">
                      <Lightbulb size={14} className="text-[var(--color-warning)]" />
                      <span className="text-xs font-medium text-[var(--color-warning)]">答案解析</span>
                    </div>
                    <p className="text-xs text-token-secondary leading-relaxed">
                      正确答案：<span className="text-[var(--color-success)] font-medium">{currentQ.correctAnswer}</span>
                      {currentQ.userAnswer && currentQ.userAnswer !== currentQ.correctAnswer && (
                        <span className="text-[var(--color-danger)]"> · 你的答案：{currentQ.userAnswer}</span>
                      )}
                    </p>
                    {currentQ.explanation && (
                      <MathText as="p" text={currentQ.explanation} className="text-xs text-token-secondary leading-relaxed mt-2" />
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            </div>

            {/* 按钮 - 固定底部，不被Tab Bar遮挡 */}
            <div className="flex-shrink-0 py-3 md:py-4 bg-[var(--bg-primary)] border-t border-token-surface -mx-3 md:mx-0 px-3 md:px-0">
              {!answerSubmitted ? (
                <button onClick={handleSubmitAnswer} disabled={!selectedOption}
                  className="btn-brand w-full py-3 rounded-xl text-sm font-medium">
                  提交答案
                </button>
              ) : (
                <button onClick={handleNextQuestion}
                  className="btn-brand w-full py-3 rounded-xl text-sm font-medium flex items-center justify-center gap-1">
                  {currentQIndex < quizQuestions.length - 1 ? "下一题 " : "完成评估 "}
                  <ArrowRight size={14} />
                </button>
              )}
            </div>
          </motion.div>
        )}

        {/* ====== GENERATING PLAN ====== */}
        {step === "generating_plan" && (
          <motion.div key="generating_plan" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="relative z-10 text-center px-4">
            <div className="relative w-40 h-40 md:w-64 md:h-64 mx-auto mb-4 md:mb-8" style={{ perspective: "800px" }}>
              <div className="absolute inset-0 flex items-center justify-center" style={{ transformStyle: "preserve-3d" }}>
                {Array.from({ length: 12 }).map((_, i) => {
                  const angle = (360 / 12) * i;
                  return (
                    <motion.div key={i} initial={{ opacity: 0, scale: 0 }} animate={{ opacity: 1, scale: 1, rotateY: [angle, angle + 360] }}
                      transition={{ opacity: { delay: i * 0.05, duration: 0.3 }, scale: { delay: i * 0.05, duration: 0.3 }, rotateY: { delay: i * 0.05, duration: 5, repeat: Infinity, ease: "linear" } }}
                      className="absolute" style={{ transform: `rotateY(${angle}deg) translateZ(${typeof window !== 'undefined' && window.innerWidth < 768 ? '80px' : '120px'})`, transformStyle: "preserve-3d" }}>
                      <div className="w-8 h-10 md:w-12 md:h-16 bg-[rgba(255,255,255,0.9)] rounded-md md:rounded-lg flex items-center justify-center shadow-lg shadow-[rgba(var(--brand-rgb),0.3)]">
                        <span className="type-caption md:text-sm font-bold text-[#0A0A0A]">D{i + 1}</span>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="w-16 h-16 md:w-20 md:h-20 rounded-full bg-[var(--brand-primary)] opacity-20 blur-xl" />
              </div>
            </div>
            <motion.h2 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
              className="text-xl md:text-2xl font-semibold text-token-primary mb-2">
              正在构建你的「{LEVEL_NAMES[skillLevel] || "中级"}」学习路径
            </motion.h2>
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }}
              className="text-sm text-token-secondary mb-4 md:mb-6">AI 正在根据你的水平生成个性化课程...</motion.p>
            <div className="w-56 md:w-72 mx-auto">
              <div className="h-1.5 progress-track rounded-full overflow-hidden">
                <motion.div className="h-full bg-gradient-to-r from-[var(--brand-primary)] to-[var(--brand-secondary)] rounded-full"
                  initial={{ width: "0%" }} animate={{ width: `${store.generationProgress}%` }} transition={{ duration: 0.5 }} />
              </div>
              <p className="type-caption md:text-xs text-token-secondary mt-2">{store.generationStage}</p>
            </div>
          </motion.div>
        )}

        {/* ====== OUTLINE PREVIEW ====== */}
        {step === "outline_preview" && (
          <motion.div key="outline_preview" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            className="relative z-10 w-full max-w-2xl px-3 md:px-6 flex flex-col max-h-[85vh]">
            <div className="text-center mb-4">
              <h2 className="text-xl md:text-2xl font-semibold text-token-primary mb-1">确认你的 {totalDays} 天学习大纲</h2>
              <p className="text-sm text-token-secondary">
                {bookOrder ? `${bookOrder.name}，每${dayUnit(planGenre)}承接前一${dayUnit(planGenre)}` : "按阶段循序渐进"}，确认后开始学习
              </p>
            </div>
            {planError && (
              <div className="mb-3 p-3 rounded-xl bg-[rgba(255,59,48,0.1)] border border-[rgba(255,59,48,0.2)] text-xs text-[var(--color-danger)]">
                {planError}
              </div>
            )}
            <div className="flex-1 overflow-y-auto rounded-2xl surface-panel p-3 mb-4 space-y-3">
              {bookPlan && (
                <div className="px-3 py-3 space-y-1">
                  <p className="type-caption text-token-secondary">{planVoice(planGenre) === "theory" ? "学完要能做什么" : dayUnit(planGenre) === "天" ? "课程目标" : "全书要回答的问题"}</p>
                  <p className="text-sm text-token-primary font-medium">{bookPlan.question}</p>
                  {bookPlan.threads.length > 0 && (
                    <p className="type-caption text-token-secondary">{dayUnit(planGenre) === "天" ? "主线" : "贯穿线索"}：{bookPlan.threads.join("；")}</p>
                  )}
                </div>
              )}
              {outlinePhaseGroups.map((group) => (
                <div key={`${group.phaseOrder}-${group.phaseName}`}>
                  <div className="mb-2 px-1">
                    <p className="text-xs font-medium text-token-brand-light">{group.phaseName}</p>
                    {bookPlan?.parts[group.phaseOrder - 1] && (
                      <p className="type-caption text-token-secondary mt-0.5">{bookPlan.parts[group.phaseOrder - 1].goal}</p>
                    )}
                  </div>
                  <div className="space-y-1">
                    {group.items.map((item) => (
                      <div key={item.dayNumber} className="flex gap-3 px-2 py-2 rounded-lg hover-surface">
                        <span className="type-caption text-token-brand font-medium w-8 flex-shrink-0 pt-0.5">D{item.dayNumber}</span>
                        <div className="min-w-0">
                          <p className="text-sm text-token-primary font-medium truncate">{item.title}</p>
                          {(item.anchor || item.learningObjective) && (
                            <p className="type-caption text-token-secondary truncate mt-0.5">
                              {[item.anchor, item.learningObjective].filter(Boolean).join(" · ")}
                            </p>
                          )}
                          {bookOrder && item.prerequisites && (
                            <p className="type-caption text-token-secondary truncate mt-0.5">承接{item.prerequisites}</p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div className="flex gap-3 pb-4">
              <button
                type="button"
                onClick={() => void generateOutline(skillLevel, "outline_preview")}
                disabled={isSavingOutline}
                className="btn-ghost flex-1 px-4 py-3 rounded-xl text-sm disabled:opacity-50"
              >
                重新生成
              </button>
              <button
                type="button"
                onClick={handleConfirmOutline}
                disabled={isSavingOutline}
                className="btn-brand flex-[2] inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-medium text-sm disabled:opacity-50"
              >
                {isSavingOutline ? <Loader2 size={16} className="animate-spin" /> : null}
                确认并开始学习
                {!isSavingOutline && <ArrowRight size={16} />}
              </button>
            </div>
          </motion.div>
        )}

        {/* ====== COMPLETE ====== */}
        {step === "complete" && (
          <motion.div key="complete" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
            className="relative z-10 text-center px-4 max-w-md">
            <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 300, damping: 20 }}
              className="w-16 h-16 md:w-20 md:h-20 mx-auto mb-4 md:mb-6 rounded-full flex items-center justify-center"
              style={{ background: `${LEVEL_COLORS[skillLevel]}15`, border: `1px solid ${LEVEL_COLORS[skillLevel]}30` }}>
              <Award size={36} style={{ color: LEVEL_COLORS[skillLevel] }} />
            </motion.div>
            <motion.h2 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
              className="text-2xl md:text-3xl font-semibold text-token-primary mb-2 md:mb-3">
              你的学习等级：{LEVEL_NAMES[skillLevel] || "中级"}
            </motion.h2>
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }}
              className="text-sm text-token-secondary mb-4">
              评估得分 {assessmentScore}/100 · 共 {totalDays} 天
            </motion.p>
            <motion.button initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 }}
              whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} onClick={() => navigate("/today")}
              className="btn-brand inline-flex items-center gap-2 px-6 md:px-8 py-3 md:py-4 rounded-2xl font-medium text-base md:text-lg brand-glow">
              进入学习看板 <ArrowRight size={20} />
            </motion.button>
          </motion.div>
        )}

        {/* ====== LIMIT ====== */}
        {step === "limit" && (
          <motion.div key="limit" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
            className="relative z-10 text-center px-4 max-w-md">
            <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 300, damping: 20 }}
              className="w-16 h-16 md:w-20 md:h-20 mx-auto mb-4 md:mb-6 rounded-full bg-[rgba(255,149,0,0.1)] border border-[rgba(255,149,0,0.2)] flex items-center justify-center">
              <AlertCircle size={32} className="text-[var(--color-warning)]" />
            </motion.div>
            <motion.h2 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
              className="text-xl md:text-2xl font-semibold text-token-primary mb-2 md:mb-3">计划数量已达上限</motion.h2>
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }}
              className="text-sm text-token-secondary mb-6">
              你已有 <span className="text-[var(--color-warning)] font-medium">{activePlanCount}</span> 个进行中的学习计划，系统限制最多同时管理 {MAX_ACTIVE_PLANS} 个。
              请先完成部分现有计划，或删除不需要的计划后再添加新的学习内容。
            </motion.p>
            <div className="flex flex-col sm:flex-row gap-3">
              <motion.button initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.7 }}
                whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} onClick={() => navigate("/today")}
                className="btn-brand flex-1 inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-medium text-sm">
                管理现有计划 <ArrowRight size={16} />
              </motion.button>
              <motion.button initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.8 }}
                whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} onClick={() => setStep("welcome")}
                className="btn-ghost flex-1 inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-medium text-sm">
                <ArrowLeft size={16} /> 返回
              </motion.button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
