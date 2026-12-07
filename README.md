# 上海地铁通勤购票规划 · v4.0.0

上海地铁通勤单程>5元的用户可购入新推出的地铁次卡。

支持管理自2026年12月1日-2027年12月31日的出行计划，查看上海地铁与联程票的购票建议和预测费用。

页面提供两个主入口：管理出行计划、查看预测结果。新用户通过固定通勤、已有票卡、额外行程和核对预测四步完成设置；预测结果内可切换预测安排和费用明细，并展开当天用票与实际修正。

项目文件保留在 `metro-h5-project-v3.3.3/` 目录中以兼容现有发布配置；目录名为历史名称，当前版本是 **4.0.0**。本地使用时进入此目录，打开 `index.html`。请保持 `assets/` 文件夹在旁边。

GitHub Pages 发布成功后的访问地址：[地铁购票规划](https://loria4.github.io/metro-planner/)。

根目录 `.github/workflows/pages.yml` 会在推送 main/master 后执行回归、核对生成文件，并发布网页。发布进度见仓库 Actions，Pages 来源应设置为 GitHub Actions。

开发源码与测试位于项目目录中的 `developer/`。修改源码后执行 `node developer/scripts/build-delivery.cjs` 更新网页；`node developer/scripts/test.cjs` 执行21组回归。更新程序不会上传或清除访客浏览器中的个人计划数据。
