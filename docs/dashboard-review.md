# PVM 公开仪表盘改造方案

范围为 GitHub main 的 Streamlit 公开版，基线 cc76ced。保留 11 月的 24 个工厂、业务和收入组合、7 个页面与原数据发布边界。本地含明细的 V2 继续独立使用。参考 [satnaing/shadcn-admin 的 README](https://github.com/satnaing/shadcn-admin/blob/dd3627c59d6fd3bcf1363ca560309341918c0f18/README.md) 和提交 [dd3627c](https://github.com/satnaing/shadcn-admin/tree/dd3627c59d6fd3bcf1363ca560309341918c0f18)。静态阅读及检索覆盖其 267 个跟踪文件的目录和 262 份文本，重点检查下列源码，未运行参考应用的演示登录。

## 设计依据

[依赖与脚本](https://github.com/satnaing/shadcn-admin/blob/dd3627c59d6fd3bcf1363ca560309341918c0f18/package.json) 声明 React 19、TypeScript、Vite、Tailwind CSS 4、Radix、TanStack Router / Table / Query、React Hook Form、Zod、Zustand、Recharts 和 Lucide。README 将其定位为可复用的管理后台示例，并记录了对 RTL 和若干组件的定制。整套引入会增加当前 iframe 的前端构建与发布成本。PVM 用原生控件、CSS 变量、SVG 和按职责拆分的脚本落地适用模式，部署仍用 Python。

|优先级与范围|参考仓库实际实现|PVM 原有问题|本次措施与验收点|
|---|---|---|---|
|P0 数据与权限|[入口](https://github.com/satnaing/shadcn-admin/blob/dd3627c59d6fd3bcf1363ca560309341918c0f18/src/main.tsx) 对查询 401 清状态并跳转，403 不重试。[布局路由](https://github.com/satnaing/shadcn-admin/blob/dd3627c59d6fd3bcf1363ca560309341918c0f18/src/routes/_authenticated/route.tsx) 只挂载布局。[登录表单](https://github.com/satnaing/shadcn-admin/blob/dd3627c59d6fd3bcf1363ca560309341918c0f18/src/features/auth/sign-in/components/user-auth-form.tsx) 模拟登录，角色和令牌为演示值|公开页靠发布时汇总隔离，不能用隐藏菜单替代权限|继续只装载既有汇总快照，不向线上提供原始行、用户名单或导出。若日后开放分角色明细，先实施服务端鉴权和行级访问控制|
|P0 布局|[外壳](https://github.com/satnaing/shadcn-admin/blob/dd3627c59d6fd3bcf1363ca560309341918c0f18/src/components/layout/authenticated-layout.tsx) 包含跳过导航、SidebarInset、容器查询和 Outlet。[主区](https://github.com/satnaing/shadcn-admin/blob/dd3627c59d6fd3bcf1363ca560309341918c0f18/src/components/layout/main.tsx) 支持固定、流式及最大宽度|顶部多标签在手机横滚，图表最小宽度 600px|固定工具栏、桌面折叠侧栏、手机模态抽屉，按内容宽度重排卡片。320px 至桌面无整页横滚|
|P0 主题|[主题上下文](https://github.com/satnaing/shadcn-admin/blob/dd3627c59d6fd3bcf1363ca560309341918c0f18/src/context/theme-provider.tsx) 存偏好、计算实际主题、订阅系统变化。[样式](https://github.com/satnaing/shadcn-admin/blob/dd3627c59d6fd3bcf1363ca560309341918c0f18/src/styles/theme.css) 分背景、边框、图表等语义色|页面和 SVG 分散硬编码浅色|浅色、深色、跟随系统三态，保存偏好，系统变化实时生效。图表、弹窗、地图、表格及焦点同步|
|P1 组件|[基础控件](https://github.com/satnaing/shadcn-admin/blob/dd3627c59d6fd3bcf1363ca560309341918c0f18/src/components/ui/button.tsx) 复用变体，[仪表盘](https://github.com/satnaing/shadcn-admin/blob/dd3627c59d6fd3bcf1363ca560309341918c0f18/src/features/dashboard/index.tsx) 组合 Header、Main、Card、Tabs|页面头、卡片、按钮及多种排序逻辑交织|统一导航配置、面板、分段按钮、指标卡、空态、格式化与图标。跨页保持全局范围|
|P1 导航与路由|[导航数据](https://github.com/satnaing/shadcn-admin/blob/dd3627c59d6fd3bcf1363ca560309341918c0f18/src/components/layout/data/sidebar-data.ts) 驱动 [NavGroup](https://github.com/satnaing/shadcn-admin/blob/dd3627c59d6fd3bcf1363ca560309341918c0f18/src/components/layout/nav-group.tsx)；[侧栏](https://github.com/satnaing/shadcn-admin/blob/dd3627c59d6fd3bcf1363ca560309341918c0f18/src/components/ui/sidebar.tsx) 分开管理桌面、移动端。命令面板复用导航项|纯数字页签，没有快捷查找或明确当前位置|稳定页面标识、当前项高亮、Ctrl/⌘ K 搜索、Ctrl/⌘ B 收折、Esc 关闭。会话内恢复有效页面及筛选。iframe 不改写 Streamlit 外层 URL|
|P1 表格|[任务表](https://github.com/satnaing/shadcn-admin/blob/dd3627c59d6fd3bcf1363ca560309341918c0f18/src/features/tasks/components/tasks-table.tsx) 组合列、排序、分页、分面及工具栏；[URL 状态](https://github.com/satnaing/shadcn-admin/blob/dd3627c59d6fd3bcf1363ca560309341918c0f18/src/hooks/use-table-url-state.ts) 对筛选变化重置页码|汇总表只能按固定指标排序|按列数值排序、分组检索、可选列、分页和空结果重置。手机仅表格内部滚动，名称列固定，隐藏列不保留隐式排序|
|P1 表单|[表单控件](https://github.com/satnaing/shadcn-admin/blob/dd3627c59d6fd3bcf1363ca560309341918c0f18/src/components/ui/form.tsx) 连接标签、错误、描述；[路由搜索校验](https://github.com/satnaing/shadcn-admin/blob/dd3627c59d6fd3bcf1363ca560309341918c0f18/src/routes/_authenticated/tasks/index.tsx) 通过 Zod 约束参数|下拉控件缺少稳定可见的上下文，切换页面有无效操作|原生选项白名单、可访问标签、选择即生效、明确重置范围。转调理仅开放工厂选择，无写入型表单|
|P1 图表|[概览](https://github.com/satnaing/shadcn-admin/blob/dd3627c59d6fd3bcf1363ca560309341918c0f18/src/features/dashboard/components/overview.tsx) 和 [分析图](https://github.com/satnaing/shadcn-admin/blob/dd3627c59d6fd3bcf1363ca560309341918c0f18/src/features/dashboard/components/analytics-chart.tsx) 使用 ResponsiveContainer，数据为示例|原排名按收入时趋势显示净重，缺少触摸提示。排名和图表使用了相反的指标索引|单一指标控制趋势与排名，双轴和单位随选择变化。支持触摸和键盘查日、地图区域选择、PVM 两个真实对比区间。未单列不补零|
|P2 工程与性能|[目录](https://github.com/satnaing/shadcn-admin/blob/dd3627c59d6fd3bcf1363ca560309341918c0f18/src/main.tsx) 将 routes、context、features、components、hooks、lib、stores、styles 分工；[CI](https://github.com/satnaing/shadcn-admin/blob/dd3627c59d6fd3bcf1363ca560309341918c0f18/.github/workflows/ci.yml) 包含检查、浏览器测试和构建|原 analytics.html 集中拼接脚本，每次地图刷新重复投影，初次渲染解析所有坐标|按外壳、样式、表格、图表、地图、页面状态拆分。Python 按资源版本缓存，首次进入地图才解析地理数据并缓存路径。保留可重复的浏览器回归测试|

## 验收与回退

以同一份 analytics.json.gz 为基准，逐组合核对收入、净重、均价、客户数和 SKU 数。测试关注暗色、系统主题切换、窄屏、页面恢复、筛选重置、表格空态、地图下钻及汇总数据边界。时间口径固定为 2026 年 11 月，不引入随机数、下载入口或未提供的同比数据。发布用同一 main 分支和 streamlit_app.py。若出现回归，用 git revert 回退界面提交，保留数据快照。


### 本地验证结果

- Edge 无头浏览器通过 Streamlit 实际 iframe 运行 tests/dashboard.cjs。24 个组合共 120 个 KPI 显示值与发布快照按相同精度一致。每组另核对首个可见交易日的收入与净重提示。这里核验展示层，未重新审计源 Excel。
- 320、390、768、1024、1440 像素下逐页检查，共 35 次页面宽度断言通过。宽表和瀑布图在容器内横滑。此项为浏览器视口模拟，未覆盖手机真机。
- 覆盖导航折叠、搜索与切页、主题跟随及保存、刷新恢复、表格检索与清空、排序和隐藏列、辽宁下钻、流向、区域 PVM、对比期切换和趋势键盘提示。未捕获页面脚本异常。
- 地图压缩包仍随页面传输。优化范围为延后解压、解析以及复用已投影路径，未测算网络加速比例。Python 缓存以输入文件修改时间为键。浏览器若禁用本地存储，仍能操作页面，偏好无法跨刷新保存。
