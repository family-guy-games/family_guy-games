V5 横旗冲锋接入验证

运行时素材为用户在评论 `01a2c56c-be7d-7cc1-bdb4-7eb987b6a0c0` 批准的 `../rush-v5/rush-left-trimmed.png`，原样复制到 `games/lengmian-junman/levels/upside-down-street/art/love-chick-rush.png`。SHA-256：`700323a346b5091e2793ef5e991643a16df6ae2aea8f088edbf51c052524ac37`。

在仓库根目录运行 `node tmp/imagegen/XIONGJI-139/v5-integration/verify.mjs`，检查左右冲锋、摇旗、收招、Toy 子路径及离线手机竖屏；截图和 `verification.json` 生成在本目录。先在游戏目录完成 `npm run build` 和 `npm run preview -- upside-down-street`。

本机系统 Chrome 的独立进程 srcdoc 沙盒存在测试初始化竞态：游戏初始化时读取的 `touch` 为 false，但随后 `navigator.maxTouchPoints` 为 1；`addInitScript` 的图片解码门禁也可能晚于游戏执行。独立复现与截图均已确认。`browser-compat.mjs` 只为 Playwright 增加 `--disable-site-isolation-trials`，保持 iframe 的 HTML sandbox 和真实键盘、触摸输入，不修改游戏或替代断言。

完整回归的本机复现命令（仓库根目录）：

```sh
verification_preload="$PWD/tmp/imagegen/XIONGJI-139/v5-integration/browser-compat.mjs"
NODE_OPTIONS="--import=$verification_preload" npm --prefix games/lengmian-junman test
```

实际测试结论和游戏截图见本任务评论附件。生成的日志、截图和试玩 HTML 不进入代码提交。
