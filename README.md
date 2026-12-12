# LexAtlas · 全球法律图鉴

LexAtlas 是一个按业务领域和法域组织的法律资讯网站。读者可以从 12 个专题封面进入，旋转地球选择国家或地区，筛选资讯，再沿原文链接核对发布机构、日期和文件内容。[在线体验](https://a1c65757face2adde.app.workbuddy.host/?sharecode=SBKXXKLDFP)

## 从一条资讯看项目

例如，欧盟关于 Standard Life 等方的经营者集中公告同时归入「竞争法与反垄断」和「公司治理与并购」。网页区分了委员会作出决定和公报刊登公告的日期，并附上官方原文。[竞争法与反垄断专题](https://a1c65757face2adde.app.workbuddy.host/?sharecode=SBKXXKLDFP#detail/competition)

每周一更新。专题页默认显示本周收录的资料，可切换上周、近四周或全部日期。收录周次按北京时间计算，列表保留原文发布日期。

前端采用 HTML、CSS 和原生 JavaScript，使用 D3 Geo 和 Natural Earth 地图数据绘制可交互地球。首页支持桌面封面倾斜和页面转场，移动端可以直接点按封面。法域比较使用独立整理的比较资料。[法域比较视图](https://a1c65757face2adde.app.workbuddy.host/atlas.html?sharecode=SBKXXKLDFP)

## 本地运行

在仓库根目录执行以下命令，然后打开 [本地首页](http://127.0.0.1:8000/)。

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

仓库自带已审核资讯的公开快照。在 macOS 上使用 Python 3.9 或更高版本，可运行采集器测试并查看本地数据库状态。首次运行 report 会创建空数据库。

```sh
python3 -m unittest discover -s collector
python3 collector/collect.py report
```

## 数据如何进入网页

采集器从官方入口读取元数据，通过原文链接和内容哈希去重，用关键词将候选记录关联到一个或多个专题。审核环节核对官方原文、日期和中文表述。通过审核的记录同步到仓库的 [公开资讯快照](dist/collected.js)。

[每周工作流](collector/WORKFLOW.md)把本机采集、原文核验、发布和线上检查分开。日常发布只合并当次审核通过的内容，并将同一份静态目录同步至 [GitHub Pages](https://swan-cc.github.io/LexAtlas/)。

打开 WorkBuddy 站点时，网页会读取仓库主分支上的资讯快照。页面保持打开且可见时，每五分钟检查一次。连接暂时失败时，页面继续展示最近成功载入的版本或随站部署的快照。

| 位置 | 内容 |
| --- | --- |
| [dist/](dist/) | 网页、地图、字体、专题封面和已公开的资讯 |
| [collector/](collector/) | 官方来源适配器、SQLite 数据结构、审核导出和回归测试 |
| [采集操作说明](collector/README.md) | 实测来源与覆盖范围、手动审核命令和 macOS 周一调度方式 |
