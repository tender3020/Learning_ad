import type { Genre } from "./genres";
import type { Track } from "./tracks";

/** 计划的子类：网络关联型的书籍类别，或操作逻辑型的课程类别 */
export type PlanKind = Genre | Track;

/**
 * 全书结构：先于章节确定，保证大纲有主线、不漏关键内容。
 * 同一子类下，目标不同推进方式也不同：读一部小说按文本顺序，读文学史按时间。
 */
export interface BookOrder {
  key: string;
  name: string;
  /** 什么样的目标用这种方式 */
  when: string;
  /** 主线按什么顺序走、在哪里分部 */
  spine: string;
  /** 后一章凭什么接在前一章后面 */
  link: string;
  /** 每章在主线上的位置怎么写 */
  anchor: string;
  /** 读完应当覆盖的内容 */
  cover: string;
  /** 严格按年份先后，可以用年份检查顺序 */
  timed?: boolean;
}

export interface BookPart {
  name: string;
  goal: string;
  days: number;
  must: string[];
}

export interface BookPlan {
  order: string;
  question: string;
  threads: string[];
  parts: BookPart[];
}

export const BOOK_ORDERS: Record<Genre, [BookOrder, ...BookOrder[]]> = {
  person: [
    {
      key: "life", name: "按一生推进", timed: true,
      when: "想了解一个人的一生，如「苏轼传」「了解乔布斯」",
      spine: "按年份从来路写到去世；在处境大变的地方分部（换了地方、身份、对手或靠山），不按十年一段平分",
      link: "前一章的选择造成后一章的处境",
      anchor: "年份和年龄，如「1079 年，42 岁」",
      cover: "家庭与起点、怎样进入事业、至少两次重大选择、代表作或主要事业、最重的挫折、最重要的两三段关系、晚年与去世",
    },
    {
      key: "works", name: "按作品或思想的形成推进", timed: true,
      when: "重点是一个人的作品、发明或学说，如「尼采的思想」「爱因斯坦怎样想出相对论」",
      spine: "按作品或想法形成的先后；关注的问题变了就分部，生平只写影响作品的部分",
      link: "后一部作品回应、修正或推翻前一部留下的问题",
      anchor: "年份和作品，如「1905 年，狭义相对论」",
      cover: "最初的问题、受谁影响、几部关键作品各自的主张、中途的转向、受到的批评、最后的样子和后来的影响",
    },
    {
      key: "group", name: "按人物相继登场推进",
      when: "目标是一群人，如「三国人物」「建安七子」",
      spine: "一人一到三章，按他们进入共同故事的先后登场；按阵营、世代或关系分部",
      link: "下一个人已经在上一个人的故事里出现过",
      anchor: "人物和他登场的时候，如「周瑜，赤壁之前」",
      cover: "这群人因什么聚在一起、每个关键人物的处境与选择、彼此的合作与冲突、各自的结局",
    },
  ],
  event: [
    {
      key: "timeline", name: "按事发时间推进", timed: true,
      when: "一件起止清楚的事，如一场战役、事故、政变",
      spine: "伏笔、导火索、失控、转折、收场、追责；越接近关键时刻，一章覆盖的时间越短",
      link: "前一章的决定逼出后一章的局面",
      anchor: "日期或时刻，如「1914 年 7 月 28 日」",
      cover: "各方想要什么、被忽视的信号、导火索、几个关键决定、转折点、伤亡与代价、责任认定、仍有争论的地方",
    },
    {
      key: "stages", name: "按阶段推进", timed: true,
      when: "持续多年的过程，如一场改革、革命或长期战争",
      spine: "按阶段分部，每个阶段都有目标、行动和反弹",
      link: "上一阶段没有解决的问题，成为下一阶段的起因",
      anchor: "年份或起止年份，如「1069—1070 年」",
      cover: "为什么非变不可、主要推动者与反对者、每个阶段的关键措施、谁受益谁受损、成败的转折、最后留下什么",
    },
    {
      key: "inquiry", name: "按追查真相推进",
      when: "原因或责任有争议的事，如悬案、事故原因",
      spine: "先写结果和流行的说法，再一条条查证据，最后给出目前最站得住的解释",
      link: "新证据支持或推翻前一章的说法",
      anchor: "本章要查的疑点，如「阀门为什么是开着的」",
      cover: "已知事实、几种主要说法、每种说法的证据和漏洞、调查过程、目前的共识和未解之处",
    },
  ],
  history: [
    {
      key: "period", name: "按时间推进", timed: true,
      when: "一个朝代、国家或时代，如「明朝历史」「日本近代史」",
      spine: "按时间走，在主要矛盾改变的地方分部，不机械地按君主或世纪分",
      link: "前一时期的解决办法，变成后一时期的难题",
      anchor: "年份或起止年份，如「1380 年」",
      cover: "怎样建立、基本制度、财政与民生、对外关系、思想与社会、由盛转衰的转折、重要的改革或战争、怎样结束",
    },
    {
      key: "survey", name: "按时代推进", timed: true,
      when: "几百年到几千年的通史，如「中国通史」「世界史」",
      spine: "一部分一个时代，每个时代突出变动最大的方面；主要时代都要有，篇幅看变化大小",
      link: "上一个时代留下的格局，是下一个时代的起点",
      anchor: "时代和年份，如「北魏，494 年」",
      cover: "每个主要时代、时代之间的转折、反复出现的老问题（如中央与地方、土地与赋税）",
    },
    {
      key: "topic", name: "按关键变化推进", timed: true,
      when: "一个领域或事物的历史，如「科技史」「货币史」「丝绸之路」",
      spine: "按关键变化的先后，出现一种新做法就分部",
      link: "新做法解决了旧做法的缺陷，又带来新的问题",
      anchor: "年份和变化，如「1024 年，官交子」",
      cover: "最早的形态、几次关键突破、推动它的人和条件、传播与反对、对普通人生活的改变、今天的样子",
    },
    {
      key: "slice", name: "横切一个时刻",
      when: "某一年、某座城或很短的时段，如「1587 年的明朝」「盛唐长安」",
      spine: "一部分写一类人或一个角落，由表面的日常走到背后的制度",
      link: "上一章的人遇到的难题，换下一章的人来看，原因更深一层",
      anchor: "人物或地点，如「西市的胡商」",
      cover: "不同身份的人、日常生活、制度怎样运转、共同的困境、后来的走向",
    },
  ],
  geography: [
    {
      key: "route", name: "沿路线推进",
      when: "一个国家、地区或一条河、一条路，如「中国地理」「走读长江」",
      spine: "选一条能串起全境的路线（由高到低、由源头到入海、由内陆到沿海），一部分一个地理单元",
      link: "下一站和上一站相邻，条件变了，生活也跟着变",
      anchor: "地点，如「河西走廊·张掖」",
      cover: "主要地形单元、水系、气候差异、主要城市、生计与产业、交通、资源与环境难题；各大区域都要走到",
    },
    {
      key: "system", name: "按知识体系推进",
      when: "一门地理学科，如「自然地理入门」「人文地理」",
      spine: "由基础到综合：位置与地图、地貌、大气与水，再到人口、农业、工业、城市、交通、环境；只取与目标有关的部分",
      link: "解释后一个要素，要用到前一个要素",
      anchor: "要素和地点，如「季风·孟买」",
      cover: "这门学科的核心概念、每个要素的成因与分布规律、要素之间的相互影响、一个综合区域分析",
    },
    {
      key: "question", name: "按问题逐层追问",
      when: "一个地理或地缘问题，如「为什么中东冲突不断」「中国人口为什么集中在东部」",
      spine: "从现象开始，由自然条件问到资源、交通、历史，再到人的决策，一部分一层原因",
      link: "前一层原因解释不了的例外，引出下一层",
      anchor: "本章追问的问题，如「没有河，边界画在哪里」",
      cover: "现象本身、自然条件、资源与交通、历史形成的边界或分布、各方的选择、有哪些反例、今后的变化",
    },
  ],
  law: [
    {
      key: "branch", name: "按学科体系推进",
      when: "一个部门法，如「民法」「刑法入门」「公司法」",
      spine: "按这门法本身的体系：先通用概念，再各项制度，最后责任与救济；分部跟随体系的大块",
      link: "后面的规则要用到前面的概念",
      anchor: "在体系里的位置，如「总则·行为能力」",
      cover: "基本原则、主体、主要制度及其条件、例外、责任、救济途径、一个综合案件；体系的主要大块不能缺",
    },
    {
      key: "matter", name: "按办事过程推进",
      when: "生活或工作里的一类事务，如「租房纠纷」「劳动合同」「创业要懂的法律」",
      spine: "按事情发生的先后：开始之前、签订、履行、出问题、结束、争议解决",
      link: "前一步怎样做，决定后一步有没有主动权",
      anchor: "事情进行到哪一步，如「签约前·核实房东」",
      cover: "各方的权利义务、每一步的常见风险、要留的证据、违约与解除、协商、仲裁或诉讼的顺序与时限",
    },
    {
      key: "cases", name: "按案件和争点推进",
      when: "法律思维、法理或判例，如「法理学入门」「美国宪法判例」",
      spine: "从直觉容易判断的案件走到难案，一部分一个争点；判例法按判决先后",
      link: "后一个案件检验、限制或推翻前一个案件得出的规则",
      anchor: "争点或案件，如「恶法是不是法」",
      cover: "核心争点、几种有代表性的裁判思路、每种思路的弱点、现实里怎样取舍、一个需要综合判断的案件",
    },
  ],
  politics: [
    {
      key: "concepts", name: "按概念依次搭建",
      when: "政治学入门或原理，如「政治学基础」「什么是民主」",
      spine: "由现实争议引出概念，先有的概念用来解释后面的：利益与冲突、权力与合法性、权利、制度、参与、变迁",
      link: "后一个概念用来解决前一个概念留下的难题",
      anchor: "概念，如「合法性」",
      cover: "核心概念、概念之间的关系、每个概念的现实例子、主要的反对意见、用全部概念分析一个综合问题",
    },
    {
      key: "thinkers", name: "按思想家的先后回应推进", timed: true,
      when: "政治思想史或某个流派，如「西方政治思想史」「自由主义」",
      spine: "按时间，在问题发生转变的地方分部",
      link: "后一位思想家回应前一位的漏洞，或者面对新的时代问题",
      anchor: "年代和思想家，如「1651 年，霍布斯」",
      cover: "每个转折处的代表人物、他面对的处境、核心主张、最有力的批评、今天还在用的部分",
    },
    {
      key: "machine", name: "按权力运行的过程推进",
      when: "一个国家或组织现行的制度，如「美国政治制度」「联合国怎样运作」",
      spine: "权力怎样产生、怎样决策、怎样执行、怎样被监督、怎样更替",
      link: "前一个环节产生的权力，由后一个环节使用或限制",
      anchor: "机构或程序，如「参议院·阻挠议事」",
      cover: "主要机构、权力来源、决策程序、中央与地方、选举或任命、监督与制衡、纸面和实际的差别",
    },
    {
      key: "evolution", name: "按制度或格局的演变推进", timed: true,
      when: "制度史或国际关系的演变，如「中国历代政治制度」「冷战」",
      spine: "按时代分部，对每个时代追问同一组问题，便于比较",
      link: "上一个时代的弊病，是下一个时代改制的理由",
      anchor: "时代和年份，如「唐，三省六部，7 世纪」",
      cover: "每个主要时代的安排、当初为什么这样设、怎样走样、前后比较、延续到今天的部分",
    },
  ],
  literature: [
    {
      key: "text", name: "按作品顺序细读",
      when: "一部作品，如「读懂红楼梦」「哈姆雷特」",
      spine: "跟着文本从开头读到结尾，在情节或情绪转向的地方分部；诗集、短篇集按编排或写作先后",
      link: "前面埋下的细节，在后面起作用",
      anchor: "回目、章节、幕次或篇名，如「第三回，黛玉进府」",
      cover: "开头怎样立住、主要人物的出场与变化、几条主要情节线、关键场面、结局、成书或版本问题、几种主要读法",
    },
    {
      key: "writer", name: "按创作历程推进", timed: true,
      when: "一位作家，如「鲁迅的作品」「李白诗歌」",
      spine: "按作品写成的先后，在风格或题材改变的地方分部；一章以一两篇作品为中心",
      link: "后一篇作品延续或推翻前一篇的写法",
      anchor: "年份和作品，如「1918 年，《狂人日记》」",
      cover: "早期作品、成名作、风格的转变、几部代表作、反复出现的主题、晚期作品、后人的评价分歧",
    },
    {
      key: "movement", name: "按文学的演变推进", timed: true,
      when: "文学史、体裁或流派，如「唐诗史」「俄国小说」",
      spine: "按时间，在写法发生变化的地方分部，不只跟着朝代走",
      link: "后来的作者不满足于前人的写法，找到新路",
      anchor: "时期和代表作家，如「盛唐，王维」",
      cover: "源头、每个阶段的代表作家和作品、写法上的突破、作家之间的影响与竞争、由盛转变的原因、对后世的影响",
    },
    {
      key: "reading", name: "按读法由浅入深",
      when: "学会欣赏或分析文学，如「怎样读诗」「小说鉴赏入门」",
      spine: "由最容易上手的读法到综合读法：词句、意象、人物、叙述、结构、对读",
      link: "新的读法要用到前面学会的读法",
      anchor: "读法和篇目，如「看叙述者·《孔乙己》」",
      cover: "每种读法配一篇合适的作品、什么时候不适用、不同体裁的差别、最后独立读一篇完整作品",
    },
  ],
};

