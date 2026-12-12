# LexAtlas 免费资讯采集

现有专题页和交互地图读取 `dist/collected.js`。程序只将审核通过的中文标题、摘要、原始日期、机构、法域、类型、专题和官方链接导出到这个文件。历史编辑稿仍在原资料集中。法域比较使用其独立资料集，采集程序没有向比较栏写入法律结论的入口。

## 日常入口

按[每日采集、审稿和发布流程](WORKFLOW.md)操作。运行 `python3 collector/intake.py` 生成本机清单，审核后由 `publish.py` 负责预检、发布和验证。下面的低层命令供单条维护和排查问题时使用。

## 运行与审核

在 lexatlas 仓库根目录执行。Python 3.9 或以上，当前使用 macOS，依赖全部来自标准库。

```sh
python3 collector/collect.py collect
python3 collector/collect.py collect --source fr
python3 collector/collect.py report
python3 collector/collect.py pending
python3 collector/collect.py show 478
```

数据库在 `.local/news.sqlite3`，可通过环境变量 `LEXATLAS_DB` 修改。首次从北京时间当天起向前取 30 个自然日。联邦公报会翻完可用结果页，按标题、机构和原文摘要初筛，可命中多个领域。关键词可能误判。空字段表示来源未提供或尚未审核。无匹配类型时留空。RSS 接入后只能读取官方订阅当前保留的记录。国内页面与其他暂缓来源不抓取正文。

每个来源独立提交事务。成功后才推进游标，下次从上次成功日期前两天起重查。规范化原文链接与原始元数据的 SHA-256 分别约束唯一。同一原文的元数据变动会撤回本地审核并重新分类。每个域名顺序访问，至少间隔两秒，尊重更长的 robots 延时；仅对部分临时网关错误重试一次。遇访问验证、拒绝或频控即停止该来源。每次运行写入 run 表，区分读取、新增、修订、错误与策略跳过。

审核时阅读完整官方原文并核对文号、日期、机构、状态、适用范围。用 show 输出的 id 和原文版本 digest 准备 UTF-8 JSON 文件。以下为字段示意，替换括号中的内容后使用。

```json
{
  "id": 478,
  "digest": "<show 输出的 digest>",
  "review": "approved",
  "title_zh": "<经核验的中文标题>",
  "summary_zh": "<独立撰写的中文摘要>",
  "key_points": "<原文支持的要点>",
  "evidence": "<正式原文链接和核对说明>",
  "kind": "立法动态",
  "topics": ["copyright"]
}
```

执行 `python3 collector/collect.py review review.json`。退回使用同一 id 和 digest，review 填 rejected，evidence 写原因。审核记录保存在 review_log。低层审核命令会重新生成公开快照。定时采集只更新本地数据库。编辑可用 `python3 collector/collect.py export` 单独导出。未来翻译服务可读取 show 的 JSON，将译稿交给上述审核流程；采集脚本不调用外部模型服务。法域比较所依据的法条、判例需另行核验。

公开站采用静态托管。WorkBuddy 从 main 加载公开资讯，GitHub Pages 另行同步 gh-pages。数据库、候选原文、访问日志和任何后端配置都不进入 dist。数据库存于本机，应定期备份；如需迁往 Supabase，可将 schema 映射为 PostgreSQL，然后迁移数据和后台写入逻辑。当前无 Supabase 账户或密钥依赖。

## 低层批量导入（仅用于维护）

从每日采集稿中筛出已阅读官方全文并核实要素的记录，将中文摘要、来源和审核依据写入本机 JSON。`import-verified-edition` 以事务导入，重复执行同一批记录不会重发，同一联邦公报的联邦公报链接和 GovInfo 刊本会合并。

```sh
python3 collector/collect.py import-verified-edition /path/to/verified-edition.json
```

条目使用 `identifier`、`url`、`published`、`jurisdiction`、`publisher`、`legal_status`、可选的 `effective`、`title_zh`、`summary_zh`、`key_points`、`kind`、`topics`、`review` 和 `evidence`。只有通过审核的公开记录会写入 `dist/collected.js`，`collectedOn` 为通过审核而加入图鉴的北京时间日期。首次上线含 `live-news.js` 的前端之后，只需同步仓库里的公开快照。打开网站会检查新快照，打开的页面每五分钟检查一次。访问不到资料源时，页面使用站点随附或本次浏览已加载的版本。

## 每六小时运行

macOS 执行 `python3 collector/install_schedule.py` 安装或更新用户 LaunchAgent。每天按系统时区 00:00、06:00、12:00、18:00 启动，当前时区为上海。需要用户会话和联网。系统休眠错过的日历触发通常在唤醒后合并运行，关机期间无法采集，下次成功时按游标补取。更换项目路径后需重新安装。

```sh
launchctl print gui/$(id -u)/org.lexatlas.public-news
launchctl kickstart gui/$(id -u)/org.lexatlas.public-news
```

来源级错误在 SQLite 的 run 表和 report 中。调度器本身的启动错误记录在 `.local/schedule-errors.log`。来源目录、证据入口和规则见 sources.py 和 discovery.py。source.enabled=0 可以暂停单一来源；有权限疑问的来源另有代码级停用原因，需取得依据并测通真实数据结构后才可启用。

## 第一批来源审查（2026-12-09）

