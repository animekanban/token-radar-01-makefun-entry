# token-radar-01 参赛交接说明

## 1. 比赛与目标
- Bounty slug: `token-radar-01`
- 页面: https://make.fun/bounty/token-radar-01
- Kit: https://make.fun/c/token-radar-01/kit
- 截止: `2026-12-14T10:00:00Z`；final 阶段 `2026-12-14T10:10:00Z` 至 `2026-12-14T22:10:00Z`。
- 目标：Node 22 离线程序读取冻结 DefiLlama 快照，生成静态仪表盘、按隐含价值排序的 pre-token 协议榜单、农场步骤、截图和 dossier。
- 不是交易机器人；不预测发币、价格或资格；不联网补抓项目信息。

## 2. 本地位置
- Entry: `/home/user/Doubao/chats/38457173206899202/makefun-token-radar/entry`
- Kit: `/home/user/Doubao/chats/38457173206899202/makefun-token-radar/kit/token-radar-01-kit`
- 提交包: `dist-bundle/token-radar-01-submission.tar.gz`

## 3. 已实现的源码与产物
- `main.ts`：读取快照、生成 board/data/dashboard 副本、截图副本、dossier。
- `lib/model.ts`：估值模型、排名、watchlist 覆盖、农场步骤、快照校验、board 合规检查。
- `dashboard/app.js` / `app.css` / `index.html`：离线静态页面，搜索、类别筛选、pre-token/live 切换、排序、详情抽屉和模型拆解。
- `vendor/makefun-board.ts`：kit 自带 dossier 库，应保持与 scorer 同版。
- `out/board.json`：200 行榜单。
- `out/data.js`：仪表盘数据集。
- `out/dashboard/`：生成后的页面副本。
- `out/screenshots/`：三张当前页面截图。
- `out/dossier.json`：由 `buildDossier` 生成。
- `docs/CHECKLIST.md`：提交前检查清单。

## 4. 已通过的本地校验
- 榜单：200 行；40 个 watchlist slug 全覆盖；rank 1..200 连续；隐含价值降序。
- 农场步骤：每行 6 步；每步 trim 后 20–600 字符。
- 页面：3 个文件，30,748 字节；无 http/https、fetch、XMLHttpRequest、WebSocket、动态导入等网络调用。
- 截图：三张 PNG，1440×900；1-board 197,947 字节；2-detail 358,736 字节；3-filtered 189,721 字节。
- Dossier：1,027,300 字节；文本 31,012 字节。
- 两次独立运行目录 `diff -r` 一致，输出字节确定性已验证。

## 5. 模型要点
- `MODEL_VERSION = radar-2`。
- TVL 使用 log10 规模分，避免超大 TVL 独榜。
- 增长截断到模型边界；缺失增长按中性零。
- 成熟度按列出年龄计算；缺失年龄使用默认天数。
- 链广度乘数按协议链数量计算。
- 排名只由快照字段和透明模型函数产生；没有硬编码协议名单。
- Live-token 协议单独展示市场市值，不混入 pre-token 排名。

## 6. 规则硬约束（复核时必须保留）
- Dashboard 离线渲染；页面文件不得含网络地址或动态网络导入。
- `board.json`：100–4000 行；slug 必须来自快照；rank 连续；隐含价值不降序；watchlist 全覆盖。
- `farm_steps`：3–12 步；每步 20–600 字符。
- 截图：3–4 张；PNG/JPEG；≤512 KiB；长边 ≤1440；短边 ≥800。
- Dossier：≤1.5 MiB；文本 ≤65,536 UTF-8 bytes；必须由当前 dashboard 与截图重建并与库生成结果一致。
- 程序在无网络新容器运行两次，两次输出必须字节一致。
- 仓库须在比赛开赛之后创建；保留 OSI 许可证（当前 MIT LICENSE）。
- AI 代理会话记录必须随提交打包；不要伪造 transcript。
- Solana 钱包签名、最终赏金提交由用户本人完成；私钥/助记词/API key 不得进入对话、仓库或提交包。

## 7. 复现命令
在 `entry/` 目录：

```bash
rm -rf out
MAKEFUN_OUTPUT_DIR=out node main.ts --input ../kit/token-radar-01-kit/input/snapshot.json
```

确定性复核：

```bash
rm -rf verify-a verify-b
MAKEFUN_OUTPUT_DIR=verify-a node main.ts --input ../kit/token-radar-01-kit/input/snapshot.json
MAKEFUN_OUTPUT_DIR=verify-b node main.ts --input ../kit/token-radar-01-kit/input/snapshot.json
diff -r verify-a verify-b
```

## 8. 剩余待办（需要用户授权/凭证）
1. GitHub 空仓库创建；建议名称 `token-radar-01-makefun-entry`。
2. 将源码、产物、LICENSE、检查清单提交到该仓库；不要提交临时验证目录。
3. 核对 AI 会话记录满足 transcript gate；随提交上传。
4. 确认仓库创建时间晚于开赛时间、许可证保留。
5. Solana 钱包链接与签名、最终赏金提交由用户完成。

## 9. 安全边界
- 不要生成、复制、邮件发送或提交 SSH 私钥。
- 不要在对话中粘贴长期 GitHub token；如必须 HTTPS 推送，优先在用户本机完成。
- 不替用户签名、付款、领奖或提交赏金条目。
