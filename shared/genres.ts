/**
 * 网络关联型的 7 个子类。每个子类按「一本书」来规划：阶段是全书的走向，写法让各章不重样。
 * 没有子类的目标（哲学、生物、医学等）继续使用 network_assoc 的通用阶段和模板。
 */
export type Genre =
  | "person"
  | "event"
  | "history"
  | "geography"
  | "law"
  | "politics"
  | "literature";

export interface ChapterForm {
  name: string;
  /** 这一章怎么写，给正文 prompt 用 */
  how: string;
}

export interface GenrePhase {
  name: string;
  goal: string;
  weight: number;
  difficulty: "basic" | "intermediate" | "advanced";
  topicHints: string[];
}

export interface GenreDefinition {
  name: string;
  desc: string;
  /** 章名的写法和要避开的写法 */
  titleGuide: string;
  titleAvoid: string;
  phases: GenrePhase[];
  forms: ChapterForm[];
}

export const GENRES: Record<Genre, GenreDefinition> = {
  person: {
    name: "人物",
    desc: "一个人的一生、选择和作品",
    titleGuide: "具体的人、地、事，带一点悬念，如「乌台：一百三十天的牢狱」「黄楼与洪水」",
    titleAvoid: "「早年经历」「主要成就」「历史评价」这类履历式标题",
    phases: [
      { name: "出场与来路", goal: "先让读者看见这个人，再看他从什么样的家庭、地方和时代里走出来", weight: 20, difficulty: "basic", topicHints: ["有代表性的一刻", "家庭与故乡", "早年的缺憾或渴望"] },
      { name: "成长与抉择", goal: "看他怎样进入自己的事业，在哪些岔路口作了选择", weight: 30, difficulty: "intermediate", topicHints: ["第一次成名或受挫", "师友与对手", "改变方向的决定"] },
      { name: "高峰与考验", goal: "看他最有力量的时候做成了什么，又为此付出了什么", weight: 30, difficulty: "intermediate", topicHints: ["代表作或关键事业", "正面冲突", "失败与代价"] },
      { name: "晚年与回响", goal: "把一生讲完，再看后人怎样理解他", weight: 20, difficulty: "advanced", topicHints: ["最后几年", "未完成的事", "身后的争论"] },
    ],
    forms: [
      { name: "场景开场", how: "从一个有时间、有地点的时刻写起，再回头交代他怎样走到这里，最后回到那一刻" },
      { name: "关键抉择", how: "围绕一次选择写：当时有几条路，各要付出什么，他选了哪条，身边的人怎么看，后来怎样" },
      { name: "人物关系", how: "写他和一个人（师友、对手、家人、上司）的关系怎样开始、变化、破裂或延续，从这段关系里看他" },
      { name: "作品的诞生", how: "以一件作品、发明或政策为中心：在什么处境下做出来，难在哪里，它怎样反过来改变他的处境" },
      { name: "失败与代价", how: "写一次挫折：事情怎样一步步变坏，哪些是他的错，哪些由不得他，谁跟着受了损失" },
      { name: "旁人的眼光", how: "换成同时代人的角度，看他们留下的记录怎样说他，互相矛盾的地方在哪里" },
      { name: "日常与习惯", how: "写钱、病、住处、饮食、工作方式，从日常里看性格；只用有记载的材料" },
      { name: "身后", how: "从他去世写到后人的争论：作品和名声怎样流传，哪些说法是后来加上去的。只用在最后几章" },
    ],
  },
  event: {
    name: "事件",
    desc: "一场战争、改革、事故从头到尾",
    titleGuide: "时刻、地点、人物或决定，如「1914 年 7 月的最后一封电报」「凌晨 1 点 23 分」",
    titleAvoid: "「事件背景」「事件经过」「历史意义」这类教科书式标题",
    phases: [
      { name: "引子与伏笔", goal: "让主要人物和各方力量入场，看清危险是怎样积累起来的", weight: 25, difficulty: "basic", topicHints: ["事前的一个场面", "各方想要什么", "被忽视的信号"] },
      { name: "爆发", goal: "按时间推进，看事情怎样一步步失去控制", weight: 35, difficulty: "intermediate", topicHints: ["导火索", "关键的几小时或几天", "现场的决定"] },
      { name: "转折与代价", goal: "看局面在哪里改变，代价落在谁身上", weight: 20, difficulty: "intermediate", topicHints: ["转折点", "另一方的处境", "普通人的遭遇"] },
      { name: "真相与余波", goal: "把事情讲完：责任怎样认定，留下什么，哪些问题还有争论", weight: 20, difficulty: "advanced", topicHints: ["调查与追责", "后来的改变", "流传的误解"] },
    ],
    forms: [
      { name: "倒计时", how: "按日期或时刻推进，每一小节是一个时间点；读者只知道当事人那时知道的事" },
      { name: "人物入场", how: "用一个人的经历带出一方力量：他从哪里来，想要什么，手里有什么筹码" },
      { name: "决策现场", how: "写一次关键决定：掌握了哪些信息，争论什么，为什么选了后来看是错的（或对的）那条路" },
      { name: "拆开机器", how: "停下来讲清一个机制（技术、制度、军事、财政），说明它为什么在这里失灵，然后回到事件" },
      { name: "另一方的视角", how: "换到对手、旁观者或另一国的位置，把同一段时间重看一遍" },
      { name: "普通人的代价", how: "写事件怎样落到具体人群身上，用有记载的经历和数字，不渲染" },
      { name: "追查真相", how: "像调查一样写：先摆出流行的说法，再看证据，说明哪些站得住、哪些还没有定论" },
    ],
  },
  history: {
    name: "历史",
    desc: "一个时代、国家或领域的历史",
    titleGuide: "具体的年份、地点、人物、物件或制度，如「一条鞭法：把徭役变成银子」",
    titleAvoid: "「时代背景」「经济发展」「文化繁荣」这类板块式标题",
    phases: [
      { name: "起点与格局", goal: "从一个具体切口进入这个时代，看清谁掌握什么、谁需要什么", weight: 20, difficulty: "basic", topicHints: ["有代表性的一年或一地", "各方力量", "遗留的老问题"] },
      { name: "变化的发生", goal: "抓住这个时代变动最大的方面，看新办法怎样出现", weight: 30, difficulty: "intermediate", topicHints: ["新制度或新技术", "推动变化的人", "受益者与反对者"] },
      { name: "高潮与危机", goal: "看变化走到顶点之后，矛盾怎样暴露出来", weight: 30, difficulty: "intermediate", topicHints: ["关键事件", "制度走样", "外部压力"] },
      { name: "余波与回看", goal: "讲完这段历史的结局，看它留给后来什么，史家在争论什么", weight: 20, difficulty: "advanced", topicHints: ["结局", "长期影响", "不同的解释"] },
    ],
    forms: [
      { name: "小事见全局", how: "从一件看似平常的小事写起，一层层追问，看出整个制度或时代的毛病" },
      { name: "时代横切", how: "选定一年或一座城，写不同身份的人在同一时间各自面对什么" },
      { name: "制度的来历", how: "写一项制度：为解决什么问题而设，怎样运转，谁钻了空子，后来怎样走样" },
      { name: "转折的日子", how: "放慢速度，按时间写关键的几天或几个月，看当时还有哪些可能" },
      { name: "史料追踪", how: "从一件文物、文书或考古发现出发，看史家怎样从它推断过去，哪里还说不准" },
      { name: "长线", how: "跟着一个因素（人口、气候、粮食、货币、道路）走几十年到几百年，看它怎样改变格局" },
      { name: "两种解释", how: "就同一件事摆出两种有分量的解释，各自的证据是什么，分歧在哪里" },
    ],
  },
  geography: {
    name: "地理",
    desc: "一个地方，或自然与人的关系",
    titleGuide: "具体的地方加上它的疑问或矛盾，如「为什么兰州长成一条线」「九寨沟：毁灭造出的水」",
    titleAvoid: "「地形概况」「气候特征」「人口分布」这类条目式标题",
    phases: [
      { name: "看见这片土地", goal: "从具体地点进入，学会看位置、地形和尺度", weight: 20, difficulty: "basic", topicHints: ["一个反常的现象", "位置与边界", "怎样读地图"] },
      { name: "自然怎样塑造它", goal: "弄清地形、水、气候怎样形成，又怎样相互影响", weight: 30, difficulty: "intermediate", topicHints: ["形成过程", "山河走向", "气候与水"] },
      { name: "人怎样利用它", goal: "看人在这些条件下怎样定居、耕种、筑城、修路和做生意", weight: 30, difficulty: "intermediate", topicHints: ["聚落与城市", "生计与产业", "交通与往来"] },
      { name: "冲突与未来", goal: "看资源、边界、灾害和环境变化带来的难题，把全书收束起来", weight: 20, difficulty: "advanced", topicHints: ["争夺与边界", "灾害与代价", "正在发生的变化"] },
    ],
    forms: [
      { name: "一地一问", how: "从一个地方的反常现象提问，逐层找原因，答案能用到别的地方" },
      { name: "沿线而行", how: "沿一条河、山脉、铁路或等高线走，每一小节是一站，看景观和生活怎样变化" },
      { name: "成形记", how: "写一处地貌或一座城市怎样形成：从最初到今天分几幕，每一幕是什么力量起作用" },
      { name: "地形出题", how: "写地形给人出的难题：山、海峡、平原、缺水怎样限制选择，人又怎样应对" },
      { name: "读一张图", how: "描述一幅分布图应当看什么：先看规律，再找例外，用例外检验解释" },
      { name: "两地对照", how: "选两个条件相近、结果不同的地方对照，找出起决定作用的因素" },
      { name: "人地之争", how: "写一次资源、灾害或环境冲突：各方的理由、办法和代价" },
    ],
  },
  law: {
    name: "法律",
    desc: "从案件学规则和法律思维",
    titleGuide: "一个案情或一个争点，如「捡到的手机不还，算什么」「醉酒的人签的合同」",
    titleAvoid: "「某某罪概述」「法律特征」「构成要件」这类讲义式标题",
    phases: [
      { name: "法律怎样看一件事", goal: "从案件进入，看清法律关心哪些事实、按什么顺序思考", weight: 15, difficulty: "basic", topicHints: ["生活里的纠纷", "谁对谁有什么权利", "规则从哪里来"] },
      { name: "核心规则", goal: "按这个部门法本身的体系顺序，用案件逐一讲清主要规则", weight: 40, difficulty: "intermediate", topicHints: ["主要规则", "成立的条件", "例外"] },
      { name: "边界与疑难", goal: "看规则在边界上怎样适用，相近的概念怎样区分", weight: 30, difficulty: "intermediate", topicHints: ["相似案件不同结果", "规则之间的冲突", "举证与程序"] },
      { name: "全景与争论", goal: "把规则连成体系，看背后的价值取舍和尚未解决的争论", weight: 15, difficulty: "advanced", topicHints: ["综合案件", "立法的取舍", "不同学说"] },
    ],
    forms: [
      { name: "案件开场", how: "先讲一个简短案情，让读者先判断，再引出规则，最后回到案情给出结论" },
      { name: "一字之差", how: "并排两个只差一个事实的案件，看结论为什么不同，由此找出关键条件" },
      { name: "拆一条规则", how: "把一条规则拆成几个条件，逐个用例子说明满足和不满足的样子；不背条号" },
      { name: "双方过招", how: "按原告（控方）、被告（辩方）、裁判者的顺序写，每一方都给出最有力的理由" },
      { name: "规则的来历", how: "写一条规则为解决什么问题而出现，没有它会怎样，它又带来什么新问题" },
      { name: "疑难案件", how: "提出一个没有标准答案的案件，给出两到三种完整的裁判思路，再比较它们的取舍" },
    ],
  },
  politics: {
    name: "政治",
    desc: "权力、制度和政治思想",
    titleGuide: "一个两难或一个运转中的制度，如「飓风过后，涨价该不该管」「一部法案怎样变成法律」",
    titleAvoid: "「政治权力的含义」「类型与作用」这类讲义式标题",
    phases: [
      { name: "问题从哪里来", goal: "从真实的争议进入，看清人们为什么需要政治", weight: 20, difficulty: "basic", topicHints: ["现实中的两难", "利益与冲突", "谁有权决定"] },
      { name: "思想与概念", goal: "用具体争议讲清核心概念，看重要思想家各自怎样回答", weight: 30, difficulty: "intermediate", topicHints: ["权力与合法性", "自由与平等", "思想家的处境"] },
      { name: "制度怎样运转", goal: "跟着一件具体的事走一遍，看制度在纸面上和实际中的差别", weight: 30, difficulty: "intermediate", topicHints: ["机构与程序", "选举与用人", "税收与军队"] },
      { name: "得失与争论", goal: "比较不同制度的得失，回到开头的难题重新判断", weight: 20, difficulty: "advanced", topicHints: ["跨国或跨时代比较", "改革的困境", "仍在继续的争论"] },
    ],
    forms: [
      { name: "两难开场", how: "从一场真实争议写起，让读者先选边，再逐步引出背后的原则，最后回到争议" },
      { name: "最强辩护", how: "为一种立场给出它最有力的理由，再提出最难回答的反对意见" },
      { name: "跟着走一遍", how: "跟着一张选票、一部法案、一笔税或一道命令走完全程，看谁在哪一步能改变它" },
      { name: "思想家与时代", how: "写一位思想家在什么处境里提出这个想法，他在反对谁，今天还能怎样用" },
      { name: "得失账", how: "对一项制度算账：当初解决了什么，谁得利，后来生出什么弊病" },
      { name: "对照", how: "用同一组问题去问两个国家或两个时代，看答案为什么不同" },
    ],
  },
  literature: {
    name: "文学",
    desc: "读懂作品、作家和文学史",
    titleGuide: "作品里的一个细节、人物或问题，如「宝玉为什么要摔玉」「一个『闹』字」",
    titleAvoid: "「作者简介」「思想内容」「艺术特色」这类鉴赏模板式标题",
    phases: [
      { name: "走进作品", goal: "从一个细节或场面进入，知道作品是在怎样的处境里写出来的", weight: 20, difficulty: "basic", topicHints: ["最抓人的一处", "作者的处境", "当时的读者"] },
      { name: "读懂文本", goal: "按作品或时间的顺序细读，看人物、情节和语言怎样起作用", weight: 35, difficulty: "intermediate", topicHints: ["关键段落", "人物的欲望与矛盾", "语言与节奏"] },
      { name: "读出门道", goal: "掌握几种读法，看出手法背后的用意", weight: 25, difficulty: "intermediate", topicHints: ["反复出现的意象", "叙述者可信吗", "结构的安排"] },
      { name: "比较与回响", goal: "放到其他作品和后来的读者中间去看，用学过的读法独立读一篇", weight: 20, difficulty: "advanced", topicHints: ["对读", "流传与改编", "独立试读"] },
    ],
    forms: [
      { name: "细读一段", how: "只读一小段，逐句看用词、顺序和省略，说明换一种写法会失去什么" },
      { name: "处境与作品", how: "写作者当时的处境，再看这些处境怎样进入作品；不把作品直接等同于作者经历" },
      { name: "一个问题", how: "提出一个阅读时真会产生的疑问，回到文本找线索，比较两种读法" },
      { name: "人物解剖", how: "写一个人物想要什么、害怕什么、怎样自欺，用他的言行作证据" },
      { name: "两篇对读", how: "把题材相近的两篇放在一起，看各自怎样处理，差别说明了什么" },
      { name: "追踪手法", how: "跟着一个意象、叙述角度或结构安排贯穿作品，看它每次出现时意思怎样变化" },
      { name: "作品的旅程", how: "写作品怎样写成、流传、被删改、改编或误读，后来的读者从中读出了什么" },
    ],
  },
};

export const GENRE_KEYS = Object.keys(GENRES) as [Genre, ...Genre[]];

/** 子类只属于网络关联型；其他类型或无法识别的值一律返回 null */
export function resolveGenre(learningType: string | null | undefined, genre: string | null | undefined): Genre | null {
  if (learningType !== "network_assoc") return null;
  return GENRE_KEYS.find((key) => key === genre) ?? null;
}

/** 模板和片段在 prompt 表里的 type_key，如 network_assoc:person */
export function genreTypeKey(genre: Genre): string {
  return `network_assoc:${genre}`;
}

/** 全书规划是大纲的第一步，与大纲共用 purpose，用单独的 type_key 区分 */
export function bookPlanTypeKey(genre: Genre): string {
  return `${genreTypeKey(genre)}:plan`;
}
