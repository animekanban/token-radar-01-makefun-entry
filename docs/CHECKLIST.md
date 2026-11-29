# Token Radar 提交前检查

## 已满足
- Node 22.18+：本机为 Node 22.23。
- 输入：只读取冻结的 snapshot.json，运行时不访问网络。
- 输出：board.json、data.js、dashboard/、screenshots/、dossier.json。
- 榜单：40 个 watchlist slug 全部覆盖；178 行（40 watchlist + 138 早期）；rank 连续；隐含价值降序。
- 模型 radar-3：隐含价值为美元估值（TVL × 30% 发行倍数，规模报酬递减指数 0.6；增长非对称，负增长惩罚为正增长奖励的两倍；成熟度 0.8–1.0；链覆盖系数）；常数与拆解在页面展示；页面重算与 board.json 逐行一致。
- 分类：早期行执行与 watchlist 相同的排除规则（桥接、流动质押/再质押、再质押 BTC、CEX、包装/质押名称、交易所前缀），178 行中 0 行违规。
- 农场计划：每行 6 步；每步 20–600 字符；含钱包隔离、周度动作、持有期、记录和退出复核。
- 确定性：两次运行的 board.json 与 dossier.json 哈希一致。
- 截图：榜单、详情抽屉、筛选视图各一张。
- 页面：离线静态资源；支持搜索、类别筛选、预代币/已上线切换、排序和详情模型拆解。

## 提交前仍需用户确认
- GitHub 仓库已创建：`https://github.com/animekanban/token-radar-01-makefun-entry`；源码与代理会话记录需按官方要求公开。
- Solana 钱包只由用户自己保管；私钥、助记词、API key 不进入仓库或对话。
- 最终钱包签名、赏金条目提交、领奖操作由用户确认后完成。

## 本地复现
```bash
node main.ts --input ../kit/token-radar-01-kit/input/snapshot.json --output out
```
