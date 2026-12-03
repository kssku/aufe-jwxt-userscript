// ==UserScript==
// @name         安徽财经大学教务系统美化+自动评估
// @namespace    https://github.com/kssku
// @description  一键多开评估+自动填表提交+快捷面板+6套配色/透明度/模糊度调节+背景位置自定义+横屏动漫背景+打赏按钮+默认头像+恢复默认
// @version      5.0.1
// @match        *://*.aufe.edu.cn/*
// @run-at       document-idle
// @grant        GM.xmlHttpRequest
// @grant        GM_xmlhttpRequest
// @connect      uapis.cn
// @connect      api.sanqii.cn
// @connect      img.kssku.top
// @connect      *
// ==/UserScript==

(function () {
  'use strict';

  /* ================= 0. 幂等保护 ================= */
  if (window.__AB_BEAUTY_LOADED__) return;
  window.__AB_BEAUTY_LOADED__ = true;

  /* ================= 1. 配置 ================= */
  const K = {
    bg: 'urp_real_bg_url',
    theme: 'urp_theme_v13',
    alpha: 'urp_alpha_v13',
    title: 'urp_custom_title',
    avatar: 'urp_custom_avatar',
    blur: 'urp_blur_v1',
    bgPos: 'urp_bg_position_v2',
    ui: 'urp_ui_v1'
  };
  const API = 'https://uapis.cn/api/v1/random/image?category=acg&type=pc';
  const FALLBACK_API = 'https://api.sanqii.cn/api/img/dmtx/pc';
  const REWARD_IMG = 'https://img.kssku.top/file/AgACAgUAAyEGAATnCThyAAMFajtH6c6Mrbh-WQUxQUX_mWZebcgAAkcPaxtg4dlV8TRaNr4M-GoBAAMCAAN3AAM8BA.png';
  const DEFAULT_AVATAR = 'https://img.kssku.top/file/AgACAgUAAyEGAATnCThyAAMIajtLVk7V_PE2mvDZBxYp9jqC2iwAAlIPaxtg4dlV_dw7HSETwykBAAMCAAN3AAM8BA.jpg';
  const DEFAULT_TITLE = 'URP高校教务管理系统';
  const EVAL_PAGE_URL = '/student/teachingEvaluation/teachingEvaluation/evaluationPage';
  const OPEN_GAP_MS = 900;      // 多开窗口间隔
  const LIST_POLL_MAX = 60;     // 评教列表轮询上限（×500ms）

  /* ================= 2. 工具 ================= */
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } },
    getNum(k, d) { const n = parseFloat(this.get(k, '')); return Number.isFinite(n) ? n : d; },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
    del(k) { try { localStorage.removeItem(k); } catch (e) {} }
  };
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const pickRandom = arr => arr[Math.floor(Math.random() * arr.length)];
  const escHtml = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // 抽样器：洗牌后轮转，避免同一门课循环到同一句
  function makeSampler(pool) {
    let bag = [];
    return () => {
      if (!bag.length) {
        bag = pool.slice();
        for (let i = bag.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [bag[i], bag[j]] = [bag[j], bag[i]];
        }
      }
      return bag.pop();
    };
  }

  // GM 请求兼容层（GM4 / GM3 / 无）
  const gmRequest = (typeof GM !== 'undefined' && typeof GM.xmlHttpRequest === 'function')
    ? GM.xmlHttpRequest.bind(GM)
    : (typeof GM_xmlhttpRequest === 'function' ? GM_xmlhttpRequest : null);

  /* ================= 3. 评语库 ================= */
  const Q1_POOL = [
    "老师讲课深入浅出，把复杂的理论用生动的案例解释清楚，让我对学科产生了浓厚的兴趣",
    "老师引导我们从不同角度思考问题，培养了我的批判性思维和解决问题的能力",
    "老师结合前沿知识和实际应用，让我意识到这门课程的重要性和实用性",
    "老师分享的学术研究和行业经验，极大地拓宽了我的视野",
    "老师注重启发式教学，让我不再被动接受知识，而是主动探索",
    "课堂上老师抛出的问题总能引发我深入思考，课后仍回味无穷",
    "老师用生活中的例子类比专业知识，使抽象概念变得容易理解",
    "老师鼓励我们发表独立见解，培养了我的创新意识",
    "老师对学科的热情感染了我，让我重新燃起了学习动力",
    "老师把知识点串成体系，帮助我建立了完整的知识框架",
    "老师总是能一针见血地指出问题的本质，让我豁然开朗",
    "课堂上的案例分析让我学会了如何将理论应用于实际",
    "老师严谨的治学态度让我明白了做学问需要脚踏实地",
    "老师推荐的课外阅读资料极大地丰富了我的知识储备",
    "老师注重培养我们的自学能力，授人以鱼不如授人以渔",
    "课堂讨论环节让我学会了从多角度审视问题",
    "老师对细节的关注让我养成了精益求精的习惯",
    "老师将思政元素自然融入课堂，潜移默化中提升了我的思想觉悟",
    "老师分享的失败与成功经验让我对未来职业规划有了更清晰的认识",
    "老师引导我们关注社会热点，将专业知识与社会责任相结合"
  ];
  const Q2_POOL = [
    "希望老师能在课堂上增加更多的互动环节，让同学们有更多表达自己观点的机会",
    "建议适当放慢难点部分的讲解速度，或者提供更多课后辅导资源",
    "建议增加一些小组讨论或项目合作，促进同学之间的交流与协作",
    "希望课件能提前分享，方便我们预习和复习",
    "建议课程能引入更多实际案例，帮助我们理解理论在实践中的应用",
    "建议布置一些更具挑战性的思考题，激发我们的探究欲望",
    "希望老师能在课后提供更多的答疑时间，解决我们的疑问",
    "建议课程考核方式更加多元化，不仅仅依赖期末考试",
    "希望老师能推荐一些优秀的参考书或在线学习资源",
    "建议课堂上能展示一些实验或演示，让学习更直观",
    "希望老师能关注到每一位同学的学习进度，给予个性化指导",
    "建议减少一些重复性作业，增加一些开放性任务",
    "希望老师能结合考研/就业需求，讲解一些应试或实用技巧",
    "建议定期组织学习反馈，了解学生对课程的掌握程度",
    "希望老师能将课程内容与学科竞赛、科研项目联系起来",
    "建议开设课程论坛或微信群，方便课后讨论交流",
    "希望老师能介绍一些行业内的最新动态和发展趋势",
    "建议适当增加课堂幽默元素，让学习氛围更轻松",
    "希望老师能对作业中的共性问题进行集中讲解",
    "建议提供一些优秀学长学姐的学习笔记或经验分享"
  ];
  const Q3_POOL = [
    "老师认真负责，备课充分，讲课生动，我从这门课中学到了很多",
    "老师关心学生，耐心解答疑问，课堂氛围很好，我很喜欢这门课",
    "老师讲课重点突出，逻辑清晰，让我能够跟上节奏，收获很大",
    "老师治学严谨，以身作则，让我不仅学到了知识，也学到了做人做事的道理",
    "老师善于调动课堂气氛，总是能用幽默的语言让我们保持注意力",
    "老师严格要求学生，但又不失亲和力，是一位难得的好老师",
    "老师学识渊博，经验丰富，每次听课都感觉受益匪浅",
    "老师注重与学生的沟通，能够及时调整教学进度和方法",
    "老师对教育事业充满热情，这份激情深深地打动了我",
    "老师不仅传授知识，更教会我们如何学习和思考",
    "老师对每一个学生都一视同仁，公平公正，值得尊敬",
    "老师的课堂总是充满正能量，让我对学习充满信心",
    "老师非常敬业，每次上课都精神饱满，准备充分",
    "老师能记住大部分学生的名字，让人感觉被重视",
    "老师的板书工整清晰，课件制作精美，辅助教学效果很好",
    "老师布置的作业量适中，批改认真，反馈及时",
    "老师鼓励我们勇于尝试，不怕犯错，培养了我们的抗挫折能力",
    "老师总是能发现每个学生的闪光点，给予及时的表扬和鼓励",
    "老师的课堂管理有序，时间把控精准，效率很高",
    "老师为人谦和，与同事和学生关系融洽，是我们的良师益友"
  ];
  const GENERAL_POOL = [
    "老师重视教学，严慈相济，关爱学生，讲授详略得当，重点突出，难点讲透",
    "老师备课充分，内容讲解熟练，讲课充满激情，让我始终保持上课的兴趣",
    "老师使用多种教学方法，师生互动多，讲课风趣幽默，有助于我理解和记忆",
    "教师上课认真负责，专业基础扎实，注重学生的实际动手能力与专业素养培养，语言幽默，互动适当",
    "老师总是能够认真倾听学生的问题、意见与建议，并给予耐心细致的回答",
    "课堂氛围轻松活跃，积极调动了学生的兴趣，学习内容安排恰当，注重能力培养",
    "切入点新颖，能充分吸引学生的注意力，符合学生的学习兴趣，课堂活泼不古板",
    "老师爱党爱国，积极向上，备课充分，内容讲解熟练，课程设置合理，深浅知宜",
    "老师系统讲解本课程的知识结构，使学生能够了解本课程的重点难点"
  ];

  /* ================= 4. 快捷链接 ================= */
  const ALL_LINKS = [
    { text: '常用附件下载', href: '/student/fileUpLoad/index', icon: '📄', pinyin: 'changyongfujianxiazai cyfjxz' },
    { text: '学生学籍信息', href: '/student/rollManagement/rollInfo/index', icon: '👤', pinyin: 'xueshengxuejixinxi xsxjxx' },
    { text: '个人信息修改', href: '/student/rollManagement/personalInfoUpdate/index', icon: '✏️', pinyin: 'gerenxinxixiugai grxxxg' },
    { text: '学籍异动', href: '/student/rollManagement/rollChanges/index', icon: '🔄', pinyin: 'xuejiyidong xjyd' },
    { text: '奖惩信息', href: '/student/rollManagement/rewardsAndPenalties/index', icon: '🏆', pinyin: 'jiangchengxinxi jcxx' },
    { text: '电子注册', href: '/student/rollManagement/electronicRegistration/index', icon: '✅', pinyin: 'dianzizhuce dzcc' },
    { text: '辅修方案注册', href: '/student/rollManagement/minorProgramRegistration/index', icon: '➕', pinyin: 'fuxiufanganzhuce fxfazc' },
    { text: '监护人信息采集', href: '/student/rollManagement/informationCollection/index', icon: '👪', pinyin: 'jianhurenxinxicaiji jhrxxcj' },
    { text: '微专业方案注册', href: '/student/personalManagement/microprofessional/microprofessional/registration/index', icon: '🔬', pinyin: 'weizhuanyefanganzhuce wzyfazc' },
    { text: '转专业申请', href: '/student/personalManagement/studentChange/specialtiesApply', icon: '🚶', pinyin: 'zhuanzhuanyeshenqing zzyesq' },
    { text: '学籍异动申请', href: '/student/personalManagement/studentChange/index', icon: '📝', pinyin: 'xuejiyidongshenqing xjydsq' },
    { text: '课程替代申请', href: '/student/personalManagement/personalApplication/curriculumReplacement/index', icon: '🔁', pinyin: 'kechengtidaishenqing kctdsq' },
    { text: '毕业及学位申请', href: '/student/personalmanagement/applygraduationordegree/index', icon: '🎓', pinyin: 'biyejixueweishenqing byjxwsq' },
    { text: '选定教材', href: '/student/courseSelect/books/dealBooks/index', icon: '📚', pinyin: 'xuandingjiaocai xdjc' },
    { text: '本学期课表', href: '/student/courseSelect/thisSemesterCurriculum/index', icon: '📅', pinyin: 'benxueqikebiao bxqkb' },
    { text: '历年学期课表', href: '/student/courseSelect/calendarSemesterCurriculum/index', icon: '🕒', pinyin: 'linianxueqikebiao lnxqkb' },
    { text: '选课公告', href: '/student/courseSelect/courseSelectNotice/index', icon: '📢', pinyin: 'xuankegonggao xkgg' },
    { text: '选课', href: '/student/courseSelect/courseSelect/index', icon: '🖱️', pinyin: 'xuanke xk' },
    { text: '选课结果', href: '/student/courseSelect/courseSelectResult/index', icon: '📋', pinyin: 'xuankejieguo xkjg' },
    { text: '退课', href: '/student/courseSelect/quitCourse/index', icon: '🗑️', pinyin: 'tuike tk' },
    { text: '选课失败信息', href: '/student/courseSelect/courseSelectFailed/index', icon: '⚠️', pinyin: 'xuankeshibaixinxi xksbxx' },
    { text: '教学评估', href: '/student/teachingEvaluation/evaluation/index', icon: '⭐', pinyin: 'jiaoxuepinggu jxpg' },
    { text: '考试报名', href: '/student/examinationManagement/examSignUp/index', icon: '📝', pinyin: 'kaoshibaoming ksbm' },
    { text: '考试成绩', href: '/student/examinationManagement/examGrade/index', icon: '📊', pinyin: 'kaoshichengji kscj' },
    { text: '四六级报名', href: '/student/examinationManagement/cetSignUp/index', icon: '🌐', pinyin: 'siliujibaoming sljbm' },
    { text: '四六级成绩', href: '/student/examinationManagement/cetGrade/index', icon: '📜', pinyin: 'siliujichengji sljcj' },
    { text: '校统排考试', href: '/student/examinationManagement/examPlan/index', icon: '🗓️', pinyin: 'xiaotongpaikaoshi xtpks' },
    { text: '非学校统排考试', href: '/student/examinationManagement/othersExamPlan/index', icon: '📆', pinyin: 'feixuexiaotongpaikaoshi fxxtpks' },
    { text: '教室课表', href: '/student/teachingResources/classroomCurriculum/index', icon: '🏫', pinyin: 'jiaoshikebiao jskb' },
    { text: '教师课表', href: '/student/teachingResources/teacherCurriculum/index', icon: '👨‍🏫', pinyin: 'jiaoshikebiao jskb' },
    { text: '班级课表', href: '/student/teachingResources/classCurriculum/index', icon: '👥', pinyin: 'banjikebiao bjkb' },
    { text: '课程课表', href: '/student/teachingResources/courseCurriculum/index', icon: '📊', pinyin: 'kechenkebiao kckb' },
    { text: '空闲教室查询', href: '/student/teachingResources/freeClassroom/index', icon: '🔍', pinyin: 'kongxianjiaoshichaxun kxjscx' },
    { text: '历年成绩', href: '/student/integratedQuery/scoreQuery/allTermScores/index', icon: '📁', pinyin: 'linianchengji lncj' },
    { text: '全部及格成绩', href: '/student/integratedQuery/scoreQuery/allPassingScores/index', icon: '✔️', pinyin: 'quanbujigechengji qbjgcj' },
    { text: '课程属性成绩', href: '/student/integratedQuery/scoreQuery/coursePropertyScores/index', icon: '📈', pinyin: 'kechengshuxingchengji kcsxcj' },
    { text: '方案成绩', href: '/student/integratedQuery/scoreQuery/schemeScores/index', icon: '📦', pinyin: 'fanganchengji facj' },
    { text: '不及格成绩', href: '/student/integratedQuery/scoreQuery/unpassedScores/index', icon: '❗', pinyin: 'bujigechengji bjgcj' },
    { text: '本学期成绩', href: '/student/integratedQuery/scoreQuery/thisTermScores/index', icon: '🏅', pinyin: 'benxueqichengji bxqcj' },
    { text: '方案完成情况', href: '/student/integratedQuery/planCompletion/index', icon: '📉', pinyin: 'fanganwanchengqingkuang fawcqk' },
    { text: '指导性教学计划', href: '/student/integratedQuery/instructionPlanQuery/detail/index', icon: '🗺️', pinyin: 'zhidaoxingjiaoxuejihua zdxjxjh' },
    { text: '本学期课程安排', href: '/student/integratedQuery/course/courseSchdule/index', icon: '🕘', pinyin: 'benxueqikechenganpai bxqkcap' },
    { text: '课程基本信息', href: '/student/integratedQuery/course/courseBasicInformation/basicInf', icon: 'ℹ️', pinyin: 'kechengjibenxinxi kcjbxx' },
    { text: '教材选定查询', href: '/student/integratedQuery/teachingMaterial/SelectionSearch/index', icon: '📑', pinyin: 'jiaocaixuandingchaxun jcxdcx' },
    { text: '教材领取查询', href: '/student/integratedQuery/teachingMaterial/ReceiveSearch/index', icon: '🎁', pinyin: 'jiaocailingquchaxun jclqcx' },
    { text: '生成可信证明', href: '/student/integratedQuery/scoreQuery/credibleReportCard/index', icon: '🛡️', pinyin: 'shengchengkexinzhengming sckxzm' },
    { text: '历史生成查看', href: '/student/integratedQuery/scoreQuery/scoreCard/historyIndex', icon: '🔙', pinyin: 'lishishengchengchakan lsscck' },
    { text: '缓考考试报名', href: '/student/delayedExam/control/applyFor/index', icon: '⏳', pinyin: 'huankaokaoshibaoming hkksbm' }
  ];

  /* ================= 5. 主题 ================= */
  const themes = [
    { name: '清新蓝', navbar: 'rgba(67,142,185,0.90)', sidebar: 'rgba(242,242,242,0.88)', mainContent: 'rgba(255,255,255,0.80)', widget: 'rgba(255,255,255,0.83)', widgetHeader: 'rgba(240,240,240,0.78)', table: 'rgba(255,255,255,0.76)', tableOdd: 'rgba(255,255,255,0.63)', tableEven: 'rgba(255,255,255,0.48)', infobox: 'rgba(255,255,255,0.78)', activeItem: 'rgba(255,255,255,0.73)', submenu: 'rgba(255,255,255,0.68)', alert: 'rgba(255,255,255,0.83)', dropdown: 'rgba(255,255,255,0.88)', modal: 'rgba(255,255,255,0.90)', listItem: 'rgba(255,255,255,0.73)', profileRow: 'rgba(255,255,255,0.68)', menuDefaultBg: 'transparent' },
    { name: '暗夜紫', navbar: 'rgba(44,62,80,0.90)', sidebar: 'rgba(30,30,40,0.88)', mainContent: 'rgba(40,40,50,0.83)', widget: 'rgba(50,50,60,0.83)', widgetHeader: 'rgba(45,45,55,0.78)', table: 'rgba(50,50,60,0.76)', tableOdd: 'rgba(60,60,70,0.63)', tableEven: 'rgba(45,45,55,0.48)', infobox: 'rgba(60,60,70,0.78)', activeItem: 'rgba(80,80,100,0.73)', submenu: 'rgba(70,70,85,0.68)', alert: 'rgba(60,60,70,0.83)', dropdown: 'rgba(70,70,85,0.88)', modal: 'rgba(70,70,85,0.90)', listItem: 'rgba(60,60,70,0.73)', profileRow: 'rgba(60,60,70,0.68)', menuDefaultBg: 'transparent', textColor: '#eee', textShadow: '0 1px 2px rgba(0,0,0,0.5)' },
    { name: '护眼绿', navbar: 'rgba(39,174,96,0.90)', sidebar: 'rgba(235,245,238,0.88)', mainContent: 'rgba(245,250,245,0.83)', widget: 'rgba(250,255,250,0.83)', widgetHeader: 'rgba(235,245,238,0.78)', table: 'rgba(245,255,245,0.76)', tableOdd: 'rgba(230,245,230,0.63)', tableEven: 'rgba(245,255,245,0.48)', infobox: 'rgba(240,250,240,0.78)', activeItem: 'rgba(200,230,200,0.73)', submenu: 'rgba(220,240,220,0.68)', alert: 'rgba(250,255,250,0.83)', dropdown: 'rgba(250,255,250,0.88)', modal: 'rgba(250,255,250,0.90)', listItem: 'rgba(240,250,240,0.73)', profileRow: 'rgba(240,250,240,0.68)', menuDefaultBg: 'transparent' },
    { name: '暖橘', navbar: 'rgba(230,126,34,0.90)', sidebar: 'rgba(255,245,235,0.88)', mainContent: 'rgba(255,248,240,0.83)', widget: 'rgba(255,250,245,0.83)', widgetHeader: 'rgba(255,245,235,0.78)', table: 'rgba(255,248,240,0.76)', tableOdd: 'rgba(255,240,225,0.63)', tableEven: 'rgba(255,248,240,0.48)', infobox: 'rgba(255,245,235,0.78)', activeItem: 'rgba(255,220,180,0.73)', submenu: 'rgba(255,230,200,0.68)', alert: 'rgba(255,250,245,0.83)', dropdown: 'rgba(255,250,245,0.88)', modal: 'rgba(255,250,245,0.90)', listItem: 'rgba(255,245,235,0.73)', profileRow: 'rgba(255,245,235,0.68)', menuDefaultBg: 'transparent' },
    { name: '极简白', navbar: 'rgba(85,85,85,0.90)', sidebar: 'rgba(250,250,250,0.88)', mainContent: 'rgba(255,255,255,0.88)', widget: 'rgba(255,255,255,0.88)', widgetHeader: 'rgba(245,245,245,0.78)', table: 'rgba(255,255,255,0.83)', tableOdd: 'rgba(255,255,255,0.68)', tableEven: 'rgba(255,255,255,0.53)', infobox: 'rgba(255,255,255,0.86)', activeItem: 'rgba(240,240,240,0.78)', submenu: 'rgba(245,245,245,0.73)', alert: 'rgba(255,255,255,0.88)', dropdown: 'rgba(255,255,255,0.93)', modal: 'rgba(255,255,255,0.93)', listItem: 'rgba(255,255,255,0.83)', profileRow: 'rgba(255,255,255,0.78)', menuDefaultBg: 'transparent' },
    { name: '粉樱', navbar: 'rgba(219,112,147,0.90)', sidebar: 'rgba(255,240,245,0.88)', mainContent: 'rgba(255,245,250,0.83)', widget: 'rgba(255,248,252,0.83)', widgetHeader: 'rgba(255,240,245,0.78)', table: 'rgba(255,245,250,0.76)', tableOdd: 'rgba(255,238,245,0.63)', tableEven: 'rgba(255,245,250,0.48)', infobox: 'rgba(255,240,245,0.78)', activeItem: 'rgba(255,200,220,0.73)', submenu: 'rgba(255,215,230,0.68)', alert: 'rgba(255,248,252,0.83)', dropdown: 'rgba(255,248,252,0.88)', modal: 'rgba(255,248,252,0.90)', listItem: 'rgba(255,240,245,0.73)', profileRow: 'rgba(255,240,245,0.68)', menuDefaultBg: 'transparent' }
  ];
  const THEME_KEYS = Object.keys(themes[0]).filter(k => !['name', 'textColor', 'textShadow'].includes(k));
  const kebab = k => k.replace(/([A-Z])/g, '-$1').toLowerCase();

  const BG_POSITIONS = [
    { name: '顶部对齐', size: 'cover', position: 'center top', repeat: 'no-repeat' },
    { name: '居中', size: 'cover', position: 'center center', repeat: 'no-repeat' },
    { name: '底部对齐', size: 'cover', position: 'center bottom', repeat: 'no-repeat' },
    { name: '拉伸填充', size: '100% 100%', position: 'center', repeat: 'no-repeat' },
    { name: '重复平铺', size: 'auto', position: 'left top', repeat: 'repeat' }
  ];
  const LEGACY_BG_POS = { 'top/cover': 0, 'center/cover': 1, 'bottom/cover': 2, '100% 100%': 3, 'auto': 4 };

  /* ================= 6. 运行时状态 ================= */
  const state = {
    themeIndex: Math.min(themes.length - 1, Math.max(0, parseInt(store.get(K.theme, '3'), 10) || 0)),
    alpha: Math.min(1.5, Math.max(0, store.getNum(K.alpha, 0.4))),
    blur: Math.min(20, Math.max(0, store.getNum(K.blur, 0))),
    bgPosIndex: resolveBgPosIndex(),
    filtered: ALL_LINKS.slice(),
    page: 1,
    perPage: 18,
    fontSize: 14,
    rewardModal: null
  };
  (function loadUi() {
    try {
      const ui = JSON.parse(store.get(K.ui, '{}'));
      if ([12, 18, 24, 999].includes(ui.perPage)) state.perPage = ui.perPage;
      if ([12, 14, 16, 18].includes(ui.fontSize)) state.fontSize = ui.fontSize;
    } catch (e) {}
  })();
  function resolveBgPosIndex() {
    const raw = store.get(K.bgPos, '');
    if (raw === '') return 0;
    const n = parseInt(raw, 10);
    if (Number.isFinite(n) && n >= 0 && n < BG_POSITIONS.length) return n;
    if (raw in LEGACY_BG_POS) return LEGACY_BG_POS[raw];
    return 0;
  }

  /* ================= 7. 样式注入（静态规则用 CSS 变量，只注入一次） ================= */
  const headEl = document.head || document.documentElement;
  const varStyle = document.createElement('style');
  varStyle.id = 'ab-vars';
  headEl.appendChild(varStyle);

  const ruleStyle = document.createElement('style');
  ruleStyle.id = 'ab-rules';
  ruleStyle.textContent = `
html,body{background-color:transparent!important}
#navbar{background-color:var(--ab-navbar)!important}
#sidebar{background-color:var(--ab-sidebar)!important}
.main-content{background-color:var(--ab-main-content)!important}
.breadcrumbs{background-color:var(--ab-main-content)!important}
.page-content{background-color:var(--ab-main-content)!important;border-radius:8px;margin:8px}
.widget-box{background-color:var(--ab-widget)!important;border-radius:6px;box-shadow:0 1px 4px rgba(0,0,0,.05)}
.widget-header,.widget-header h5,.widget-header .widget-toolbar,.widget-header .widget-toolbar a,.widget-header .widget-menu{background-color:var(--ab-widget-header)!important;background:var(--ab-widget-header)!important}
.widget-main,.widget-body{background:transparent!important}
.infobox{background-color:var(--ab-infobox)!important}
.table{background-color:var(--ab-table)!important}
.table-striped>tbody>tr:nth-of-type(odd){background-color:var(--ab-table-odd)!important}
.table-striped>tbody>tr:nth-of-type(even){background-color:var(--ab-table-even)!important}
.table>thead>tr>th{background-color:var(--ab-table-odd)!important}
.alert,.alert-info,.alert-success,.alert-warning,.alert-danger,.alert-block{background-color:var(--ab-alert)!important}
.modal-content{background-color:var(--ab-modal)!important}
.dropdown-menu{background-color:var(--ab-dropdown)!important}
.item-list li{background-color:var(--ab-list-item)!important}
.profile-info-row,.profile-info-name,.profile-info-value{background-color:var(--ab-profile-row)!important}
.sidebar .nav-list>li,.sidebar .nav-list>li>a{background:var(--ab-menu-default-bg)!important;background-color:var(--ab-menu-default-bg)!important}
.sidebar .nav-list>li>a:hover{background-color:var(--ab-active-item)!important}
.sidebar .nav-list>li.active>a,.sidebar .nav-list>li.open>a{background-color:var(--ab-active-item)!important}
.sidebar .submenu{background-color:var(--ab-submenu)!important}
.sidebar .submenu>li>a{background:transparent!important}
.navbar .nav>li>a,.navbar .nav>li>a>*{background:transparent!important;background-color:transparent!important}
#sidebar-collapse{background:transparent!important;background-color:transparent!important}
#form-search{width:180px!important;right:0!important;margin-right:15px!important;opacity:1!important;visibility:visible!important;z-index:10!important;background-color:transparent!important;display:block!important}
#form-search input{background-color:rgba(255,255,255,.8)!important}
.chosen-container .chosen-results li{background:transparent!important}
.chosen-container .chosen-drop{background-color:var(--ab-dropdown)!important}
.pagination>li>a{background-color:var(--ab-infobox)!important}
.header,.smaller,.lighter,.grey{background:transparent!important}
.tabbable{background-color:var(--ab-widget)!important;border-radius:6px}
.nav-tabs{background-color:var(--ab-widget-header)!important}
.nav-tabs>li>a{background-color:var(--ab-infobox)!important}
.nav-tabs>li.active>a{background-color:var(--ab-widget)!important}
.tab-content{background-color:var(--ab-widget)!important}
.div-fix{background-color:var(--ab-widget)!important}
#myTab{background-color:var(--ab-widget-header)!important}
#myTab>li>a{background-color:var(--ab-infobox)!important}
#myTab>li.active>a{background-color:var(--ab-widget)!important}
.tab-pane{background-color:var(--ab-widget)!important}
.tab-pane .table{background-color:var(--ab-table)!important}
#page_div,.dataTables_paginate,#urppagebar{background:transparent!important}
body.ab-dark-text .main-content,body.ab-dark-text .page-content,body.ab-dark-text .widget-box,body.ab-dark-text .table,body.ab-dark-text .infobox,body.ab-dark-text .alert,body.ab-dark-text .sidebar,body.ab-dark-text .sidebar .nav-list>li>a,body.ab-dark-text .sidebar .submenu>li>a,body.ab-dark-text .profile-info-row,body.ab-dark-text .profile-info-name,body.ab-dark-text .profile-info-value,body.ab-dark-text h1,body.ab-dark-text h2,body.ab-dark-text h3,body.ab-dark-text h4,body.ab-dark-text h5,body.ab-dark-text h6,body.ab-dark-text p,body.ab-dark-text span,body.ab-dark-text div,body.ab-dark-text label,body.ab-dark-text a,body.ab-dark-text .widget-header,body.ab-dark-text .widget-header h5,body.ab-dark-text .navbar .nav>li>a{color:var(--ab-text)!important}
body.ab-dark-text h1,body.ab-dark-text h2,body.ab-dark-text h3,body.ab-dark-text h4,body.ab-dark-text h5,body.ab-dark-text h6,body.ab-dark-text p,body.ab-dark-text span,body.ab-dark-text div,body.ab-dark-text label,body.ab-dark-text a{text-shadow:var(--ab-text-shadow)!important}
#ab-bg{position:fixed!important;top:-24px;right:-24px;bottom:-24px;left:-24px;z-index:-1;pointer-events:none;background-repeat:no-repeat;background-position:center;background-size:cover;will-change:filter}
.ab-fab{position:fixed;border:none;border-radius:50%;background:rgba(255,255,255,.7);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);box-shadow:0 2px 10px rgba(0,0,0,.2);cursor:pointer;transition:transform .2s,box-shadow .2s;z-index:9999;display:flex;align-items:center;justify-content:center}
.ab-fab:hover{transform:scale(1.08)}
#ab-panel{position:fixed;bottom:75px;right:20px;z-index:9999;background:rgba(255,255,255,.88);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border-radius:12px;padding:14px;box-shadow:0 4px 15px rgba(0,0,0,.2);display:none;flex-direction:column;gap:10px;width:236px;font-size:13px;color:#333;border:1px solid rgba(255,255,255,.5);max-height:80vh;overflow-y:auto}
#ab-panel label.ab-lb{font-size:12px;margin-bottom:4px;display:block;color:#555}
#ab-panel input[type=text]{width:100%;padding:6px;border-radius:6px;border:1px solid #ccc;font-size:12px;box-sizing:border-box}
.ab-row{display:flex;align-items:center;justify-content:space-between;background:rgba(255,255,255,.55);border-radius:8px;padding:5px 8px;gap:6px;font-size:12px}
.ab-row input[type=range]{width:82px;margin:0 4px}
.ab-btn{border:none;background:rgba(255,255,255,.6);border-radius:8px;padding:8px 10px;cursor:pointer;font-size:13px;text-align:left;transition:background .2s;width:100%}
.ab-btn:hover{background:rgba(255,255,255,.92)}
`;
  headEl.appendChild(ruleStyle);

  /* ================= 8. 主题应用 ================= */
  function adjustAlpha(rgba, m) {
    return rgba.replace(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*\)/,
      (_, r, g, b, a) => `rgba(${r},${g},${b},${Math.min(1, Math.max(0, parseFloat(a) * m)).toFixed(2)})`);
  }
  function applyTheme(themeBtn) {
    const t = themes[state.themeIndex];
    const lines = THEME_KEYS.map(k => {
      const v = t[k] || 'transparent';
      const val = /^rgba?\(/.test(v) ? adjustAlpha(v, state.alpha) : v;
      return `--ab-${kebab(k)}:${val};`;
    });
    if (t.textColor) lines.push(`--ab-text:${t.textColor};`);
    if (t.textShadow) lines.push(`--ab-text-shadow:${t.textShadow};`);
    varStyle.textContent = `:root{${lines.join('')}}`;
    document.body.classList.toggle('ab-dark-text', !!t.textColor);
    store.set(K.theme, state.themeIndex);
    if (themeBtn) themeBtn.textContent = `🎨 配色 (${t.name})`;
  }
  function nextTheme(themeBtn) {
    state.themeIndex = (state.themeIndex + 1) % themes.length;
    applyTheme(themeBtn);
  }

  /* ================= 9. 背景 ================= */
  let bgEl = null;
  function buildBg() {
    bgEl = document.createElement('div');
    bgEl.id = 'ab-bg';
    bgEl.style.backgroundImage = 'linear-gradient(135deg,#667eea 0%,#764ba2 100%)';
    applyBgStyle();
    bgEl.style.filter = `blur(${state.blur}px)`;
    document.body.prepend(bgEl);
    const clickDiv = document.getElementById('clickdiv');
    if (clickDiv) clickDiv.remove();
  }
  function applyBgStyle() {
    const p = BG_POSITIONS[state.bgPosIndex];
    bgEl.style.backgroundSize = p.size;
    bgEl.style.backgroundPosition = p.position;
    bgEl.style.backgroundRepeat = p.repeat;
  }
  function setBackground(url, save) {
    bgEl.style.backgroundImage = `url("${String(url).replace(/"/g, '%22')}")`;
    applyBgStyle();
    if (save) store.set(K.bg, url);
  }
  function fetchFinalImageUrl(apiUrl) {
    return new Promise((resolve, reject) => {
      if (!gmRequest) return reject(new Error('no GM request'));
      gmRequest({
        method: 'GET', url: apiUrl, timeout: 12000, headers: { Accept: 'image/*,application/json' },
        onload(r) {
          if (r.status >= 400) return reject(new Error('HTTP ' + r.status));
          const ct = String(r.responseHeaders || '').toLowerCase();
          const body = r.responseText || '';
          if (/application\/json/.test(ct) || /^\s*[{[]/.test(body)) {
            try {
              const j = JSON.parse(body);
              const u = j.url || (j.data && (j.data.url || j.data)) || j.image || j.imgurl;
              if (typeof u === 'string' && /^https?:\/\//.test(u)) return resolve(u);
            } catch (e) {}
          }
          if (r.finalUrl) return resolve(r.finalUrl);
          reject(new Error('no final url'));
        },
        onerror: () => reject(new Error('network')),
        ontimeout: () => reject(new Error('timeout'))
      });
    });
  }
  function probeImage(url) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const timer = setTimeout(() => reject(new Error('probe timeout')), 8000);
      img.onload = () => { clearTimeout(timer); resolve(url); };
      img.onerror = () => { clearTimeout(timer); reject(new Error('bad image')); };
      img.src = url;
    });
  }
  async function ensureBackground(force) {
    const cached = store.get(K.bg, '');
    if (cached && !force) {
      setBackground(cached, false);
      try { await probeImage(cached); return; } catch (e) { /* 缓存失效，继续换新 */ }
    }
    for (const api of [API, FALLBACK_API]) {
      try {
        const u = await fetchFinalImageUrl(api);
        await probeImage(u);
        setBackground(u, true);
        return;
      } catch (e) { /* 换下一个源 */ }
    }
  }

  /* ================= 10. 标题 / 头像 ================= */
  function updateTitle(text) {
    const el = document.querySelector('.navbar-brand small');
    if (el) el.textContent = text || DEFAULT_TITLE;
  }
  function updateAvatar(url) {
    const avatar = document.querySelector('.nav-user-photo');
    if (!avatar) return;
    const finalUrl = url || DEFAULT_AVATAR;
    avatar.onerror = function () { this.onerror = null; this.src = DEFAULT_AVATAR; };
    avatar.src = finalUrl;
  }
  function saveTitle(text) {
    if (text) store.set(K.title, text); else store.del(K.title);
    updateTitle(text);
  }
  function saveAvatar(url) {
    if (url) store.set(K.avatar, url); else store.del(K.avatar);
    updateAvatar(url);
  }
  function loadCustomizations() {
    updateTitle(store.get(K.title, ''));
    updateAvatar(store.get(K.avatar, ''));
  }

  /* ================= 11. 控制面板 ================= */
  let themeBtnRef = null;
  function mkRow(labelText, control) {
    const row = document.createElement('div');
    row.className = 'ab-row';
    const lb = document.createElement('span');
    lb.textContent = labelText;
    row.appendChild(lb);
    row.appendChild(control);
    return row;
  }
  function buildControlPanel() {
    const mainBtn = document.createElement('button');
    mainBtn.className = 'ab-fab';
    mainBtn.id = 'ab-fab-main';
    mainBtn.innerHTML = '🎛️';
    mainBtn.title = '美化设置';
    mainBtn.style.cssText = 'bottom:20px;right:20px;width:42px;height:42px;font-size:22px;';

    const panel = document.createElement('div');
    panel.id = 'ab-panel';

    // 标题
    const titleWrap = document.createElement('div');
    titleWrap.innerHTML = '<label class="ab-lb">自定义标题</label>';
    const titleInput = document.createElement('input');
    titleInput.type = 'text';
    titleInput.value = store.get(K.title, '');
    titleInput.placeholder = '留空恢复默认';
    titleInput.addEventListener('change', () => saveTitle(titleInput.value.trim()));
    titleWrap.appendChild(titleInput);
    panel.appendChild(titleWrap);

    // 头像
    const avatarWrap = document.createElement('div');
    avatarWrap.innerHTML = '<label class="ab-lb">头像图片 URL</label>';
    const avatarInput = document.createElement('input');
    avatarInput.type = 'text';
    avatarInput.value = store.get(K.avatar, '');
    avatarInput.placeholder = '粘贴 URL，留空恢复默认';
    avatarInput.addEventListener('change', () => saveAvatar(avatarInput.value.trim()));
    avatarWrap.appendChild(avatarInput);
    panel.appendChild(avatarWrap);

    // 换背景
    const btnImg = document.createElement('button');
    btnImg.className = 'ab-btn';
    btnImg.innerHTML = '🖼️ 换一张背景';
    btnImg.addEventListener('click', () => { btnImg.disabled = true; btnImg.textContent = '🖼️ 加载中…'; ensureBackground(true).finally(() => { btnImg.disabled = false; btnImg.innerHTML = '🖼️ 换一张背景'; }); });
    panel.appendChild(btnImg);

    // 配色
    themeBtnRef = document.createElement('button');
    themeBtnRef.className = 'ab-btn';
    themeBtnRef.addEventListener('click', () => nextTheme(themeBtnRef));
    panel.appendChild(themeBtnRef);

    // 透明度
    const alphaRange = document.createElement('input');
    alphaRange.type = 'range'; alphaRange.min = '0'; alphaRange.max = '1.5'; alphaRange.step = '0.05'; alphaRange.value = state.alpha;
    const alphaVal = document.createElement('span');
    alphaVal.textContent = state.alpha.toFixed(2);
    let alphaRaf = 0;
    alphaRange.addEventListener('input', () => {
      state.alpha = +alphaRange.value;
      alphaVal.textContent = state.alpha.toFixed(2);
      if (alphaRaf) return;
      alphaRaf = requestAnimationFrame(() => { alphaRaf = 0; applyTheme(themeBtnRef); });
    });
    alphaRange.addEventListener('change', () => store.set(K.alpha, state.alpha));
    const alphaRow = mkRow('不透明度', alphaRange);
    alphaRow.appendChild(alphaVal);
    panel.appendChild(alphaRow);

    // 模糊度
    const blurRange = document.createElement('input');
    blurRange.type = 'range'; blurRange.min = '0'; blurRange.max = '20'; blurRange.step = '1'; blurRange.value = state.blur;
    const blurVal = document.createElement('span');
    blurVal.textContent = state.blur + 'px';
    blurRange.addEventListener('input', () => {
      state.blur = +blurRange.value;
      blurVal.textContent = state.blur + 'px';
      bgEl.style.filter = `blur(${state.blur}px)`;
    });
    blurRange.addEventListener('change', () => store.set(K.blur, state.blur));
    const blurRow = mkRow('背景模糊', blurRange);
    blurRow.appendChild(blurVal);
    panel.appendChild(blurRow);

    // 背景位置
    const posSel = document.createElement('select');
    posSel.style.cssText = 'width:130px;padding:4px;border-radius:4px;border:1px solid #ccc;font-size:12px';
    BG_POSITIONS.forEach((p, i) => {
      const o = document.createElement('option');
      o.value = String(i); o.textContent = p.name;
      if (i === state.bgPosIndex) o.selected = true;
      posSel.appendChild(o);
    });
    posSel.addEventListener('change', () => {
      state.bgPosIndex = +posSel.value;
      store.set(K.bgPos, state.bgPosIndex);
      applyBgStyle();
    });
    panel.appendChild(mkRow('背景位置', posSel));

    // 评估进度
    const evalInfo = document.createElement('div');
    evalInfo.style.cssText = 'text-align:center;font-size:12px;background:rgba(255,255,255,.55);border-radius:8px;padding:5px';
    evalInfo.innerHTML = '📋 待评估：<span id="ab-eval-remain">--</span> 门';
    panel.appendChild(evalInfo);

    // 恢复默认
    const btnReset = document.createElement('button');
    btnReset.className = 'ab-btn';
    btnReset.innerHTML = '🔄 恢复默认设置';
    btnReset.addEventListener('click', () => {
      if (!confirm('确定清除所有自定义设置？页面将刷新。')) return;
      Object.values(K).forEach(k => store.del(k));
      location.reload();
    });
    panel.appendChild(btnReset);

    document.body.appendChild(panel);
    document.body.appendChild(mainBtn);

    let visible = false;
    mainBtn.addEventListener('click', e => {
      e.stopPropagation();
      visible = !visible;
      panel.style.display = visible ? 'flex' : 'none';
    });
    document.addEventListener('click', e => {
      if (!visible) return;
      if (!panel.contains(e.target) && e.target !== mainBtn) {
        visible = false;
        panel.style.display = 'none';
      }
    });

    applyTheme(themeBtnRef);

    // 回顶 / 回底
    const btnTop = document.createElement('button');
    btnTop.className = 'ab-fab';
    btnTop.innerHTML = '⬆️';
    btnTop.title = '回到顶部';
    btnTop.style.cssText = 'bottom:70px;right:20px;width:34px;height:34px;font-size:16px;background:rgba(255,255,255,.6)';
    btnTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
    document.body.appendChild(btnTop);

    const btnBottom = document.createElement('button');
    btnBottom.className = 'ab-fab';
    btnBottom.innerHTML = '⬇️';
    btnBottom.title = '回到底部';
    btnBottom.style.cssText = 'bottom:70px;right:60px;width:34px;height:34px;font-size:16px;background:rgba(255,255,255,.6)';
    btnBottom.addEventListener('click', () => window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }));
    document.body.appendChild(btnBottom);
  }

  /* ================= 12. 被动弹窗清理（只关纯提示，不碰表单/确认框） ================= */
  function dismissPassiveModals() {
    const modal = document.querySelector('.modal.in');
    if (!modal || modal.dataset.abHandled === '1') return;
    // 含输入/表单/按钮确认的弹窗一律不碰，避免关掉"确认提交"之类
    if (modal.querySelector('form, input:not([type=hidden]), textarea, select, button[type=submit]')) return;
    const ttl = (modal.id || '') + ' ' + (modal.className || '');
    const looksLikeTip = /tsxx|notice|tip|alert|mess|info/i.test(ttl) ||
      /提示|须知|通知|已提交|成功|失败/.test(modal.textContent || '');
    if (!looksLikeTip) return;
    modal.dataset.abHandled = '1';
    const closeBtn = modal.querySelector('[data-dismiss="modal"], .close');
    if (closeBtn) { closeBtn.click(); return; }
    const backdrop = document.querySelector('.modal-backdrop');
    if (backdrop) backdrop.remove();
    modal.classList.remove('in');
    modal.style.display = 'none';
  }

  /* ================= 13. 首页快捷面板 ================= */
  function linkHtml(l) {
    const fs = state.fontSize;
    return `<a class="infobox infobox-grey click-item shortcut-item" href="${escHtml(l.href)}" style="text-decoration:none" data-keywords="${escHtml(l.pinyin || '')}">
      <div class="infobox-icon" style="font-size:28px;line-height:1.2">${l.icon}</div>
      <div class="shortcuttext" style="font-size:${fs}px;font-weight:bold">${escHtml(l.text)}</div>
    </a>`;
  }
  function renderShortcutPanel(container) {
    const total = Math.max(1, Math.ceil(state.filtered.length / state.perPage));
    state.page = Math.min(Math.max(1, state.page), total);
    const start = (state.page - 1) * state.perPage;
    const paged = state.filtered.slice(start, start + state.perPage);
    container.innerHTML = paged.map(linkHtml).join('');

    const pag = document.getElementById('ab-shortcut-pagination');
    if (!pag) return;
    pag.innerHTML = `<button class="btn btn-xs btn-white" id="ab-prev" ${state.page === 1 ? 'disabled' : ''}><i class="fa fa-chevron-left"></i></button>
      <span style="margin:0 8px;font-size:12px">${state.page}/${total}</span>
      <button class="btn btn-xs btn-white" id="ab-next" ${state.page === total ? 'disabled' : ''}><i class="fa fa-chevron-right"></i></button>`;
    const prev = document.getElementById('ab-prev');
    const next = document.getElementById('ab-next');
    if (prev) prev.addEventListener('click', () => { if (state.page > 1) { state.page--; renderShortcutPanel(container); } });
    if (next) next.addEventListener('click', () => { if (state.page < total) { state.page++; renderShortcutPanel(container); } });
  }
  function initHomePage() {
    const row = document.querySelector('#page-content-template > .row');
    if (!row || document.getElementById('ab-shortcut-panel')) return;

    const panel = document.createElement('div');
    panel.className = 'col-sm-6 widget-container-col';
    panel.id = 'ab-shortcut-panel';
    panel.innerHTML = `<div class="widget-box">
      <div class="widget-header">
        <h5 class="widget-title">快捷面板（全功能）</h5>
        <div class="widget-toolbar">
          <select id="ab-page-size" style="margin-right:5px;font-size:12px;padding:2px 5px;border:1px solid #ccc;border-radius:3px">
            <option value="12">12个/页</option><option value="18">18个/页</option><option value="24">24个/页</option><option value="999">全部显示</option>
          </select>
          <select id="ab-font-size" style="margin-right:10px;font-size:12px;padding:2px 5px;border:1px solid #ccc;border-radius:3px">
            <option value="12">12px</option><option value="14">14px</option><option value="16">16px</option><option value="18">18px</option>
          </select>
          <input type="text" id="ab-shortcut-filter" placeholder="拼音/中文搜索…" style="margin-right:10px;width:150px;font-size:13px;padding:3px 6px;border:1px solid #ccc;border-radius:3px">
          <a href="https://scriptcat.org/zh-CN/script-show-page/6400/issue" target="_blank" rel="noopener">反馈</a>
        </div>
      </div>
      <div class="widget-body">
        <div class="widget-main" id="ab-shortcut-container"></div>
        <div style="text-align:center;padding:5px" id="ab-shortcut-pagination"></div>
      </div>
    </div>`;
    row.appendChild(panel);

    const container = document.getElementById('ab-shortcut-container');
    const pageSel = document.getElementById('ab-page-size');
    const fontSel = document.getElementById('ab-font-size');
    pageSel.value = String(state.perPage);
    fontSel.value = String(state.fontSize);

    const persistUi = () => store.set(K.ui, JSON.stringify({ perPage: state.perPage, fontSize: state.fontSize }));
    pageSel.addEventListener('change', () => { state.perPage = +pageSel.value; state.page = 1; persistUi(); renderShortcutPanel(container); });
    fontSel.addEventListener('change', () => { state.fontSize = +fontSel.value; persistUi(); renderShortcutPanel(container); });

    let filterTimer = 0;
    document.getElementById('ab-shortcut-filter').addEventListener('input', function () {
      clearTimeout(filterTimer);
      const kw = this.value.trim().toLowerCase();
      filterTimer = setTimeout(() => {
        state.filtered = kw
          ? ALL_LINKS.filter(l => l.text.toLowerCase().includes(kw) || (l.pinyin || '').toLowerCase().includes(kw))
          : ALL_LINKS.slice();
        state.page = 1;
        renderShortcutPanel(container);
      }, 120);
    });

    renderShortcutPanel(container);
  }

  /* ================= 14. 评教列表页 ================= */
  function splitArgs(str) {
    const out = [];
    let cur = '', quote = null;
    for (const ch of str) {
      if (quote) { if (ch === quote) quote = null; else cur += ch; }
      else if (ch === '"' || ch === "'") quote = ch;
      else if (ch === ',') { out.push(cur.trim()); cur = ''; }
      else cur += ch;
    }
    out.push(cur.trim());
    return out;
  }
  function parseEvalButton(btn) {
    const onclick = btn.getAttribute('onclick') || '';
    if (!onclick || onclick.includes('evaluationResult')) return null;
    // 贪婪到最后一个 ) —— 兼容 onclick 末尾还有 return false; 或课名里带括号
    const m = onclick.match(/(?:^|[^\w$.])evaluation\s*\(([\s\S]*)\)/);
    if (!m) return null;
    const args = splitArgs(m[1]);
    if (args.length < 6) return null;
    return {
      questionnaireCode: args[0],
      questionnaireName: args[1],
      evaluatedPeopleNumber: args[2],
      evaluatedPeople: args[3],
      evaluationContentNumber: args[4],
      coureSequenceNumber: args[5]
    };
  }
  function getToken() {
    const el = document.querySelector('#tokenValue');
    return el ? el.value : '';
  }
  function createEvalForm(params, targetName) {
    const form = document.createElement('form');
    form.method = 'POST';
    form.action = EVAL_PAGE_URL;
    form.target = targetName;
    form.style.display = 'none';
    const fields = {
      evaluatedPeople: params.evaluatedPeople,
      evaluatedPeopleNumber: params.evaluatedPeopleNumber,
      questionnaireCode: params.questionnaireCode,
      questionnaireName: params.questionnaireName,
      coureSequenceNumber: params.coureSequenceNumber,
      evaluationContentNumber: params.evaluationContentNumber,
      tokenValue: getToken()
    };
    for (const [name, value] of Object.entries(fields)) {
      const input = document.createElement('input');
      input.type = 'hidden';
      input.name = name;
      input.value = value == null ? '' : value;
      form.appendChild(input);
    }
    return form;
  }
  function initEvaluationList(attempt = 0) {
    const tbody = document.getElementById('jxpgtbody');
    if (!tbody || !tbody.rows.length) {
      if (attempt < LIST_POLL_MAX) setTimeout(() => initEvaluationList(attempt + 1), 500);
      return;
    }
    if (document.getElementById('ab-eval-tools')) return;

    const evalList = [];
    for (const row of tbody.rows) {
      const btn = row.querySelector('td:first-child button');
      if (!btn || !/评估/.test(btn.innerText)) continue;
      const params = parseEvalButton(btn);
      if (params) evalList.push(params);
    }

    const pageContent = document.getElementById('page-content-template');
    if (!pageContent) return;

    const container = document.createElement('div');
    container.id = 'ab-eval-tools';
    container.style.cssText = 'margin:15px;text-align:center;';
    pageContent.prepend(container);

    if (!evalList.length) {
      container.innerHTML = '<div style="color:#128520;font-size:x-large">评估未开始或已完成</div>';
      return;
    }

    container.innerHTML = `
      <button id="ab-batch-open" style="padding:10px 30px;font-size:16px;background:#4CAF50;color:#fff;border:none;border-radius:5px;cursor:pointer">
        🚀 一键打开所有评估（${evalList.length} 门课程，间隔 ${OPEN_GAP_MS}ms）
      </button>
      <p style="color:#666;margin-top:5px">先创建空白窗口再依次加载，避免被浏览器拦截</p>
      <div id="ab-manual-links" style="display:none;margin-top:10px">
        <p style="color:orange">手动逐一打开：</p>
        ${evalList.map((_, i) => `<a href="#" class="ab-manual-link" data-index="${i}" style="display:block;margin:3px">📌 课程 ${i + 1}</a>`).join('')}
      </div>`;

    document.getElementById('ab-batch-open').addEventListener('click', () => {
      const targets = [];
      for (let i = 0; i < evalList.length; i++) {
        const name = 'ab_eval_' + i + '_' + Date.now();
        const win = window.open('', name);
        if (win) targets.push({ name, params: evalList[i] });
      }
      if (!targets.length) {
        alert('弹窗被浏览器拦截，请允许本页弹窗后重试，或使用下方手动链接。');
        document.getElementById('ab-manual-links').style.display = 'block';
        return;
      }
      const submitOne = idx => {
        if (idx >= targets.length) return;
        const { name, params } = targets[idx];
        const form = createEvalForm(params, name);
        document.body.appendChild(form);
        form.submit();
        setTimeout(() => form.remove(), 200);
        setTimeout(() => submitOne(idx + 1), OPEN_GAP_MS);
      };
      submitOne(0);
    });

    $$('.ab-manual-link', container).forEach(link => {
      link.addEventListener('click', e => {
        e.preventDefault();
        const i = +link.dataset.index;
        if (!evalList[i]) return;
        const name = 'ab_manual_' + i + '_' + Date.now();
        const form = createEvalForm(evalList[i], name);
        document.body.appendChild(form);
        form.submit();
        setTimeout(() => form.remove(), 200);
      });
    });
  }

  /* ================= 15. 评教答题页 ================= */
  function fillTextareas() {
    const areas = $$('textarea');
    if (!areas.length) return;
    const samplers = { q1: makeSampler(Q1_POOL), q2: makeSampler(Q2_POOL), q3: makeSampler(Q3_POOL), gen: makeSampler(GENERAL_POOL) };
    areas.forEach((el, i) => {
      if (el.value && el.value.trim()) return; // 已有内容不覆盖
      if (i === 0) el.value = samplers.q1();
      else if (i === 1) el.value = samplers.q2();
      else if (i === 2) el.value = samplers.q3();
      else el.value = samplers.gen();
    });
  }
  function selectBestOptions() {
    $$('.ace').forEach(ace => {
      try {
        const parentText = (ace.closest('label') || ace.parentElement || ace).textContent || '';
        const siblingText = (ace.nextElementSibling && ace.nextElementSibling.textContent) || '';
        const text = parentText + siblingText;
        if (/非常满意/.test(text)) ace.click();
      } catch (e) {}
    });
  }
  function initEvaluationPage() {
    selectBestOptions();
    fillTextareas();

    const submitBtn = document.getElementById('buttonSubmit');
    if (submitBtn && submitBtn.parentNode) {
      const tip = document.createElement('h4');
      tip.innerHTML = '计时结束自动提交 ✧(≖ ◡ ≖✿)<br>请保持此页面打开<br><u style="cursor:pointer" id="ab-show-reward">打赏作者</u>';
      submitBtn.parentNode.insertBefore(tip, submitBtn);
      const rewardLink = document.getElementById('ab-show-reward');
      if (rewardLink && state.rewardModal) {
        rewardLink.addEventListener('click', () => { state.rewardModal.style.display = 'flex'; });
      }
    }

    window.scrollTo(0, document.body.scrollHeight);

    let submitted = false;
    const doSubmit = () => {
      if (submitted) return;
      submitted = true;
      submitBtn && submitBtn.click();
      // layui 确认框可能延迟出现，多次尝试
      let tries = 0;
      const confirmTimer = setInterval(() => {
        const ok = document.querySelector('a.layui-layer-btn0');
        if (ok) { ok.click(); clearInterval(confirmTimer); }
        else if (++tries > 20) clearInterval(confirmTimer);
      }, 250);
    };

    // 主逻辑：倒计时归零后提交
    const timer = setInterval(() => {
      const m = document.getElementById('RemainM');
      const s = document.getElementById('RemainS');
      if (!m || !s) return;
      if (m.textContent.trim() === '0' && s.textContent.trim() === '0') {
        clearInterval(timer);
        doSubmit();
      }
    }, 1000);

    // 兜底：问卷没有倒计时元素时，3 秒后提交
    setTimeout(() => {
      if (!document.getElementById('RemainM') && !submitted) doSubmit();
    }, 3000);

    // 页面跳转后自动关窗（留 12s 冷启动余量，避免慢加载被误关）
    const startedAt = Date.now();
    const observer = new MutationObserver(() => {
      if (Date.now() - startedAt < 12000) return;
      if (document.getElementById('buttonSubmit') || document.getElementById('RemainM')) return;
      observer.disconnect();
      setTimeout(() => { try { window.close(); } catch (e) {} }, 2500);
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  /* ================= 16. 打赏 ================= */
  function injectRewardModal() {
    if (state.rewardModal) return;
    const modal = document.createElement('div');
    modal.id = 'ab-reward-modal';
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:10001;display:none;justify-content:center;align-items:center;';
    modal.innerHTML = `
      <div style="background:#fff;padding:20px;border-radius:8px;text-align:center;max-width:300px;position:relative">
        <span id="ab-reward-close" style="position:absolute;top:6px;right:10px;cursor:pointer;font-size:20px;color:#888;line-height:1">&times;</span>
        <h4>感谢支持 ✨</h4>
        <img src="${REWARD_IMG}" style="width:100%;border-radius:5px" alt="打赏码">
        <p style="margin-top:10px;color:#666">如果觉得好用的话可以请我喝杯咖啡。Thanks♪(･ω･)ﾉ</p>
      </div>`;
    document.body.appendChild(modal);
    state.rewardModal = modal;
    document.getElementById('ab-reward-close').addEventListener('click', () => { modal.style.display = 'none'; });
    modal.addEventListener('click', e => { if (e.target === modal) modal.style.display = 'none'; });
  }
  function createGlobalRewardButton() {
    if (document.getElementById('ab-reward-btn')) return;
    const btn = document.createElement('button');
    btn.id = 'ab-reward-btn';
    btn.innerHTML = '❤️ 打赏支持';
    btn.title = '支持作者开发';
    btn.style.cssText = 'position:fixed;bottom:130px;right:20px;z-index:9998;padding:10px 18px;border:none;border-radius:30px;background:linear-gradient(135deg,#ff6b81,#ff4757);color:#fff;font-size:16px;font-weight:bold;cursor:pointer;box-shadow:0 4px 15px rgba(255,75,87,.4);backdrop-filter:blur(8px);transition:transform .2s,box-shadow .2s';
    btn.addEventListener('mouseenter', () => { btn.style.transform = 'scale(1.05)'; btn.style.boxShadow = '0 6px 20px rgba(255,75,87,.6)'; });
    btn.addEventListener('mouseleave', () => { btn.style.transform = 'scale(1)'; btn.style.boxShadow = '0 4px 15px rgba(255,75,87,.4)'; });
    btn.addEventListener('click', () => { if (state.rewardModal) state.rewardModal.style.display = 'flex'; });
    document.body.appendChild(btn);
  }

  /* ================= 17. 评估进度 ================= */
  function updateEvalRemain() {
    const remainEl = document.getElementById('ab-eval-remain');
    if (!remainEl) return;
    const wpgkc = document.getElementById('wpgkc');
    if (wpgkc && /^\s*\d+\s*$/.test(wpgkc.textContent || '')) {
      remainEl.textContent = wpgkc.textContent.trim();
      return;
    }
    const total = document.getElementById('totalkc');
    if (total) {
      const finished = document.querySelectorAll('#jxpgtbody .label-success').length;
      const t = parseInt(total.textContent, 10);
      if (Number.isFinite(t)) remainEl.textContent = String(Math.max(0, t - finished));
    }
  }

  /* ================= 18. 快捷键 ================= */
  function isTypingTarget(el) {
    if (!el) return false;
    const tag = el.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
  }
  function bindHotkeys() {
    document.addEventListener('keydown', e => {
      if (!e.ctrlKey || !e.shiftKey || isTypingTarget(e.target)) return;
      const k = e.key.toLowerCase();
      if (k === 'e') { e.preventDefault(); location.href = '/student/teachingEvaluation/evaluation/index'; }
      else if (k === 'b') { e.preventDefault(); nextTheme(themeBtnRef); }
      else if (k === 'h') { e.preventDefault(); location.href = '/'; }
    });
  }

  /* ================= 19. 启动 ================= */
  function route() {
    const path = location.pathname.replace(/\/+$/, '') || '/';
    if (/evaluation\/index/.test(path)) initEvaluationList();
    else if (/evaluationPage/.test(path)) initEvaluationPage();
    else if (path === '/' || /\/index\.jsp$/.test(path)) initHomePage();
  }

  function boot() {
    if (!document.body) { setTimeout(boot, 100); return; }
    buildBg();
    buildControlPanel();
    loadCustomizations();
    injectRewardModal();
    createGlobalRewardButton();
    ensureBackground(false);
    bindHotkeys();
    route();

    setInterval(dismissPassiveModals, 2000);
    if (document.getElementById('ab-eval-remain')) setInterval(updateEvalRemain, 2000);

    console.log('[教务美化 v5.0] 就绪');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
