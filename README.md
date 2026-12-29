# Cassian Lin 的个人网站

[访问网站](https://dearjasker.github.io/) ｜ [写作与维护指南](使用指南.md)

这是一个中英文静态博客。ECNU 工具页提供全校开课查询、课表设计、选课意愿值计算和学习资料。

## 技术架构

- Hugo 0.152.2 读取 Markdown、站点配置和 YAML 数据，用 `layouts/` 中的模板生成网页。文章搜索使用 Hugo 生成的 JSON 索引，在浏览器内匹配。
- 页面样式和交互分别位于 `assets/style.css` 和 `assets/js/`。LaTeX 公式由随站提供的 MathJax 3.2.2 渲染。网站无需 npm 构建、应用服务器或数据库。
- GitHub Actions 在 `main` 更新后构建 `public/`，再由 GitHub Pages 提供静态文件。构建和部署定义见 [deploy.yml](.github/workflows/deploy.yml)。

## 内容与数据

| 内容 | 维护位置与方式 |
| --- | --- |
| 博客 | 在 `content/` 下编辑 Markdown。对应译文使用相同文件名主干和不同语言后缀。 |
| 云端课程 | 用完整的扩展导出替换 `static/data/course-snapshot.json`。发布前核对每个学期的实际条数和 `termTotals`，并检查记录 ID 是否重复。 |
| 浏览器采集 | 使用 Chrome、Edge 或 Firefox 对应的扩展包，在已登录的教务页采集。扩展把数据保存在浏览器，可导出 JSON。两处下载入口共用模板，发布新版时同步更新两个 ZIP 和 `static/data/course-extension-version.json`。 |
| 个人课表 | 自行选课或用扩展导入。导入按学期和教学班代码匹配课程记录。课表保存在浏览器，可导出 PNG 和 ICS。Google 日历通过 ICS 文件导入。 |
| 学习资料 | PDF 放在 `static/downloads/study/`，在 `data/study.yaml` 登记课程、学期、姓名、类别和文件路径。中英文目录共用这份数据。预览页使用 PDF.js 在浏览器中绘制页面，并保留原文件下载入口。 |

## 本地预览与发布

在仓库目录执行：

```sh
hugo server --buildDrafts --port 1314
```

课程扩展的本地预览匹配 `http://127.0.0.1:1314`。提交前运行 `hugo --minify` 检查生产构建。推送到 `main` 后，可在仓库的 Actions 页面查看部署结果。
