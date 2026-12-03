# GitHub Pages 部署（旧源码结构参考）

**3.3.3 交付结构以最外层 README.md 为准。** 上传的是最外层 index.html、assets、developer 和 .github；最外层工作流会校验并发布 index.html 与 assets。不要只上传本 developer 目录。下文为旧版独立源码结构说明，仅供维护原始 dist/ 项目时参考。

这是纯静态 H5，运行资产全部在 dist/；不需要 npm install、后端服务、API密钥或 Sites 账号。推荐通过 HTTPS/HTTP 访问；3.3.2起也支持双击 dist/index.html，在页面内执行预测。网页部署优先使用后台线程，本地计算可能暂时阻塞界面。

1. 将解压后的 metro-h5-project 文件夹内全部内容上传到仓库根目录，包含 .github/workflows/pages.yml（不要再套一层文件夹，也不要只上传ZIP）。默认分支使用 main 或 master；其他名称请修改工作流的 branches。
2. 在仓库 Settings → Pages → Build and deployment → Source 选择 GitHub Actions。允许 Actions 执行，确认 github-pages 环境允许当前发布分支。
3. 推送代码，或从 Actions 运行 Deploy H5 to GitHub Pages。工作流检查通过后将 dist 发布为 Pages 网站。
4. 使用 Pages 提供的 https://用户名.github.io/仓库名/ 网址访问。仅查看 GitHub 源码文件不会运行页面。

CSS、JS和计算线程均使用相对路径，支持仓库子路径。各访客在自己的浏览器里保存独立计划，不会读到你的本地计划；不同设备和域名不共享数据。页面无需登录，GitHub Pages是否可见取决于仓库/Pages设置。

已做本地仓库子路径模拟验证；尚未在用户自己的 GitHub 仓库实际发布，因为当前未提供目标仓库。GitHub说明：https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages
