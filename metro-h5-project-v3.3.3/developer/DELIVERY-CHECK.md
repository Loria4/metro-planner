# 交付核查记录

## 3.3.3 目录整理

最外层 index.html 为实际页面；资源移入 assets，源码与测试归入 developer。assets/app.js 的 Worker 地址按新目录调整，求解算法不变。运行文件可从 developer/dist 可重复生成，构建校验逐字节比对通过。18组原有回归全部通过，另对 assets 运行四类本地/Worker兼容测试通过，最外层页面及七份资源和Worker依赖的HTTP子路径加载检查通过。本次未新增浏览器视觉验收。

- 已删除右上角备份、导入、月度CSV导出和事件绑定；费用明细CSV导出保留。
- 16组现有回归通过：基础日历与票价、每日安排、已有卡、修改与重算、最优组合、Worker、费用明细、退票规则、退票交互、指定退票场景、实际历史、实际录入、HTML结构、路由/表单、首次到日常旅程、预测跳转。
- 包含300组最优组合独立枚举、1000组退票预测独立枚举、1000组实际历史独立枚举。本次没有重跑历史5万组压力测试；算法文件未修改。
- 新增第17组部署检查通过：HTTP仓库子路径检查HTML/CSS/JS、Worker入口及其依赖，均200且内容一致。所有运行资源使用相对路径。
- app.js语法、HTML结构与唯一ID检查通过。主程序不依赖服务器API、密钥或Sites SDK。
- 本次浏览器连接超时，未完成最新页面的浏览器视觉复核。3.3.0的375px布局复核是上一版本记录。

提供 .github/workflows/pages.yml 与 GITHUB-PAGES.md。main/master推送触发检查并发布dist；目标仓库需选择Pages的GitHub Actions发布来源。访问Pages站点可以运行，GitHub源码预览页不是运行地址。

目前线上由Sites托管。未提供用户GitHub目标仓库，所以未上传到用户GitHub或完成该仓库的实际部署。子路径模拟检查不等于实际GitHub部署成功。

## 3.3.2 local-file compatibility

The file protocol skips Worker construction and runs the unchanged solver on-page. HTTP/HTTPS keeps Worker as the preferred path, with on-page fallback if construction or loading fails. Automated coverage passes for file, constructor SecurityError, asynchronous load error, and normal Worker execution, including local mixed-mode plan changes. Actual file-browser verification was attempted but the browser connection timed out. Main-thread calculation may temporarily block the interface.
