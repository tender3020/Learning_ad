import type { Pool } from "mysql2/promise";
import type { InsertBookFramework } from "./schema";

/**
 * 各子类代表书的编排框架，依据公开的目录、出版社介绍和作者访谈整理，不含原书文字。
 * structure 给大纲用，说明全书怎样搭；craft 给正文用，说明一章怎样写。两者都不要写书名，避免模型照搬。
 */
type BookSeed = Required<
  Pick<InsertBookFramework, "genre" | "title" | "author" | "kind" | "pattern" | "structure" | "craft" | "sourceUrl">
>;

export const BOOK_FRAMEWORKS: BookSeed[] = [
  // ---- 人物 ----
  {
    genre: "person", title: "苏东坡传", author: "林语堂", kind: "trade", pattern: "chronological",
    structure: "按人生阶段分四卷：童年与青年、壮年、老练、流放岁月，每卷标明起止年份；章名用人名、地名和事件，写到去世为止",
    craft: "一章集中写一个地方或一次遭遇，亲友、对手和作品都放进当时的处境里写，不另设「成就」章",
    sourceUrl: "https://read.douban.com/ebook/38147889/",
  },
  {
    genre: "person", title: "张居正大传", author: "朱东润", kind: "trade", pattern: "chronological",
    structure: "十四章顺时间推进，从家世和少年写到身后；以政治处境的转折作分章点，一章是一段局势",
    craft: "人物放在同僚、君主和制度的关系里写，靠他在压力下的做法显出性格",
    sourceUrl: "https://read.douban.com/ebook/448077762/",
  },
  {
    genre: "person", title: "Steve Jobs", author: "Walter Isaacson", kind: "trade", pattern: "chronological",
    structure: "四十多章大体按时间走，每章再收拢到一个主题；同一条线（如疾病）分几次出现，每次推进一步",
    craft: "像对人讲故事一样讲事情，尽量不说教；后来才发生的事到时候再说；写出人物的矛盾，不替他圆",
    sourceUrl: "https://www.ecampus.com/steve-jobs-isaacson-walter/bk/9781451648539",
  },
  // ---- 事件 ----
  {
    genre: "event", title: "The Guns of August", author: "Barbara W. Tuchman", kind: "trade", pattern: "chronological",
    structure: "先用事前的一个场面让各方同时登场，再写各方的计划，然后密集地写爆发的几天，接着写战局，最后交代余波",
    craft: "越接近爆发时间走得越慢，几天可以占好几章；用计划和现实的落差制造紧张",
    sourceUrl: "https://en.wikipedia.org/wiki/The_Guns_of_August",
  },
  {
    genre: "event", title: "Midnight in Chernobyl", author: "Adam Higginbotham", kind: "trade", pattern: "chronological",
    structure: "从现场的一刻开篇，然后回到多年前；前半部背景章与标明时间地点的现场章交替，后半部写后果、调查和审判",
    craft: "技术原理拆成小块，放在马上要用到它的情节之前讲；每个现场都交代时间、地点和谁在场",
    sourceUrl: "http://www.obalkyknih.cz/file/toc/570530/pdf",
  },
  {
    genre: "event", title: "天朝的崩溃", author: "茅海建", kind: "trade", pattern: "problem_driven",
    structure: "从一个流传很广的定论开篇并加以检验，再写双方实力、战争经过、条约，最后追问责任",
    craft: "先摆流行说法，再列证据，把史实和传说分开；结论落在制度和认识上，不只归罪于一个人",
    sourceUrl: "https://book.douban.com/subject/25935941/",
  },
  // ---- 历史 ----
  {
    genre: "history", title: "万历十五年", author: "黄仁宇", kind: "trade", pattern: "multi_viewpoint",
    structure: "选定平常的一年，用皇帝、首辅、官员、将领、学者几个人各写一章，拼出同一个制度的困境",
    craft: "从一件小事或一场误会写起，再追问制度为什么会这样反应；个人的失败最后指向共同的原因",
    sourceUrl: "https://www.kingstone.com.tw/basic/2800000209470/",
  },
  {
    genre: "history", title: "国史大纲", author: "钱穆", kind: "textbook", pattern: "chronological",
    structure: "通史按时代分编，但每个时代只突出变动最大的方面：有的写学术，有的写制度，有的写社会经济，不平均用力",
    craft: "先用一两句提出这一段的判断，再用史料一层层支撑，读者能分清哪句是结论、哪句是依据",
    sourceUrl: "https://www.cp.com.cn/book/7-100-01766-1_25.html",
  },
  {
    genre: "history", title: "中国古代史教程", author: "朱绍侯 主编", kind: "textbook", pattern: "chronological",
    structure: "每章先有导读说明时代特点，再写社会演变过程，最后选几个对后来影响长远、至今仍有争论的专题深入",
    craft: "过程写清之后再做专题；专题介绍史料和不同看法，让读者看到结论是怎样得来的",
    sourceUrl: "https://lfglib.cn/ecohistory/xuekedongtai/217857.html",
  },
  // ---- 地理 ----
  {
    genre: "geography", title: "人文地理学", author: "赵荣 等", kind: "textbook", pattern: "thematic",
    structure: "按要素分章：人口、农业、工业、聚落、语言、宗教等，由基本条件讲到人的活动",
    craft: "一个要素沿着「从哪里起源、怎样扩散、现在分布在哪里、什么条件决定它」往下问，章末留思考题",
    sourceUrl: "https://xuanshu.hep.com.cn/front/book/findBookDetails?bookId=5ca243d7f18f967ee7f380be",
  },
  {
    genre: "geography", title: "Prisoners of Geography", author: "Tim Marshall", kind: "trade", pattern: "regional",
    structure: "一张地图一章，一章一个地区；每个地区都围绕地形给它的限制来写",
    craft: "先让读者看地图上的山、河、平原和海，再解释这个地方的人和国家为什么那样做",
    sourceUrl: "https://www.perlego.com/book/778316/prisoners-of-geography-ten-maps-that-explain-everything-about-the-world-pdf",
  },
  {
    genre: "geography", title: "这里是中国", author: "星球研究所", kind: "trade", pattern: "regional",
    structure: "沿地势阶梯推进，从自然荒野走到城市；每个地方只抓一条主线",
    craft: "一个地方分三到五幕，从形成写到今天；用一对矛盾（如毁灭与创造）把各幕串起来，尺度从全景推到近处",
    sourceUrl: "https://read.douban.com/ebook/441454528/",
  },
  // ---- 法律 ----
  {
    genre: "law", title: "刑法学讲义", author: "罗翔", kind: "trade", pattern: "doctrinal",
    structure: "先讲通用原理，再讲具体罪名；全书切成上百个短节，一节只解决一个问题",
    craft: "短案例引出道理，再换几个条件看结论怎样变，节末留一个没有给答案的问题",
    sourceUrl: "https://book.qq.com/book-chapter/32746295",
  },
  {
    genre: "law", title: "民法（第十版）", author: "王利明 等", kind: "textbook", pattern: "doctrinal",
    structure: "跟随法典的编章顺序：总则、物权、合同、人格、婚姻家庭、继承、侵权，后面的内容依靠前面的概念",
    craft: "一项制度依次说清是什么、什么条件下成立、产生什么后果，相近的制度放在一起区分",
    sourceUrl: "https://www.rdyc.cn/szjc/LAW/fx/2024/03/05/11031615927.html",
  },
  {
    genre: "law", title: "洞穴奇案", author: "彼得·萨伯", kind: "trade", pattern: "multi_viewpoint",
    structure: "全书只有一个案件，每章是一位法官的完整意见，立场各不相同",
    craft: "每种意见都写到最有力，并回应前面的意见；作者不宣布谁对，让读者自己裁判",
    sourceUrl: "https://read.douban.com/ebook/629456695/",
  },
  // ---- 政治 ----
  {
    genre: "politics", title: "公正", author: "迈克尔·桑德尔", kind: "trade", pattern: "problem_driven",
    structure: "从几场真实争议开篇，由争议带出几种思考方式，一章检验一种，后面的理论回应前面的漏洞",
    craft: "先让读者凭直觉选边，再为每种理论作最好的辩护，然后用反例逼出它的弱点，最后回到争议",
    sourceUrl: "https://unireadinglist.com/zh-cn/subjects/philosophy/justice-whats-the-right-thing-to-do/",
  },
  {
    genre: "politics", title: "政治学基础（第五版）", author: "王浦劬 等", kind: "textbook", pattern: "thematic",
    structure: "从利益讲起，依次到权力与权利、政治行为、政治体系、政治文化、政治发展和国际政治，前一环解释后一环",
    craft: "每个概念先说清含义，再分类型，再说它起什么作用；新概念从已讲过的概念推出来",
    sourceUrl: "https://www.sg.pku.edu.cn/xkjs/xkjsdt/1201900zfglxyx1379370.htm",
  },
  {
    genre: "politics", title: "中国历代政治得失", author: "钱穆", kind: "trade", pattern: "chronological",
    structure: "选五个朝代，每个朝代都回答同一组问题：政府组织、选举考试、赋税、兵役，便于前后比较",
    craft: "先讲一项制度当初为什么这样设，再讲它后来出了什么毛病；得和失都要交代",
    sourceUrl: "https://book.douban.com/subject/11229072/",
  },
  // ---- 文学 ----
  {
    genre: "literature", title: "中国文学史", author: "袁行霈 主编", kind: "textbook", pattern: "chronological",
    structure: "按文学自身的变化分段，不完全跟着朝代走；以作品为中心，重要作家单独成章",
    craft: "先交代创作处境，再进入作品，然后说艺术上新在哪里，最后看它影响了谁",
    sourceUrl: "https://xuanshu.hep.com.cn/front/book/findBookDetails?bookId=59cf65d7ba9eb884cf822ab6",
  },
  {
    genre: "literature", title: "How to Read Literature Like a Professor", author: "Thomas C. Foster", kind: "trade", pattern: "thematic",
    structure: "一章教一种读法（一个反复出现的意象、情节或手法），最后用一篇完整作品让读者自己试读",
    craft: "从读者熟悉的场面提问，用几部作品说明同一个规律，也说明什么时候不适用",
    sourceUrl: "https://www.perlego.com/book/593437/how-to-read-literature-like-a-professor-revised-a-lively-and-entertaining-guide-to-reading-between-the-lines-pdf",
  },
  {
    genre: "literature", title: "唐宋词十七讲", author: "叶嘉莹", kind: "trade", pattern: "chronological",
    structure: "按时间一讲一位或两位词人，每讲只选几首，后一位总与前一位比较",
    craft: "逐句细读，由字词讲到感受，再联系作者经历；通过比较说出每位作者独有的地方",
    sourceUrl: "https://weread.qq.com/web/bookDetail/dfd32470811e7cf8bg019743",
  },
];