/**
 * 操作逻辑型各子类的推进方式。这类课的递进靠「依赖」：后面用到的东西前面必须已经做过，
 * 每天结束时都有一个能运行、能检查的成果。
 */
export const TRACK_ORDERS: Record<Track, [BookOrder, ...BookOrder[]]> = {
  language: [
    {
      key: "basics", name: "按语法的依赖推进",
      when: "从零学一门语言，如「Python 入门」「零基础学 JavaScript」",
      spine: "按依赖顺序：先能运行，再数据、判断、循环，然后函数、数据结构、文件与库；在能力上一个台阶的地方分阶段",
      link: "今天用到的语法，前面几天都已经练过",
      anchor: "今天结束时能写出的程序，如「能判断闰年的小程序」",
      cover: "环境与运行、变量与类型、输入输出、条件、循环、函数、常用数据结构、文件读写、错误处理、常用库、一个综合小程序",
    },
    {
      key: "projects", name: "按一个个小作品推进",
      when: "有一点基础，或更想边做边学，如「用 Python 做小游戏」「JavaScript 做网页效果」",
      spine: "一个阶段做一个小作品，作品由小到大；每个作品需要的新语法在用到的那天讲",
      link: "今天接着昨天的作品往下做，或用昨天学会的东西开始新作品",
      anchor: "作品和做到哪一步，如「猜数字游戏·判断大小」",
      cover: "每个作品用到的核心语法、作品从空文件到能运行的全过程、常见错误、最后一个综合作品",
    },
    {
      key: "gaps", name: "按补齐短板推进",
      when: "已经会写一些代码，想系统补齐，如「Python 进阶」「我总是写不好函数」",
      spine: "先找出容易出错或没掌握的地方，按依赖关系从基础的短板补起，最后用一个综合任务检验",
      link: "今天补的短板，是昨天那个问题背后更深一层的原因",
      anchor: "要补的短板，如「可变对象作为默认参数」",
      cover: "常见误区、背后的运行机制、正确写法与适用场合、与相近写法的区别、综合检验",
    },
  ],
  project: [
    {
      key: "features", name: "按功能逐步推进",
      when: "做出一个具体的程序或应用，如「用 Python 写一个记账程序」「做一个博客网站」",
      spine: "先做出最小可运行版本，再一个功能一个功能地加，最后处理错误、整理和交付；一个阶段一组相关功能",
      link: "今天在昨天能运行的版本上加一个功能或改进一处",
      anchor: "项目做到哪一步，如「记账程序·能保存到文件」",
      cover: "项目结构、核心数据、每个主要功能、数据保存、出错处理、测试、整理与交付",
    },
    {
      key: "layers", name: "按层次推进",
      when: "有多个组成部分的项目，如「前后端分离的网站」「一个爬虫加数据库」",
      spine: "按数据、核心逻辑、接口或界面、集成的顺序，每层先做最简单的版本再补全",
      link: "今天这一层用到昨天做好的那一层",
      anchor: "所在的层次和做到哪一步，如「数据层·建表与写入」",
      cover: "每一层的职责、层与层怎样连接、每层的最小版本、集成起来运行、出错处理、部署",
    },
    {
      key: "rebuild", name: "按重做与改进推进",
      when: "已经有一个能用的版本或跟着教程做过，想真正弄懂并改进，如「重构我的爬虫」",
      spine: "先让现有版本跑起来并看懂，再逐处找出问题、改进、验证，最后加上新功能",
      link: "今天改进的地方，是昨天发现的问题",
      anchor: "改进的部分，如「把重复的请求代码收成函数」",
      cover: "现有版本的结构和问题、每处改进的理由和验证、新增功能、改进前后的对比",
    },
  ],
  data: [
    {
      key: "pipeline", name: "按数据处理的流程推进",
      when: "学会一套数据处理工具，如「SQL 入门」「pandas 数据分析」「Excel 数据处理」",
      spine: "按拿到数据、看懂、清洗、整理、计算、呈现的顺序；同一份示例数据从头用到尾",
      link: "今天处理的是昨天处理后的数据",
      anchor: "数据走到哪一步，如「订单表·日期已统一」",
      cover: "导入与查看、常见的脏数据及清洗、筛选与排序、分组汇总、多表合并、图表、结果核对、写成可重复运行的步骤",
    },
    {
      key: "questions", name: "按要回答的问题推进",
      when: "用数据回答具体问题，如「分析我店里的销售数据」「用 SQL 分析用户行为」",
      spine: "一个阶段回答一个问题，问题由浅入深；每个问题需要的新方法在用到时讲",
      link: "今天的问题建立在昨天得出的结论上，或用昨天的方法处理更难的问题",
      anchor: "要回答的问题和用到的方法，如「哪类客户最容易流失·分组」",
      cover: "每个问题的处理过程、结论和可信度检查、用到的方法、最后把分析写成报告或可重复的步骤",
    },
    {
      key: "tools", name: "按工具的能力推进",
      when: "系统掌握一个工具的功能，如「Excel 函数大全式学习」「SQL 进阶」",
      spine: "按工具能力由基础到综合：常用操作、进阶功能、组合使用、性能与规范；每一步都落在真实数据上",
      link: "今天的功能要用到前面学过的功能",
      anchor: "功能和使用场景，如「窗口函数·按月排名」",
      cover: "核心功能、每个功能的适用场合和常见错误、功能之间的组合、一个综合任务",
    },
  ],
  software: [
    {
      key: "tasks", name: "按真实任务推进",
      when: "学会用软件完成工作中的事，如「Excel 做报表」「Photoshop 修图」「剪映剪视频」",
      spine: "一个阶段完成一类真实任务，任务由简单到完整；每个任务都产出一个能用的成果",
      link: "今天的任务用到昨天学会的操作，或接着昨天的成果继续做",
      anchor: "完成的任务和成果，如「月度报表·已做好透视表」",
      cover: "基本操作、每类任务的完整步骤、常见错误、效率技巧、最后独立完成一个综合任务并交付",
    },
    {
      key: "product", name: "按一件作品推进",
      when: "用软件做出一件完整的作品，如「用 Figma 设计一个 App 界面」「做一个宣传海报」",
      spine: "跟着作品从构思、素材、制作、调整到导出的顺序，每一步都在同一件作品上继续",
      link: "今天在昨天的作品上继续做下一步",
      anchor: "作品做到哪一步，如「海报·排版完成」",
      cover: "作品的目标和要求、素材准备、每个制作步骤、调整与检查、导出与交付",
    },
    {
      key: "features", name: "按功能由浅入深",
      when: "系统熟悉一款软件，如「全面学会 Notion」「Word 排版」",
      spine: "按功能由基础到综合，每个功能都用一个小任务练会，最后组合成完整任务",
      link: "今天的功能建立在前面学过的操作上",
      anchor: "功能和练习任务，如「样式·统一标题格式」",
      cover: "界面与基本操作、核心功能、进阶功能、功能组合、规范与交付",
    },
  ],
  command: [
    {
      key: "workflow", name: "按日常工作流程推进",
      when: "学会一个工具的日常使用，如「Git 入门」「Linux 常用命令」「Docker 入门」",
      spine: "按真实工作的顺序：装好、日常操作、协作或组合、出错恢复；每一步都在同一个练习环境里继续",
      link: "今天接着昨天留下的环境或仓库继续操作",
      anchor: "做到哪一步，如「仓库·已创建分支并提交」",
      cover: "安装与配置、核心概念、日常操作、查看状态与历史、与他人协作或组合使用、常见错误与恢复",
    },
    {
      key: "concepts", name: "按核心概念推进",
      when: "理解工具背后的原理，如「理解 Git 的工作原理」「搞懂 Docker」",
      spine: "按概念的依赖顺序，每个概念都用命令验证一遍，看到它在实际中的表现",
      link: "今天的概念要用昨天的概念才能解释",
      anchor: "概念和验证它的操作，如「暂存区·对比 diff 的输出」",
      cover: "核心概念及其关系、每个概念对应的操作和输出、常见误解、用全部概念解释一个真实场景",
    },
    {
      key: "scenarios", name: "按真实场景推进",
      when: "解决工作中会遇到的问题，如「服务器运维常用操作」「Git 出错了怎么办」",
      spine: "一个阶段一类场景，从最常遇到的开始；每个场景都走完发现、处理、确认的全过程",
      link: "今天的场景比昨天复杂，或由昨天的处理引出",
      anchor: "场景和处理结果，如「合并冲突·已解决并提交」",
      cover: "每类场景的现象、排查步骤、处理方法、如何确认已恢复、怎样避免再次发生",
    },
  ],
};

