# 目录职责

页面按角色和场景组织，services 集中访问数据，domain 保存可验证的业务规则。云端重新验证权限。

| 路径 | 职责 |
| --- | --- |
| miniprogram/pages/entry | 身份识别、角色入口 |
| miniprogram/pages/teacher | 老师工作台、课程、审核与学生管理 |
| miniprogram/pages/parent | 本周填写、历史、账号信息 |
| miniprogram/components | 共用展示与表单 |
| miniprogram/services | 页面数据访问入口、请求结果与错误 |
| miniprogram/domain | 在校、生成类型、状态规则 |
| cloudfunctions/weeklyFeedback/modules | 云端身份、学生、周次、课程、导入、报告、提醒模块 |
| tests/domain | 规则验证 |
| tests/permissions | 身份、绑定与课程范围隔离验证 |
| docs/requirements | 产品范围 |
| docs/architecture | 目录、数据、权限、流程 |
| docs/acceptance | 业务场景与预期 |
| docs/superpowers/specs | 经确认的设计 |
| docs/superpowers/plans | 后续分模块实施计划 |

新目录用 .gitkeep 保留，仅有占位，无页面注册、依赖、云资源或运行入口。详细页面和模块文件在各阶段实施计划中确定。

现有 app、首页、餐表页面、mealStore、初始化 example、quickstartFunctions 和公共组件保留为旧原型。新 MVP 尚未接管启动页。后续身份模块交付时接管入口，再单独安排旧原型清理。
