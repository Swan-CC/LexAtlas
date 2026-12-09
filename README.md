# LexAtlas · 全球法律图鉴

LexAtlas 是一个按业务领域和法域组织的法律资讯网站。读者可以从 12 个专题封面进入，旋转地球选择国家或地区，筛选资讯，再沿原文链接核对发布机构、日期和文件内容。[在线体验](https://lexatlas-law-observatory-csw.gzhyuqin.chatgpt.site/)

## 从一条资讯看项目

在[竞争法与反垄断专题](https://lexatlas-law-observatory-csw.gzhyuqin.chatgpt.site/#detail/competition)选择「欧盟」，可以看到 Standard Life 等方的经营者集中公告。网页区分了委员会作出决定和公报刊登公告的日期，并附上官方原文。涉及并购的同一条资讯也能在「公司治理与并购」找到。

前端采用 HTML、CSS 和原生 JavaScript，使用 D3 Geo 和 Natural Earth 地图数据绘制可交互地球。首页支持桌面封面倾斜和页面转场，移动端可以直接点按封面。另有[法域比较视图](https://lexatlas-law-observatory-csw.gzhyuqin.chatgpt.site/atlas.html)，使用独立整理的比较资料。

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

采集器从官方入口读取元数据，通过原文链接和内容哈希去重，用关键词将候选记录关联到一个或多个专题。审核环节核对官方原文、日期和中文表述。审核通过的记录导出为静态快照，随网站版本发布。

| 位置 | 内容 |
| --- | --- |
| [dist/](dist/) | 网页、地图、字体、专题封面和已公开的资讯 |
| [collector/](collector/) | 官方来源适配器、SQLite 数据结构、审核导出和回归测试 |
| [采集操作说明](collector/README.md) | 实测来源与覆盖范围、手动审核命令和 macOS 每六小时调度方式 |
