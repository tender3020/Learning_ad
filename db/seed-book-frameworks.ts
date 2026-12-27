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
  // ---- 操作逻辑型：编程语言 ----
  {
    genre: "language", title: "Python 官方教程", author: "Python Software Foundation", kind: "textbook", pattern: "doctrinal",
    structure: "先让读者运行并改一个短例子，再按依赖顺序讲控制流、数据结构、模块、输入输出、错误和库；每一节结束时都有一个能再次运行的程序",
    craft: "例子短到能一眼看完；先给代码和运行结果，再解释新出现的写法；相近的写法放在一起，比较输出和适用场合",
    sourceUrl: "https://docs.python.org/zh-cn/3/tutorial/",
  },
  {
    genre: "language", title: "Python Crash Course", author: "Eric Matthes", kind: "trade", pattern: "problem_driven",
    structure: "前半按语法依赖打基础，每章末尾用刚学的写法完成练习；后半用完整项目把前面的写法重新用一遍，项目进行中不再回头补基础",
    craft: "每个概念都落到一个能运行的小程序；项目分步推进，每一步给出这一步新增的代码和运行结果，并说明怎样确认做对了",
    sourceUrl: "https://nostarch.com/python-crash-course-3rd-edition",
  },
  {
    genre: "language", title: "Automate the Boring Stuff with Python", author: "Al Sweigart", kind: "trade", pattern: "problem_driven",
    structure: "基础写法只讲到够完成任务，然后每一章解决一类日常重复工作；章末的程序能独立运行，并再次用到前面几章的写法",
    craft: "从一件手工做很烦的事开始，先做出能用的程序，再说明它处理不了的情况，以及下一步可以怎样改",
    sourceUrl: "https://automatetheboringstuff.com/",
  },
  // ---- 操作逻辑型：项目实战 ----
  {
    genre: "project", title: "Flask Mega-Tutorial", author: "Miguel Grinberg", kind: "trade", pattern: "problem_driven",
    structure: "一个应用从头做到尾，每章只加一个用户能看见的功能；每章结束时应用仍能启动，并且能演示到今天为止的功能",
    craft: "先写明今天开始前应用能做什么；代码写明放在哪个文件、替换哪一段；章末重新运行，确认旧功能还在",
    sourceUrl: "https://blog.miguelgrinberg.com/post/the-flask-mega-tutorial-part-i-hello-world",
  },
  {
    genre: "project", title: "The Odin Project: Foundations", author: "The Odin Project", kind: "textbook", pattern: "problem_driven",
    structure: "每个知识点后面紧跟练习，课程中间和结尾各有一个较大的项目，把学过的内容综合起来",
    craft: "要求学员先自己查资料、自己尝试，再对照参考做法；强调读懂报错和调试",
    sourceUrl: "https://www.theodinproject.com/paths/foundations/courses/foundations",
  },
  {
    genre: "project", title: "Full Stack Open", author: "University of Helsinki", kind: "textbook", pattern: "problem_driven",
    structure: "每一部分围绕一个主题，配一组必须提交的练习；各部分合起来完成同一个应用，从界面做到服务器和数据库",
    craft: "先给出要完成的任务，再讲需要的概念；强调每一步都运行验证，出错时怎样定位",
    sourceUrl: "https://fullstackopen.com/en/",
  },
  // ---- 操作逻辑型：数据处理 ----
  {
    genre: "data", title: "SQLBolt", author: "SQLBolt", kind: "textbook", pattern: "problem_driven",
    structure: "始终使用同一个示例数据库；每一课只增加一种查询能力，练习就在这批数据上完成，由单表查询走到多表和修改数据",
    craft: "先给出要回答的问题和查询前的表，再写查询；查询之后展示结果表，并说明结果里每一行对应问题的哪一部分",
    sourceUrl: "https://sqlbolt.com/",
  },
  {
    genre: "data", title: "Python for Data Analysis", author: "Wes McKinney", kind: "trade", pattern: "doctrinal",
    structure: "先介绍工具和数据结构，再按读取、清洗、整理、合并、分组、时间序列、可视化的流程推进，最后用真实数据集做完整案例",
    craft: "每个操作用小数据演示，给出输入和输出；真实案例展示从原始数据到结论的完整过程",
    sourceUrl: "https://wesmckinney.com/book/",
  },
  {
    genre: "data", title: "R for Data Science", author: "Hadley Wickham", kind: "textbook", pattern: "problem_driven",
    structure: "按数据科学的工作流程组织：导入、整理、转换、可视化、建模、沟通；每章围绕一类问题，配练习",
    craft: "从一个问题出发，展示怎样一步步处理数据得到答案；强调探索和验证，不只给出最终结果",
    sourceUrl: "https://r4ds.hadley.nz/",
  },
  // ---- 操作逻辑型：软件操作 ----
  {
    genre: "software", title: "Microsoft Excel 帮助与学习", author: "Microsoft", kind: "textbook", pattern: "doctrinal",
    structure: "按要完成的任务组织，如整理数据、用公式计算、做图表、做汇总；每个任务结束时留下一份能再次打开的文件",
    craft: "步骤写明点哪里、输入什么、做完后屏幕上应看到什么；容易点错的地方同时给出撤回办法",
    sourceUrl: "https://support.microsoft.com/zh-cn/excel",
  },
  {
    genre: "software", title: "GCFGlobal Excel 教程", author: "GCFGlobal", kind: "textbook", pattern: "problem_driven",
    structure: "从认识界面开始，每一课讲一个功能，配一个可以下载的练习文件，让读者跟着做",
    craft: "截图式的分步说明，每一步只做一个动作；课后用同一个文件练习刚学的功能",
    sourceUrl: "https://edu.gcfglobal.org/en/excel/",
  },
  {
    genre: "software", title: "Photoshop 官方教程", author: "Adobe", kind: "textbook", pattern: "problem_driven",
    structure: "按真实的修图和设计任务组织，每个教程完成一件作品，从打开素材做到导出",
    craft: "先展示完成后的效果，再分步操作；每一步说明参数的作用和调整的尺度",
    sourceUrl: "https://helpx.adobe.com/cn/photoshop/tutorials.html",
  },
  // ---- 操作逻辑型：命令行与工具 ----
  {
    genre: "command", title: "Pro Git", author: "Scott Chacon, Ben Straub", kind: "textbook", pattern: "doctrinal",
    structure: "先在同一个仓库里完成查看、提交和分支，再处理协作和冲突，最后才解释内部怎样保存这些状态；每一步都留下可以再次查看的仓库状态",
    craft: "会改动仓库的命令之前先查看现状；命令之后展示输出，并说明用哪条命令确认已经成功",
    sourceUrl: "https://git-scm.com/book/zh/v2",
  },
  {
    genre: "command", title: "The Missing Semester of Your CS Education", author: "MIT", kind: "textbook", pattern: "problem_driven",
    structure: "每一讲一个工具主题，从命令行、编辑器到版本控制和调试；每讲配课后练习，要求在自己的电脑上完成",
    craft: "用真实的工作场景引出工具，现场演示命令和结果；强调动手练习而不是记住命令",
    sourceUrl: "https://missing.csail.mit.edu/",
  },
  {
    genre: "command", title: "The Linux Command Line", author: "William Shotts", kind: "trade", pattern: "doctrinal",
    structure: "从 shell 基础讲起，再到文件操作、重定向、权限，最后写 shell 脚本；每章介绍一组相关命令",
    craft: "每条命令给出用法和示例输出，说明常用选项；鼓励读者在终端里亲手试",
    sourceUrl: "https://linuxcommand.org/tlcl.php",
  },
  // ---- 抽象逻辑型：数学 ----
  {
    genre: "math", title: "MIT 18.01 Single Variable Calculus", author: "MIT OpenCourseWare", kind: "textbook", pattern: "doctrinal",
    structure: "按依赖推进：先用极限说清接近，再定义连续和导数，再讲导数的应用，最后进入积分和基本定理；后一讲用到的定义前一讲已经用例子核对过",
    craft: "先用图像或数值看见现象，再给出定义；证明写出关键步骤和依据；练习能手算，算完用定义或特例检查",
    sourceUrl: "https://ocw.mit.edu/courses/18-01sc-single-variable-calculus-fall-2010/",
  },
  {
    genre: "math", title: "Essence of Linear Algebra", author: "3Blue1Brown", kind: "trade", pattern: "problem_driven",
    structure: "每一讲围绕一个核心对象，如向量、线性变换、行列式；后一讲用前一讲建立的图像解释新对象",
    craft: "先让读者在图上看见变换在做什么，再用公式把同一件事写下来；强调几何意义和代数写法如何对应",
    sourceUrl: "https://www.3blue1brown.com/topics/linear-algebra",
  },
  {
    genre: "math", title: "How to Prove It", author: "Daniel J. Velleman", kind: "textbook", pattern: "doctrinal",
    structure: "先讲逻辑和证明的基本写法，再按集合、关系、函数推进；每章的新对象都用前面的证明方法来处理",
    craft: "给出命题后先分析要证什么、已知什么，再选择证明方法；写完后检查每一步是否有依据",
    sourceUrl: "https://www.cambridge.org/highereducation/books/how-to-prove-it/6D2965D625C6836CD4A785A2C843B3DA",
  },
  // ---- 抽象逻辑型：理论物理 ----
  {
    genre: "physics", title: "Feynman Lectures on Physics, Volume 1", author: "Richard Feynman", kind: "textbook", pattern: "problem_driven",
    structure: "每一讲抓住一个可以想象的现象，先建立物理图像，再给出能计算的关系；后一讲使用前一讲已经算过的量",
    craft: "从现象引出要测量的量，再写定律；算出结果后说明它在什么条件下不再适用",
    sourceUrl: "https://www.feynmanlectures.caltech.edu/",
  },
  {
    genre: "physics", title: "University Physics Volume 1", author: "OpenStax", kind: "textbook", pattern: "doctrinal",
    structure: "按力学主题推进：运动、牛顿定律、功与能、动量、转动；每章先定义物理量，再给出定律和例题",
    craft: "例题按已知、求解、步骤、检查来写，并标明单位；章末用概念题检查是否真的理解",
    sourceUrl: "https://openstax.org/details/books/university-physics-volume-1",
  },
  {
    genre: "physics", title: "MIT 8.01 Classical Mechanics", author: "MIT OpenCourseWare", kind: "textbook", pattern: "problem_driven",
    structure: "从运动学走到牛顿定律、能量和动量；每一讲配合演示，把定律用到一个具体系统上",
    craft: "先展示现象，再建立模型并写出方程；强调近似条件，以及算出的结果怎样和观察对照",
    sourceUrl: "https://ocw.mit.edu/courses/8-01sc-classical-mechanics-fall-2016/",
  },
  // ---- 抽象逻辑型：概率统计 ----
  {
    genre: "statistics", title: "OpenIntro Statistics", author: "OpenIntro", kind: "textbook", pattern: "doctrinal",
    structure: "先讲数据和概率，再讲分布、抽样和推断；每个推断方法都配一个具体问题，计算之前先写前提",
    craft: "用小数据把计算做完，再分开写结果说明了什么、没有说明什么；前提不成立时停止解释",
    sourceUrl: "https://www.openintro.org/book/os/",
  },
  {
    genre: "statistics", title: "Seeing Theory", author: "Daniel Kunin", kind: "trade", pattern: "problem_driven",
    structure: "按概率、随机变量、推断的顺序，每一节用可交互的图形让读者看见分布和抽样的变化",
    craft: "先让读者观察图形怎样随参数变化，再给出对应的公式和含义",
    sourceUrl: "https://seeing-theory.brown.edu/",
  },
  {
    genre: "statistics", title: "Think Stats", author: "Allen B. Downey", kind: "trade", pattern: "problem_driven",
    structure: "从探索真实数据开始，再讲分布、关系和假设检验；统计概念跟着要回答的问题出现",
    craft: "先提出一个可以用数据回答的问题，再选择方法并解释结果的限度",
    sourceUrl: "https://greenteapress.com/wp/think-stats-2e/",
  },
  // ---- 抽象逻辑型：逻辑与算法理论 ----
  {
    genre: "logic", title: "Mathematics for Computer Science", author: "MIT OpenCourseWare", kind: "textbook", pattern: "doctrinal",
    structure: "先练把证明写完整，再进入数论、图和计数；后面的对象都用前面已经写过的证明方法处理",
    craft: "给出命题后先选证明方法并说明理由，再逐步写出；常见的错误推理单独指出错在哪一步",
    sourceUrl: "https://ocw.mit.edu/courses/6-042j-mathematics-for-computer-science-fall-2010/",
  },
  {
    genre: "logic", title: "Open Logic Project", author: "Open Logic Project", kind: "textbook", pattern: "doctrinal",
    structure: "按命题逻辑、一阶逻辑、证明系统推进；每一章引入一组规则，再用这些规则处理后面的内容",
    craft: "规则给出后立刻用短推导练习；区分语法上的推出和语义上的真假",
    sourceUrl: "https://openlogicproject.org/",
  },
  {
    genre: "logic", title: "forall x: Calgary", author: "P.D. Magnus, Tim Button", kind: "textbook", pattern: "doctrinal",
    structure: "从自然语言论证走到形式语言，再讲命题逻辑和谓词逻辑的证明；每章配判断对错的练习",
    craft: "先用日常论证说明一个逻辑概念，再给出形式写法，并指出翻译时容易出错的地方",
    sourceUrl: "https://forallx.openlogicproject.org/",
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