const PATTERN_LABELS: Record<BookSeed["pattern"], string> = {
  chronological: "按时间",
  thematic: "按主题",
  regional: "按地区",
  doctrinal: "按学科体系",
  problem_driven: "由问题推动",
  multi_viewpoint: "多视角",
};

/** 写入内置的书并打印统计；不动用户自己加的书，也不改 is_active */
export async function seedBookFrameworks(pool: Pool): Promise<void> {
  for (const [i, b] of BOOK_FRAMEWORKS.entries()) {
    await pool.execute(
      `INSERT INTO book_frameworks (genre, title, author, kind, pattern, structure, craft, source_url, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE author=VALUES(author), kind=VALUES(kind), pattern=VALUES(pattern),
         structure=VALUES(structure), craft=VALUES(craft), source_url=VALUES(source_url),
         sort_order=VALUES(sort_order)`,
      [b.genre, b.title, b.author, b.kind, b.pattern, b.structure, b.craft, b.sourceUrl, i + 1],
    );
  }

  const [rows] = await pool.query(
    `SELECT genre, pattern, COUNT(*) AS n FROM book_frameworks WHERE is_active = 'true'
     GROUP BY genre, pattern ORDER BY genre, n DESC`,
  );
  const byGenre = new Map<string, string[]>();
  for (const { genre, pattern, n } of rows as Array<{ genre: string; pattern: BookSeed["pattern"]; n: number }>) {
    byGenre.set(genre, [...(byGenre.get(genre) ?? []), `${PATTERN_LABELS[pattern]} ${n}`]);
  }
  console.log(`✅ book_frameworks: 内置 ${BOOK_FRAMEWORKS.length} 本，启用中的编排方式：`);
  for (const [genre, counts] of byGenre) console.log(`   ${genre}: ${counts.join("、")}`);
}
