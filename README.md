# 小勇者的冒险手账

给小学生的手绘风工作台（同时支持 **Web 网页版** 与 **微信小程序手机 / iPad 双端响应式版**）：黄色、绿色、白色配色，塞尔达式的冒险任务感 + 宝可梦式的小搭档陪伴。

Web 版继续保持零依赖（只有 Node.js 18+，无需 `npm install`）；小程序版复用同一套共享核心逻辑，接入微信云开发（CloudBase）实现查词、英音发音、豆瓣图书代理及手机/iPad 自动云同步。

## 一、怎么打开

### 1. 微信小程序版（手机 & iPad 双端适配）

- 支持 **iPhone / Android 手机** 与 **iPad 横竖屏 / 分屏**（`app.json` 已开启 `"resizable": true`，全部采用逻辑 `px` 断点响应式布局，避免 `rpx` 在 iPad 上过度放大）：
  - **iPad 宽屏（≥ 740px）**：顶部 6 模块手账页签、今日作业左右双栏、中/英文双书架并排、存折双栏、单词 2–3 列、卡册 4–5 列。
  - **手机竖屏（< 740px）**：底部 6 宫格单手触控底栏、单栏流式卡片、阅读中/英书架切换、卡册 3 列。
- **使用微信开发者工具打开本项目根目录**（`project.config.json` 已配置 `miniprogramRoot: "miniprogram/"` 和 `cloudfunctionRoot: "cloudfunctions/"`）：
  1. 在 `project.config.json` 中将 `appid` 改为你在 [微信公众平台](https://mp.weixin.qq.com/) 申请的小程序 AppID。
  2. 在微信开发者工具中开通 **云开发（CloudBase）**，如需显式指定环境 ID，填到 `miniprogram/services/config.js` 的 `cloudEnvId`（留空时自动使用默认云环境）。
  3. 分别右键 `cloudfunctions/adventure-api` 和 `cloudfunctions/adventure-sync`，选择「上传并部署：云端安装依赖」。
  4. 点击「预览」或「上传 → 设为体验版」，即可在手机和 iPad 微信里免审核长期使用。
- **跨设备云同步**：
  - 默认按当前微信账号（`OPENID`）自动同步，同一微信号在手机和 iPad 上会自动合并最新记录。
  - 如果家长手机与孩子 iPad 登录了不同微信号，可在右上角「存档与云同步」里填写相同的 6 位以上**家庭同步码**，即可共享同一本手账。
  - 与 Web 版导出的 `adventure-log-v1` JSON 存档 100% 互通，支持微信聊天选文件导入、转发文件导出及剪贴板 JSON 粘贴。

### 2. Web 网页版

**方法 A：在线链接**

在线版支持 iPad Safari「分享 → 添加到主屏幕」全屏使用。

**方法 B：在局域网里自己跑（零依赖）**

```bash
cd luca-adventure-log
node server.js
```

看到 `小勇者的冒险手账已启动：http://localhost:8899` 即启动成功（同时已对局域网开放）。端口可用环境变量改：`PORT=9000 node server.js`，运行时用 `HOST=127.0.0.1` 可只限本机访问。

## 二、六个模块与首页小工具

1. **今日作业（Daily Quests）**：5 项默认任务、自定义任务（普通 / 口算 / 默写）、跨天自动归档、支持向前回看 30 天与提前安排未来 14 天、顶部迷你秒表计时器。
2. **本周单词（Word Dex）**：自动拉取有道英音音标与中文释义 + Free Dictionary 英英释义 + 真人英音播报 + 手动修订 + 按周归档。
3. **阅读手账（Reading Map）**：中/英文双书架、豆瓣读书搜索与封面、按页数估算或准确字数统计、年度读完本数与累计万字。
4. **奖励存折（Time Vault）**：作业 +1、口算/默写全对 +5、考试 ≥95 分 +10 / <95 分 −5、消费时间、每周一自动结转上周余额、完整流水撤销。
5. **备忘录（Memo Board）**：周一至周日固定课程安排、「今天」高亮提醒、增删改与恢复默认。
6. **勇气卡册（Card Album）**：20 张原创手绘塞尔达风卡片（传说 3 / 稀有 7 / 普通 10）、完成作业自动翻牌抽卡与彩虹屁、未拥有卡片 3 倍权重。

## 三、项目架构与维护脚本

```
luca-adventure-log/
├─ packages/
│  └─ core/                     Web、小程序与云函数共享核心层（零依赖）
│     ├─ constants.js           常量、预设任务/备忘、20 张卡池数据与图标定义
│     ├─ date.js                日期滚动、周计算、相对日期标签
│     ├─ format.js              格式化与豆瓣封面 URL 提取
│     ├─ state.js               状态归一化、跨天归档、存折结算、抽卡、双端云合并
│     ├─ validation.js          表单校验规则
│     ├─ proxy-logic.js         有道词典 / Free Dictionary / 豆瓣读书共享代理逻辑
│     └─ index.js               核心聚合入口
├─ server.js                    零依赖 Web 本地服务（复用 packages/core/proxy-logic.js）
├─ public/                      Web 静态前端（直接加载 /core/*.js，零构建步骤）
├─ miniprogram/                 原生微信小程序（手机 + iPad 响应式，总资源 < 400 KB）
│  ├─ app.js / app.json / app.wxss
│  ├─ core/                     由 scripts/sync-mp-core.mjs 同步的共享逻辑
│  ├─ services/                 云开发存储同步、API 代理、音频缓存
│  ├─ components/               6 个模块组件 + 统一弹窗组件
│  ├─ pages/index/              自适应主壳页面（自动避让胶囊、iPad 顶栏 / 手机底栏）
│  └─ assets/                   由 scripts/generate-mp-assets.mjs 预生成的轻量 PNG 资源
├─ cloudfunctions/
│  ├─ adventure-api/            CloudBase 云函数：查词、英音 Base64、豆瓣搜索/详情/封面
│  └─ adventure-sync/           CloudBase 云函数：基于云数据库的跨端冲突合并同步
├─ scripts/
│  ├─ sync-mp-core.mjs          同步 packages/core/ 到 miniprogram/ 和 cloudfunctions/
│  └─ generate-mp-assets.mjs    重新生成小程序 PNG 卡片与图标资产
├─ tests/                       Node 内置测试套件（node --test）
└─ project.config.json          微信开发者工具项目配置
```

修改 `packages/core/` 后运行同步与测试：

```bash
npm run build:mp   # 同步共享核心代码并重新生成小程序轻量资源
npm test           # 运行核心逻辑与 Web 服务测试
```