| 来源 | 实测结果与使用范围 |
| --- | --- |
| [美国联邦公报 API](https://www.federalregister.gov/developers/documentation/api/v1) | 无需注册。robots 允许本 API 路径，实测 JSON 有原始发布日期、机构、文号及正式刊本链接。[联邦公报重印规则](https://www.ecfr.gov/current/title-1/chapter-I/subchapter-A/part-2/section-2.6)。只发布核验后的信息与自撰中文摘要。 |
| [中国网信网](https://www.cac.gov.cn/) | 首页可读，robots 有路径限制，页脚声明版权。尚未确认拟采列表的自动采集与内容再利用条件，暂缓。 |
| [国务院政策文件库](https://www.gov.cn/zhengce/zhengcewenjianku/) | 入口通过脚本转到独立检索域；[网站声明](https://www.gov.cn/home/2014-02/23/content_5046258.htm)涉及不同内容权利人。未验证无需许可且可用的采集入口，暂缓。 |
| [最高人民法院](https://www.court.gov.cn/zixun/gengduo/104.html) | 典型案例列表可读，robots 请求返回 HTML。尚未确认自动访问及使用条件，暂缓。 |
| [SEC 官方 RSS 目录](https://www.sec.gov/files/about/secrss.shtml) | 配置官方新闻 RSS 路径，本机访问 robots 返回 HTTP 403。记录失败，不绕过；后续正常轮次重查。 |
| [FTC 官方 RSS 目录](https://www.ftc.gov/news-events/stay-connected/ftc-rss-feeds) | 官方所列新闻稿 feed 实测 HTTP 404。参考[网站内容政策](https://www.ftc.gov/policy-notices/website-policy)，不转抓正文；后续正常轮次重查。 |
| [EUR-Lex 订阅说明](https://eur-lex.europa.eu/content/help/search/predefined-rss.html) | 当前环境返回访问验证，robots 为 HTTP 202，没有取得可验证的实时 feed。暂缓，不推测入口。 |

暂缓来源每轮记录原因，不重复请求受限内容。新增的英国与期刊渠道见[每日流程](WORKFLOW.md)。正式公开的核验样例是[美国政府出版局正式刊本 2026-24792](https://www.govinfo.gov/content/pkg/FR-2026-12-07/html/2026-24792.htm)。

## 免费替代入口复测（2026-12-09，替代上表的当前状态）

| 目标 | 当前入口和边界 | 首轮 11 月 10 日至 12 月 9 日实测 |
| --- | --- | --- |
| SEC | [联邦公报 SEC 机构专栏](https://www.federalregister.gov/agencies/securities-and-exchange-commission)，通过官方 API 的机构过滤参数获取公报材料，未包含官网全部新闻稿。 | 读取 225，匹配 225，均与现有公报库重合。 |
| FTC | [联邦公报 FTC 机构专栏](https://www.federalregister.gov/agencies/federal-trade-commission)。另测 FTC 官方竞争新闻稿 RSS 返回 404。 | 读取 5，匹配 1，与现有公报库重合。 |
| EUR-Lex | [欧盟出版局 CELLAR](https://op.europa.eu/en/web/cellar/cellar-data/metadata/knowledge-graph) 支持开发者自动访问。依照[逐件公报查询说明](https://op.europa.eu/en/web/cellar/the-official-journal-act-by-act)，取正式刊登日期、英文题名、CELEX，按周分页。仅采带文号与英文题名的公报记录。按[内容再利用说明](https://eur-lex.europa.eu/content/help/data-reuse/reuse-contents-eurlex-details.html)归属标注，仅公开元数据和经核对的自撰摘要。 | 读取 879，新增 98。增量复查读取 102，新增 0。 |
| 国务院政策文件库 | [国防科工局政策法规 RSS](https://www.sastind.gov.cn/n10118180/index.html) 是部分国务院文件的转载线索，取题名以国务院起首的条目。RSS 时间是本站登载时间，只入 policy_lead 待核原件。[工信部文件发布 RSS](https://www.miit.gov.cn/RRSdy/index.html) 测得旧文件，未采用。 | 解析 50 个 RSS 条目，其中国务院题名 4 条，窗口内 0 条。 |
| 中国网信网 | [部门规章栏目](https://www.cac.gov.cn/wxzw/zcfg/bmgz/A09370303index_1.htm)及[国务院政策文件库的部门检索](https://sousuo.www.gov.cn/zcwjk/policyDocumentLibrary)可供人工核对。尚未验证可持续匿名采集网信办文件的官方入口和使用条件。 | 暂缓。 |
| 最高人民法院 | [国家法律法规数据库](https://flk.npc.gov.cn/)可查司法解释；[该库 robots](https://flk.npc.gov.cn/robots.txt)明确禁止自动获取。[最高人民法院公报](https://gongbao.court.gov.cn/)的 robots 请求在本机发生重定向循环。 | 暂缓。 |

item_source 保存同一资讯与多个采集渠道的关联。report 的 total 包含经该入口取得的已有记录，added 仅计新增。国务院线索单独计入 leads，不进入公开导出。用 `python3 collector/collect.py leads` 查看。找到中国政府网首发原文后，在常规审核 JSON 上补充 lead_url、original_url、original_title、published（首次公开日期，YYYY-MM-DD）、publisher（国务院或国务院办公厅），以及可选 identifier（文号）；执行 `python3 collector/collect.py review-lead review.json`。线索未核实时留在后台。
