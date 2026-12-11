// Editorial cross-references connect each practice to its source records.
window.lexPractices = (() => {
  const additions = [
    {
      id: "eu-prospectus",
      jur: "eu",
      kind: "法规",
      title: "欧盟《招股说明书条例》：证券公开发行时披露什么？",
      date: "2017-06-14",
      collectedOn: "2026-12-08",
      publisher: "欧洲议会、欧盟理事会",
      url: "https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX%3A32017R1129",
      summary:
        "这份 2017 年通过的条例以证券公开发行及进入受监管市场交易为背景，规定招股说明书的内容、批准和公布。",
    },
    {
      id: "gb-arbitration",
      jur: "gb",
      kind: "法规",
      title: "英国《1996 年仲裁法》：从仲裁协议到裁决",
      date: "1996-06-17",
      collectedOn: "2026-12-08",
      publisher: "英国议会",
      url: "https://www.legislation.gov.uk/ukpga/1996/23/contents/enacted",
      summary:
        "从通过时的文本可以查阅仲裁协议、仲裁庭组成、管辖权及裁决执行等规定。",
    },
    {
      id: "eu-fdi",
      jur: "eu",
      kind: "法规",
      title: "欧盟建立外商直接投资审查合作框架",
      date: "2019-03-19",
      collectedOn: "2026-12-08",
      publisher: "欧洲议会、欧盟理事会",
      url: "https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX%3A32019R0452",
      summary:
        "这份 2019 年条例说明成员国与欧盟委员会如何就涉及安全或公共秩序的外商直接投资交换信息。",
    },
    {
      id: "eu-trade-measures",
      jur: "eu",
      kind: "法规",
      title: "欧盟对俄限制措施：回看 2014 年条例原文",
      date: "2014-07-31",
      collectedOn: "2026-12-08",
      publisher: "欧盟理事会",
      url: "https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX%3A32014R0833",
      summary:
        "第 833/2014 号条例记录了欧盟针对俄罗斯破坏乌克兰局势稳定的行动所采取的限制措施。链接指向当年通过的文本。",
    },
  ];
  const library = [
    ...window.copyrightRecords,
    ...window.topicRecords,
    ...window.newsAdditions,
    ...additions,
  ];
  const practices = [
    {
      id: "company",
      zh: "公司治理与并购",
      en: "CORPORATE & M&A",
      area: "公司法",
      question: "Who steers a company through a merger?",
      caption: "董事会、公司登记与并购审查",
      cover: "company",
      light: false,
      topics: ["company", "competition"],
      recordIds: ["cn-spc-bankruptcy-20261202"],
    },
    {
      id: "capital",
      zh: "资本市场与证券",
      en: "CAPITAL MARKETS",
      area: "证券法",
      question: "What must investors know before an offering?",
      caption: "证券发行与招股说明书",
      cover: "finance",
      light: true,
      topics: [],
      recordIds: ["eu-prospectus", "us-dtc-2026-013"],
    },
    {
      id: "disputes",
      zh: "争议解决与仲裁",
      en: "DISPUTE RESOLUTION",
      area: "程序与救济",
      question: "Who decides when a contract is disputed?",
      caption: "仲裁协议、程序与合同救济",
      cover: "civil",
      light: false,
      topics: ["civil"],
      recordIds: ["gb-arbitration", "cn-spc-bankruptcy-20261202"],
    },
    {
      id: "investment",
      zh: "企业出海与跨境投资",
      en: "CROSS-BORDER INVESTMENT",
      area: "跨境投资",
      question: "What happens when capital crosses a border?",
      caption: "投资审查与市场准入",
      cover: "intl",
      light: true,
      topics: ["intl"],
      recordIds: ["eu-fdi"],
    },
    {
      id: "intl",
      zh: "国际贸易与制裁",
      en: "TRADE & SANCTIONS",
      area: "国际经贸",
      question: "When can a trade restriction change a deal?",
      caption: "经贸协定与贸易限制",
      cover: "climate",
      light: false,
      topics: ["intl"],
      recordIds: ["eu-trade-measures", "gb-sanctions-correction-20261207", "gb-ch-fta-ip-20261207", "gb-ch-fta-competition-20261207"],
    },
    {
      id: "ai",
      zh: "人工智能与科技法律",
      en: "AI & TECHNOLOGY LAW",
      area: "科技法律",
      question: "Who sets the rules for intelligent systems?",
      caption: "人工智能、平台治理与数字技术",
      cover: "ai",
      light: true,
      topics: ["ai", "platform"],
      recordIds: [],
    },
    {
      id: "privacy",
      zh: "数据合规与隐私保护",
      en: "DATA PRIVACY",
      area: "数据法",
      question: "Who decides how personal data is used?",
      caption: "个人信息保护与自动化决策",
      cover: "privacy",
      light: false,
      topics: ["privacy"],
      recordIds: [],
    },
    {
      id: "copyright",
      zh: "知识产权",
      en: "INTELLECTUAL PROPERTY",
      area: "知识产权法",
      question: "Who owns the work of a machine?",
      caption: "创作、训练数据与著作权",
      cover: "copyright",
      light: true,
      topics: ["copyright"],
      recordIds: ["gb-ch-fta-ip-20261207"],
    },
    {
      id: "competition",
      zh: "竞争法与反垄断",
      en: "COMPETITION LAW",
      area: "竞争法",
      question: "When does a merger change the market?",
      caption: "经营者集中与竞争审查",
      cover: "competition",
      light: true,
      topics: ["competition"],
      recordIds: ["gb-ch-fta-competition-20261207"],
    },
    {
      id: "compliance",
      zh: "企业合规与调查",
      en: "CORPORATE COMPLIANCE",
      area: "企业合规",
      question: "What remains of a digital trace?",
      caption: "登记核查、网络合规与调查",
      cover: "crime",
      light: true,
      topics: ["company", "crime"],
      recordIds: [],
    },
    {
      id: "finance",
      zh: "金融科技与数字资产",
      en: "FINTECH & DIGITAL ASSETS",
      area: "金融监管",
      question: "How do digital assets enter the market?",
      caption: "数字资产、支付与市场准入",
      cover: "platform",
      light: false,
      topics: ["finance"],
      recordIds: ["gb-hmt-athena-20261207"],
    },
    {
      id: "labor",
      zh: "劳动与雇佣",
      en: "LABOUR & EMPLOYMENT",
      area: "劳动法",
      question: "What makes working conditions fair?",
      caption: "用工条件、工时与劳动保障",
      cover: "labor",
      light: false,
      topics: ["labor"],
      recordIds: [],
    },
  ];
  const editions = practices.map((practice) => ({
    practice,
    editorial: library.filter(
      (r) => practice.topics.includes(r.topic) || practice.recordIds.includes(r.id),
    ),
  }));
  function applyEdition(collected) {
    for (const { practice, editorial } of editions) {
      const urls = new Set(editorial.map((r) => r.url));
      const matches = collected.filter(
        (r) => r.fields.includes(practice.id) && !urls.has(r.url),
      );
      practice.records = [...editorial, ...matches]
        .sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
    }
  }
  applyEdition(window.lexCollected || []);
  window.addEventListener("lexatlas-edition", () => applyEdition(window.lexCollected));
  return practices;
})();
