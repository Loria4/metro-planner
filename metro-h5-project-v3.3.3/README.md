# 地铁购票规划 H5

双击本文件旁边的 **index.html** 即可打开工具并生成预测。无需寻找子目录或安装软件。请保留 assets 文件夹与 index.html 在同一目录。

| 文件 | 用途 |
| --- | --- |
| index.html | 日常运行入口 |
| assets/ | 程序资源，不需要逐个打开 |
| developer/ | 完整源码、测试和技术文档，日常无需打开 |
| .github/ | GitHub Pages 自动发布配置，默认隐藏 |

本地文件模式使用相同算法在页面内计算，大计划可能暂时阻塞界面；线上访问优先使用后台线程。数据保存在当前浏览器，不同路径、域名或设备的数据可能不共享。

上传 GitHub 时，将本目录内全部内容上传到仓库根目录，保留隐藏的 .github 文件夹。不要只上传 ZIP，也不要再套一层目录。仓库 Settings → Pages → Source 选择 GitHub Actions，在 Actions 中运行 Deploy H5 to GitHub Pages。默认支持 main/master 分支，发布内容仅包含 index.html 和 assets。

开发源码位于 developer/dist。修改后，在本项目根目录执行 `node developer/scripts/build-delivery.cjs` 重新生成运行文件。使用 `node developer/scripts/test.cjs` 运行完整回归；使用 `node developer/scripts/build-delivery.cjs --check` 检查运行文件与源码是否一致。详细交付检查见 developer/DELIVERY-CHECK.md。
