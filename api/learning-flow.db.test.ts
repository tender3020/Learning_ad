import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { eq, sql } from "drizzle-orm";
import {
  learningContents,
  learningOutline,
  learningPlans,
  masteryScores,
  qaHistory,
  studySessions,
  users,
} from "@db/schema";
import { MAX_ACTIVE_PLANS } from "@shared/plans";
import { appRouter } from "./router";
import { getDb } from "./queries/connection";
import { getPlanBook, replaceMarkdownIfUnchanged } from "./services/contentService";
import { prepareQARequest } from "./services/qaService";
import { getConsecutiveStudyDays } from "./services/studyStreak";

// 测试库的计划 id 可能与真实计划重合，不能删除真实配图
vi.mock("./lib/uploads", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./lib/uploads")>()),
  removePlanUploads: async () => {},
}));

// 需要已迁移的数据库；测试只读写自己创建的用户
describe.skipIf(!process.env.DATABASE_URL)("学习流程（数据库）", () => {
  const db = process.env.DATABASE_URL ? getDb() : (undefined as never);
  let userId: number;
  let planId: number;
  let caller: ReturnType<typeof appRouter.createCaller>;

  const cleanup = async () => {
    const plans = await db
      .select({ id: learningPlans.id })
      .from(learningPlans)
      .where(eq(learningPlans.userId, userId));
    for (const plan of plans) await caller.learning.deletePlan({ planId: plan.id });
  };

  beforeAll(async () => {
    const [result] = await db.insert(users).values({ phone: `t${Date.now()}` });
    userId = Number(result.insertId);
    const [user] = await db.select().from(users).where(eq(users.id, userId));
    caller = appRouter.createCaller({
      req: new Request("http://localhost"),
      resHeaders: new Headers(),
      user,
    });
  });

  beforeEach(async () => {
    await cleanup();
    ({ planId } = await caller.learning.createPlan({ goal: "测试", totalDays: 30 }));
  });

  afterAll(async () => {
    await cleanup();
    await db.delete(users).where(eq(users.id, userId));
    await db.$client.end();
  });

  const addLesson = async (dayNumber: number, markdownContent = `第 ${dayNumber} 课`) => {
    const [result] = await db.insert(learningContents).values({
      planId,
      outlineId: dayNumber,
      dayNumber,
      markdownContent,
      isGenerated: "completed",
    });
    return Number(result.insertId);
  };

  it("进行中的计划达到上限后拒绝新建", async () => {
    for (let i = 1; i < MAX_ACTIVE_PLANS; i++) {
      await caller.learning.createPlan({ goal: "测试" });
    }
    await expect(caller.learning.createPlan({ goal: "测试" })).rejects.toThrow("最多同时进行");
    await caller.learning.completePlan({ planId });
    await expect(caller.learning.createPlan({ goal: "测试" })).resolves.toBeTruthy();
  });

  it("进度最多比已生成课程多一天，且不回退", async () => {
    const update = async (currentDay: number) =>
      (await caller.learning.updateProgress({ planId, currentDay })).currentDay;
    expect(await update(30)).toBe(1);
    await addLesson(1);
    await addLesson(2);
    expect(await update(2)).toBe(2);
    expect(await update(9999)).toBe(3);
    expect(await update(1)).toBe(3);
  });

  it("问答上下文取最近的记录并按时间正序", async () => {
    await db.insert(learningOutline).values({ planId, dayNumber: 1, title: "变量" });
    await addLesson(1);
    await db.insert(qaHistory).values(
      Array.from({ length: 45 }, (_, i) => ({
        userId,
        planId,
        dayNumber: 1,
        question: `问题${i + 1}`,
        answer: `回答${i + 1}`,
      })),
    );
    const { history } = await prepareQARequest(db, userId, planId, 1);
    const questions = history.filter((m) => m.role === "user").map((m) => m.content);
    expect(questions.at(0)).toBe("问题26");
    expect(questions.at(-1)).toBe("问题45");
  });

  it("答题次数按题目计算，正确率来自答题记录", async () => {
    const submit = (question: string, isCorrect: boolean) =>
      caller.mastery.submitQuiz({
        planId,
        dayNumber: 1,
        knowledgeName: "变量",
        question,
        userAnswer: "A",
        correctAnswer: isCorrect ? "A" : "B",
        isCorrect,
      });
    expect((await submit("第一题", false)).attemptNumber).toBe(1);
    expect((await submit("第二题", true)).attemptNumber).toBe(1);
    expect((await submit("第一题", true)).attemptNumber).toBe(2);
    expect(await caller.mastery.getStats({ planId })).toMatchObject({ quizCorrect: 2, quizAccuracy: 67 });
  });

  it("记录学习时长并按日期计算连续天数", async () => {
    await caller.mastery.recordStudy({ planId, dayNumber: 1, knowledgeName: "变量", minutes: 5 });
    await caller.mastery.recordStudy({ planId, dayNumber: 1, knowledgeName: "变量", minutes: 7 });
    const [score] = await db.select().from(masteryScores).where(eq(masteryScores.planId, planId));
    expect(score.studyMinutes).toBe(12);
    expect(await getConsecutiveStudyDays(db, userId, planId)).toBe(1);

    for (const daysAgo of [1, 2, 4]) {
      await db.insert(studySessions).values({
        userId,
        planId,
        dayNumber: 1,
        createdAt: sql`NOW() - INTERVAL ${daysAgo} DAY`,
      });
    }
    expect(await getConsecutiveStudyDays(db, userId, planId)).toBe(3);
  });

  it("正文已更新时配图结果不会覆盖", async () => {
    const id = await addLesson(1, "旧课程");
    expect(await replaceMarkdownIfUnchanged(db, id, "旧课程", "旧课程+配图")).toBe(true);
    expect(await replaceMarkdownIfUnchanged(db, id, "旧课程", "过期结果")).toBe(false);
    const lesson = await caller.content.getContent({ planId, dayNumber: 1 });
    expect(lesson?.markdownContent).toBe("旧课程+配图");
  });

  it("子类、全书结构和每章的写法随计划与大纲保存，其他类型不保存", async () => {
    await cleanup();
    const goal = "苏轼传";
    const { planId: id } = await caller.learning.createPlan({ goal, learningType: "network_assoc", genre: "person" });
    const bookPlan = {
      order: "life",
      question: "他为什么一再被贬",
      threads: ["与苏辙的往来"],
      parts: [{ name: "贬谪", goal: "从名臣到罪官", days: 1, must: ["乌台诗案"] }],
    };
    const chapter = { dayNumber: 1, title: "乌台", anchor: "1079 年，42 岁", chapterForm: "场景开场", beat: "湖州被捕", hook: "谁救了他" };
    await caller.learning.saveOutline({ planId: id, outline: [chapter], bookPlan });
    const saved = await caller.learning.getOutline({ planId: id });
    expect(saved).toMatchObject({ genre: "person", bookPlan });
    expect(saved.outline[0]).toMatchObject(chapter);
    expect(await getPlanBook(db, id)).toEqual({ genre: "person", bookPlan });

    await caller.learning.saveOutline({ planId: id, outline: [chapter] });
    expect((await getPlanBook(db, id)).bookPlan).toBeNull();

    const other = await caller.learning.createPlan({ goal, learningType: "language", genre: "person" });
    await caller.learning.saveOutline({ planId: other.planId, outline: [chapter], bookPlan });
    expect(await getPlanBook(db, other.planId)).toEqual({ genre: null, bookPlan: null });
  });
});