const ORDERS: Record<string, BookOrder[] | undefined> = { ...BOOK_ORDERS, ...TRACK_ORDERS };

export function getBookOrder(kind: PlanKind, key: string | undefined): BookOrder | null {
  return ORDERS[kind]?.find((order) => order.key === key) ?? null;
}

/** 计划与子类对不上（子类已改选、推进方式不存在）时不使用 */
export function resolveBookPlan(kind: PlanKind | null, plan: BookPlan | null | undefined): BookPlan | null {
  return kind && plan && getBookOrder(kind, plan.order) ? plan : null;
}

const describeOrder = (o: BookOrder) =>
  `- 主线：${o.spine}\n- 前后章的关系：${o.link}\n- 每章的位置写法：${o.anchor}`;

/** 供全书规划 prompt 选择推进方式 */
export function formatOrderOptions(kind: PlanKind): string {
  return (ORDERS[kind] ?? [])
    .map((o) => `▸ ${o.key}（${o.name}）：适合${o.when}\n${describeOrder(o)}\n- 通常要讲到：${o.cover}`)
    .join("\n");
}

/** 供章节大纲 prompt 使用；没有全书规划时列出可选的推进方式，由模型选一种 */
export function formatBookSpine(kind: PlanKind, plan: BookPlan | null): string {
  const order = plan && getBookOrder(kind, plan.order);
  if (!order) return `先按目标选定一种推进方式，全书只用这一种：\n${formatOrderOptions(kind)}`;
  return [
    `推进方式：${order.name}`,
    describeOrder(order),
    `全书要回答的问题：${plan.question}`,
    plan.threads.length > 0 ? `贯穿全书的线索（隔几章就要推进一次）：${plan.threads.join("；")}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

/** 从「1079 年」「前 221 年」「1069—1070 年」里取起始年份；没有公元年份时返回 null（「万历 15 年」不算） */
export function parseAnchorYear(anchor: string | undefined): number | null {
  const match = anchor?.match(/(公元前|公元|前)?\s*(\d{1,4})(?:\s*[-—–~至到]+\s*(?:公元前|公元|前)?\s*\d{1,4})?\s*年(?!代)/);
  if (!match || (!match[1] && match[2].length < 3)) return null;
  return Number(match[2]) * (match[1]?.endsWith("前") ? -1 : 1);
}

/** 首尾时间略有重叠的相邻章不算倒退 */
const YEAR_TOLERANCE = 2;

/**
 * 找出时间倒退的章。第 1 章可以先写代表性的一刻，不参与检查。
 * 保留最长的顺序正确的一组，其余才算错位，避免一章写错连累后面所有章。
 */
export function findOutOfOrderDays(items: Array<{ dayNumber: number; anchor?: string }>): number[] {
  const dated = items
    .filter((item) => item.dayNumber > 1)
    .map((item) => ({ day: item.dayNumber, year: parseAnchorYear(item.anchor) }))
    .filter((item): item is { day: number; year: number } => item.year !== null)
    .sort((a, b) => a.day - b.day);

  const best = dated.map(() => ({ length: 1, prev: -1 }));
  let last = -1;
  dated.forEach(({ year }, i) => {
    for (let j = 0; j < i; j++) {
      if (dated[j].year <= year + YEAR_TOLERANCE && best[j].length + 1 > best[i].length) {
        best[i] = { length: best[j].length + 1, prev: j };
      }
    }
    if (last < 0 || best[i].length > best[last].length) last = i;
  });

  const inOrder = new Set<number>();
  for (let i = last; i >= 0; i = best[i].prev) inOrder.add(dated[i].day);
  return dated.map((item) => item.day).filter((day) => !inOrder.has(day));
}
