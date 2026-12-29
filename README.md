# CubePace · 魔方节拍

纯前端速拧计时器。三阶练习支持专业打乱、打乱预览、键盘与触屏计时、15 秒观察、训练分组、成绩改判、最佳单次、ao5／ao12、中英界面和本地备份。

## 开发

使用 Node.js 22.12+（22 LTS）或 24+。

```sh
npm ci
npm run dev
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

部署 `dist/` 即可。本地成绩存在当前浏览器的 IndexedDB 中，切换站点地址、浏览器或设备时可以使用设置里的备份导入导出迁移。

## 代码结构

- `src/app/` 放应用入口、弹窗和界面文案。各页面共用 `layout/AppLayout` 的页头、宽度和留白。页面内的双栏等排列由各页面负责，列表滚动等控件行为由功能组件负责。
- `src/features/timer/` 放输入处理、计时状态和观察规则。
- `src/features/solves/` 放成绩列表、统计和本地数据。备份带格式及版本标识，按 ID 去重。
- `src/features/scramble/` 放打乱预览。打乱和可视化使用 cubing.js。

速拧流程参考 csTimer，计时界面与业务代码独立实现。
