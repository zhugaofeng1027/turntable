# 转盘

一个用 Canvas 绘制的离线转盘。转盘、权重、设置和不放回轮次保存在当前浏览器的本地存储中。

```sh
npm ci
npm run dev
```

`npm run build` 生成可部署的 `dist/`。运行 `npm run preview` 后，打开终端显示的 `/turntable/` 地址即可验证正式构建、Service Worker 和离线启动。

运行 `npm run deploy` 会自动构建 `dist/` 并发布到 `gh-pages` 分支，GitHub Pages（Source: `gh-pages` / `/`）会自动上线。

在 iPhone 上用 Safari 打开部署后的页面，通过系统分享菜单选择「添加到主屏幕」。从主屏幕图标联网打开一次，让应用完成离线缓存，再关闭网络验证能否启动。
