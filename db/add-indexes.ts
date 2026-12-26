/**
 * 给已有数据的库补齐 schema.ts 中声明的索引，可重复执行。
 *
 *   npm run db:indexes              补索引；遇到重复数据时只列出，不改动数据
 *   npm run db:indexes -- --dedupe  先合并或删除重复数据，再建唯一索引（执行前请备份）
 */
import "dotenv/config";
import { is } from "drizzle-orm";
import { getTableConfig, MySqlColumn, MySqlTable } from "drizzle-orm/mysql-core";
import { createConnection, type Connection, type RowDataPacket } from "mysql2/promise";
import * as schema from "./schema";

/** 每张表的重复数据处理方式；其他表出现重复时只报告 */
const DEDUPE: Record<string, (db: Connection) => Promise<void>> = {
  // 大纲重复来自两次保存，保留最后一次
  learning_outline: async (db) => {
    await db.query(`
      DELETE a FROM learning_outline a
      JOIN learning_outline b ON a.plan_id = b.plan_id AND a.day_number = b.day_number AND a.id < b.id`);
  },
  // 应用一直读写最早的一行，所以保留它；只有它没有正文时才让位给有正文的行
  learning_contents: async (db) => {
    const hasText = (row: string) => `(COALESCE(${row}.markdown_content, '') <> '')`;
    await db.query(`
      DELETE a FROM learning_contents a
      JOIN learning_contents b ON a.plan_id = b.plan_id AND a.day_number = b.day_number AND a.id <> b.id
      WHERE ${hasText("a")} < ${hasText("b")} OR (${hasText("a")} = ${hasText("b")} AND a.id > b.id)`);
  },
  // 学习数据累加到最早的一行，分数取最高，下次学习时会重新计算
  mastery_scores: async (db) => {
    await db.query(`
      UPDATE mastery_scores m
      JOIN (
        SELECT MIN(id) AS id, SUM(study_minutes) AS minutes, SUM(questions_asked) AS questions,
               SUM(correct_answers) AS correct, MAX(mastery_score) AS score
        FROM mastery_scores GROUP BY plan_id, user_id, knowledge_name HAVING COUNT(*) > 1
      ) d ON m.id = d.id
      SET m.study_minutes = d.minutes, m.questions_asked = d.questions,
          m.correct_answers = d.correct, m.mastery_score = d.score`);
    await db.query(`
      DELETE a FROM mastery_scores a
      JOIN mastery_scores b ON a.plan_id = b.plan_id AND a.user_id = b.user_id
        AND a.knowledge_name = b.knowledge_name AND a.id > b.id`);
  },
};

async function countDuplicates(db: Connection, table: string, columns: string) {
  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT COUNT(*) AS n FROM (SELECT 1 FROM \`${table}\` GROUP BY ${columns} HAVING COUNT(*) > 1) d`,
  );
  return Number(rows[0].n);
}

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is required");
  const dedupe = process.argv.includes("--dedupe");
  const db = await createConnection(url);
  let blocked = 0;

  try {
    const [rows] = await db.query<RowDataPacket[]>(
      "SELECT DISTINCT table_name AS t, index_name AS i FROM information_schema.statistics WHERE table_schema = DATABASE()",
    );
    const existing = new Set(rows.map((row) => `${row.t}.${row.i}`));

    for (const table of Object.values(schema)) {
      if (!is(table, MySqlTable)) continue;
      const { name: tableName, indexes } = getTableConfig(table);

      for (const { config } of indexes) {
        if (existing.has(`${tableName}.${config.name}`)) continue;
        const columns = config.columns
          .map((column) => {
            if (!is(column, MySqlColumn)) throw new Error(`${config.name} 含表达式列，请手动创建`);
            return `\`${column.name}\``;
          })
          .join(", ");

        if (config.unique) {
          const duplicates = await countDuplicates(db, tableName, columns);
          if (duplicates > 0 && dedupe && DEDUPE[tableName]) {
            await db.beginTransaction();
            await DEDUPE[tableName](db);
            await db.commit();
            console.log(`已处理 ${tableName} 的 ${duplicates} 组重复数据`);
          } else if (duplicates > 0) {
            blocked++;
            console.warn(`跳过 ${config.name}：${tableName} 有 ${duplicates} 组重复的 (${columns})`);
            continue;
          }
        }

        await db.query(
          `CREATE ${config.unique ? "UNIQUE " : ""}INDEX \`${config.name}\` ON \`${tableName}\` (${columns})`,
        );
        console.log(`已创建 ${config.name}`);
      }
    }
  } finally {
    await db.end();
  }

  if (blocked > 0) {
    console.warn("\n备份数据库后运行 npm run db:indexes -- --dedupe 处理重复数据");
    process.exitCode = 1;
  } else {
    console.log("索引已齐全");
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
