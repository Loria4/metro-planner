# 交付核查记录

## 4.0.0 新用户流程

两个主入口、四步设置引导、结果/费用两个子视图，日常修正折叠在结果内。新增verify-wizard.cjs通过，原20组回归亦通过；新增静态检查全部144处字面控件引用均存在，HTML层级与ID检查通过。首次与再次预测、草稿回退、未保存卡/未添加行程保护、费用切换、当天修正均有回归。浏览器自动检查连接超时，未完成新布局视觉验收，需用户在预览中确认。未推送GitHub。

## 3.5.0 自动实际使用

按计划出发时刻自动统计实际使用，标明auto/manual来源；异常未扣优先覆盖，未来行程不提前统计。新增时钟测试覆盖07:59/08:00/17:59/18:00、跨年交通方式、未来手动记录、时钟回拨、窗口聚焦与恢复可见的刷新。验证自动刷新不重复新增actualRides、不重跑求解器、不改变预测总费用；自动计入不视为实际交易事实。浏览器视觉验收未新增，保留本机预览供用户确认。

## 3.4.1 闸机未扣次回归

修正3.4.0将零元异常视为有效用票的错误展示口径。明确标记的零元exception保留费用记录，但从用票次数中排除；其他未确认行程仍按计划预计。正常count/pass零元使用保留，非零其他支付仍计用票。verify-usage-counts.cjs覆盖计划2/未扣1/用票1、双异常、改回有效支付、零元正常票卡、公交轮渡跨年；verify-actual-ui.cjs验证实际表单保存并重算后主数字从542降为541，12月1日详情显示用票1，异常改回钱包恢复542。engine.js/refunds.js未变。

## 3.4.0 待确认预览

18组完整回归通过。新增覆盖实际记录编辑/删除、零元异常、公交/轮渡、跨年与费用明细次数一致性；月份先显示按日期排序的每日汇总，选日后显示详情，切换月份收起旧详情，覆盖31天和28天月份。正式入口assets另跑四类本地/Worker兼容测试通过；静态子路径加载和运行文件与源码生成一致性检查通过。求解器engine.js/refunds.js未修改。

浏览器自动检查连接超时，未完成新布局的浏览器视觉验收。提供本机预览和ZIP供用户确认，确认前不推送GitHub、不更新线上站点。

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
