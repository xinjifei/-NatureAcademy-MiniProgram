# 身份与基础资料实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 一个班级完成身份识别、家长绑定审批、学生档案及课程授权，并由服务端拒绝越权请求。

**Architecture:** 原生页面通过 services 访问 weeklyFeedback 云函数，模块分别处理身份、申请、学生和课程；repository 封装云数据库读写与事务。纯规则可单元验证，真实身份和数据库并发需要云端验收。

**Tech Stack:** 原生微信小程序、CommonJS JavaScript、微信云开发、wx-server-sdk、Node.js 内置 node:test/assert。实际 SDK 版本与运行时在任务一核验并锁定，不复制旧示例依赖。

## Global Constraints

- “一期每个孩子仅有一个有效家长账号，同一家长可绑定多个孩子。”
- “家长填写本人姓名、孩子姓名申请绑定。班主任核实后选择确切学生档案批准，姓名不会自动产生绑定。”
- “首位班主任由部署者在云端核对身份后指定。”
- “其他老师申请后由班主任批准，并分配课程和学生范围。”
- “账号停用、绑定撤销对后续请求立即生效。”
- 本计划仅描述未来实施，当前不得据此启动业务编码、部署、创建云资源。
- 用配置提供环境和班级信息，不写真实账号、孩子姓名、云环境 ID 或凭据。
- 旧餐表原型保留；实施阶段才接管启动入口。
- 中文界面、中文提交信息。使用虚构数据测试。
- 权限校验在服务端执行，不相信客户端角色或操作者 ID。

## 前提与执行顺序

任务一至五依次完成，各自交付可测试的后端能力；任务六接入页面；任务七执行云端验收。失败场景未通过前不进入依赖该能力的任务。

实施前需具备开发云环境、可用微信开发者工具和用于真机验证的账号。缺少环境时仍可验证纯逻辑，但不得宣称真实权限隔离验收通过。部署及初始班主任授权在用户明确进入实现并同意对应环境操作后执行。

## 文件地图

| 路径 | 责任 |
| --- | --- |
| cloudfunctions/weeklyFeedback/index.js | 从可信上下文取身份，白名单分发动作 |
| cloudfunctions/weeklyFeedback/package.json、package-lock.json | 独立云函数依赖 |
| cloudfunctions/weeklyFeedback/lib/errors.js | 结构化业务错误 |
| cloudfunctions/weeklyFeedback/lib/validation.js | 统一输入长度和类型校验 |
| cloudfunctions/weeklyFeedback/lib/repository.js | 云数据库、唯一键、事务和版本检查 |
| cloudfunctions/weeklyFeedback/modules/identity.js | 获取会话、创建用户、停用账号 |
| cloudfunctions/weeklyFeedback/modules/applications.js | 提交、查询、审核申请与撤销绑定 |
| cloudfunctions/weeklyFeedback/modules/students.js | 学生档案与别名 |
| cloudfunctions/weeklyFeedback/modules/courses.js | 课程与授权范围 |
| miniprogram/domain/access.js | 无微信依赖的权限判断规则 |
| miniprogram/services/api.js、identity.js、students.js、courses.js | 云函数调用和页面领域接口 |
| miniprogram/config/local.example.json、local.json；根 .gitignore | 本机环境字段模板、实际配置及忽略规则 |
| miniprogram/pages/entry/index.* | 会话恢复、申请与状态 |
| miniprogram/pages/teacher/index.*、applications/index.*、students/index.*、courses/index.* | 教师入口及管理页面 |
| miniprogram/pages/parent/index.* | 绑定孩子与账号信息 |
| tests/helpers/memory-repository.js | 按正式 repository 契约模拟事务，用于规则测试 |
| tests/domain/access.test.js | 纯权限规则测试 |
| tests/permissions/identity.test.js、applications.test.js、students.test.js、courses.test.js | 云端模块测试 |
| tests/services/api.test.js | 请求与错误处理 |
| docs/architecture.md | 配置和初始化操作说明，不含真实值 |
| docs/acceptance.md | 云端真机验收步骤与实际结果 |

`index.*` 和各页面的 `index.*` 指明确的 `index.js/index.json/index.wxml/index.wxss` 四个文件，实际创建时均纳入对应任务。不新增框架或独立 HTTP 服务。

## 统一契约

字段标识：角色 `headTeacher/teacher/parent`；账号状态 `active/disabled`；申请类型 `teacher/parentBinding`；申请状态 `pending/approved/rejected`；绑定状态 `active/revoked`。

每个模块导出工厂 `createXService({ repository, now })`；服务方法首参数为服务端 `actor`，由身份模块根据可信微信身份读取，禁止从 event.actor 构造。业务失败抛出带 code 的错误，由入口转换为失败响应。

请求与响应形状：

```js
// 请求：action 是下文白名单，payload 只含业务参数。
{ action: "identity.session", payload: {} }
// 成功：
{ ok: true, data: { user: { id, name, roles, status }, classId, bindings: [] } }
// 失败：
{ ok: false, error: { code: "FORBIDDEN", message: "无权执行此操作" } }
```

错误码固定为 `VALIDATION/UNAUTHENTICATED/FORBIDDEN/NOT_FOUND/CONFLICT/DISABLED/INTERNAL`。网络异常归客户端 `NETWORK`。未知错误不将堆栈或内部数据库详情发给客户端。

repository 提供 `get(collection,id)`、`query(collection,filters,{limit,cursor})`、`create(collection,id,value)`、`update(collection,id,patch,expectedVersion)` 和 `transaction(async tx => result)`。create 同 ID 冲突失败；update 版本不一致失败；事务中的读取和写入全成功或全回滚。列表以 ID 稳定排序，limit 上限 50，返回 `{items,nextCursor}`。

## 任务一：可信会话与验证基础

**文件：** 创建文件地图中的 index.js、package 文件、lib 三文件、modules/identity.js、domain/access.js、memory-repository.js、access.test.js、identity.test.js、architecture.md。

**输入：** 云端可信 OPENID、配置中的 CLASS_ID。**输出：** `identity.session`，以及 `createIdentityService({repository,now}).getSession({openid,classId})`。

- [ ] 编写下列规则测试及身份模块测试：同 OPENID 重试与并发只建一个用户；event.payload.roles 无效；disabled 返回 DISABLED；缺配置拒绝启动服务。
- [ ] 执行 `node --test tests/domain/access.test.js tests/permissions/identity.test.js`，确认由于实现缺失失败。
- [ ] 核验官方 SDK/运行时兼容性，锁定依赖。实现身份模块，以身份摘要作为用户唯一文档 ID，新用户 roles=[]；会话只返回自身数据，不返回 OPENID 或全班学生。
- [ ] 实现入口白名单和结构化错误；session 是唯一不要求已有角色的业务入口。环境缺失显示配置错误，不回退到默认老师账号。
- [ ] 实现事务内存仓库，并使相同契约供后续模块测试复用。记录真实云端事务与索引的差异。
- [ ] 重跑测试；检查不能在前端修改角色获得授权。提交“功能：建立可信身份与会话入口”。

规则测试的最小内容：

```js
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { canManageClass } = require("../../miniprogram/domain/access");
test("仅有效班主任可管理同班资料", () => {
  assert.equal(canManageClass({roles:["teacher"],status:"active",classId:"a"},"a"), false);
  assert.equal(canManageClass({roles:["headTeacher"],status:"active",classId:"a"},"b"), false);
  assert.equal(canManageClass({roles:["headTeacher"],status:"active",classId:"a"},"a"), true);
});
```

对应最小规则：

```js
function canManageClass(actor, classId) {
  return Boolean(actor && actor.status === "active" &&
    actor.classId === classId && actor.roles.includes("headTeacher"));
}
```

identity 服务需调用 repository.transaction，先读稳定 ID，存在则返回，不存在才 create，冲突后重新读取。now 返回服务端 ISO 时间；持久用户 version 从 1 开始。

## 任务二：学生档案与稳定关联

**文件：** 创建 modules/students.js、students.test.js。依赖任务一的 actor、仓库、错误与 canManageClass。

**接口：** `students.list({cursor,limit})`、`students.create({name,aliases})`、`students.update({studentId,name,aliases,status,version})`。工厂 `createStudentsService` 对应 `list/create/update(actor,payload)`。

- [ ] 编写测试：非班主任列全班失败；同名可建但返回 duplicateName=true；更名不变 ID；停用保留档案；空名和重复别名经规范化处理。
- [ ] 执行 `node --test tests/permissions/students.test.js`，确认新测试失败。
- [ ] 实现列表分页、增改与版本检查。姓名 trim 后非空且最多 50 字，别名最多 10 个且每个 50 字，去空、去重，过滤与正式姓名相同的别名。重名提示但不自动合并。
- [ ] 保存文档形状 `{id,classId,name,aliases,status,version,createdAt,updatedAt}`；仅 active/disabled，不提供物理删除。所有查询由 actor.classId 限定。
- [ ] 执行全部现有 tests/domain 与 tests/permissions 测试，确认更名和停用不影响绑定 ID。提交“功能：建立学生档案与别名管理”。

## 任务三：申请、审批和绑定

**文件：** 创建 modules/applications.js、applications.test.js；扩展 repository 事务和身份会话绑定查询。

**接口：**
- `applications.submit({type,name,childName?,requestId})`、`applications.mine({cursor,limit})`。
- `applications.list({status,cursor,limit})`：仅班主任。
- `applications.review({applicationId,decision,studentId?,reason?,version})`：decision=approve/reject。
- `bindings.revoke({studentId,version})`：仅班主任。
- 工厂 `createApplicationsService` 对应 submit/mine/list/review/revoke(actor,payload)。

- [ ] 编写测试：家长只看到自己申请；未审批不产生绑定；重名不自动绑定；拒绝后可重提；审批失败回滚；重复审批不重复授权；并发不同家长争同学生只有一个成功。
- [ ] 执行 `node --test tests/permissions/applications.test.js`，确认新测试失败。
- [ ] 实现输入校验，申请类型仅允许 teacher/parentBinding；姓名上限 50 字，原因上限 200 字；家长申请 childName 必填，不接受客户端赋予学生 ID。
- [ ] 以“申请人 + 类型 + 待核实孩子姓名”定位唯一待审批申请，requestId 绑定请求内容；重复请求同内容返回原结果，不同内容复用 requestId 报 CONFLICT。拒绝后新申请使用新 requestId。
- [ ] 审批事务：检查班主任同班、申请 pending 和 version；家长批准检查同班有效学生及无其它有效绑定，再写绑定、用户 parent 角色、申请结果、审计。老师批准只授予 teacher，不授予 headTeacher。
- [ ] 绑定文档 ID 采用 studentId，保存 parentId/status/version；撤销后保留记录，重绑更新同文档。审批幂等返回原结果，已处理为另一决策时报 CONFLICT。
- [ ] 撤销与后续授权检查读取最新绑定；角色 parent 本身不代表能访问任何孩子。重跑全部规则测试，提交“功能：实现申请审核与家长绑定”。

## 任务四：老师账号管理与初始授权

**文件：** 扩展 modules/identity.js、identity.test.js、architecture.md。

**接口：** `identity.teachers({cursor,limit})`、`identity.setTeacherStatus({userId,status,version})`，仅班主任、同班任课老师。服务方法 listTeachers/setTeacherStatus(actor,payload)。

- [ ] 编写测试：未授权不能列老师或停用；停用后旧会话不能发业务请求；客户端不能授予班主任；不能通过该接口停用班主任。
- [ ] 执行 identity.test.js 确认失败。
- [ ] 实现每次请求重读有效账号；只允许停用/恢复同班普通任课老师，写 audit_logs。恢复不自动增加课程范围。
- [ ] 在 architecture.md 写操作步骤：创建开发集合与索引、配置班级、用户先正常识别、部署者在云端核对后指定首位班主任并记审计、验证其他用户仍无权。不创建公开初始化接口，不提交真实身份。
- [ ] 回归全部权限测试，提交“功能：建立老师账号管理与初始化约束”。

## 任务五：课程与学生范围授权

**文件：** 创建 modules/courses.js、courses.test.js。

**接口：** `courses.list({cursor,limit})`、`courses.create({name})`、`courses.update({courseId,name,status,version})`、`courses.assign({courseId,teacherId,studentIds,version})`、`courses.participants({courseId,cursor,limit})`。工厂 createCoursesService 对应 list/create/update/assign/participants(actor,payload)。

- [ ] 编写测试：普通老师只能列自己的有效课程；伪造 teacherId 不扩大权限；班外/停用老师和学生不能授权；参与名单只返回课程授权范围的必要字段；课程停用后拒绝上传阶段授权查询。
- [ ] 执行 courses.test.js 确认失败。
- [ ] 实现班主任维护课程，名称 trim 后 1～50 字；授权 teacherId 必须是同班有效 teacher 或 headTeacher，studentIds 去重且全为本班有效学生。
- [ ] course_teachers 文档唯一键为 courseId+teacherId，保存 version 与学生 ID 范围。分配覆盖该老师该课程整份范围，空数组表示无学生权限；变更写审计。
- [ ] 普通老师只拿课程 ID、名称及自己范围内学生 id/name；禁止返回家长、申请、其它课程或其它老师授权。此阶段不写课程上传功能。
- [ ] 回归全部测试，提交“功能：建立课程与任课老师授权”。

## 任务六：页面接入与错误恢复

**文件：** 创建文件地图中的 services 四文件、页面四件套、tests/services/api.test.js；修改 miniprogram/app.js、app.json。

**接口：** api.js 的 `call(action,payload): Promise<data>`；identity.js 封装 session/submit/mine/list/review/revoke/teachers/setTeacherStatus；students.js 封装 list/create/update；courses.js 封装 list/create/update/assign/participants。函数名与相应 action 尾段一致，调用者只传业务 payload，不传 actor。

- [ ] 编写 api.test.js：ok=false 抛出 code/message，网络失败为 NETWORK，重复点击不并发提交同一表单，失败不丢失输入。
- [ ] 执行 `node --test tests/services/api.test.js` 确认失败；实现 api.call 对 wx.cloud.callFunction 的结果解包。
- [ ] entry 页面显示身份识别、申请类型/姓名/孩子姓名、提交及本人申请结果；家长不出现学生名单选择器。
- [ ] teacher 首页链接申请审批、学生、课程与老师管理；普通老师只展示自己课程和参与范围，不展示班主任操作。
- [ ] applications 页面由班主任明确选择学生后批准，重名显示稳定 ID 辅助核对，显示已有绑定冲突；拒绝必填原因。
- [ ] students 页面提供分页、创建、更名、别名和停用；courses 页面提供课程及老师范围编辑；老师状态管理放在 teacher 首页独立区域。
- [ ] parent 首页只显示有效绑定孩子和账号信息，不生成假周反馈数据。兼具老师和家长角色时提供进入对应身份的入口。
- [ ] 创建 miniprogram/config/local.example.json，内容为 {"envId":""}；在根 .gitignore 添加 /miniprogram/config/local.json。开发者从模板创建自己的 local.json，app 在 try/catch 中加载其 envId；文件缺失或为空时显示配置说明，不冒充已登录。云端 CLASS_ID 从部署环境读取，缺失则拒绝执行；architecture.md 记录配置方法，不提交实际值。
- [ ] app.json 将 entry 注册为启动页，保留原餐表页面及文件；页面加载、返回时重新获取会话，页面隐藏只辅助体验，操作仍由云端授权。
- [ ] 模拟器手动完成申请、拒绝重提、批准、多孩子切换、撤销后刷新、断网重试。所有成功提示仅在服务端成功后显示。
- [ ] 运行所有本地测试并在开发者工具编译，提交“功能：接入身份与基础资料页面”。

api 的结果处理约束：

```js
async function call(action, payload) {
  try {
    const response = await wx.cloud.callFunction({
      name: "weeklyFeedback", data: { action, payload }
    });
    const result = response.result;
    if (!result || typeof result.ok !== "boolean") {
      throw Object.assign(new Error("服务响应异常"), {code:"INTERNAL"});
    }
    if (!result.ok) {
      throw Object.assign(new Error(result.error.message), {code:result.error.code});
    }
    return result.data;
  } catch (error) {
    if (error.code) throw error;
    throw Object.assign(new Error("网络异常，请重试"), {code:"NETWORK"});
  }
}
```

## 任务七：云端及真机验收

**文件：** 更新 docs/acceptance.md；更新 docs/project.md、docs/changelog.md。不在根 README 维护固定功能清单。

- [ ] 在明确授权的开发环境部署并核对集合访问规则：客户端私有集合读写全部拒绝，云函数检查权限。
- [ ] 用不同微信账号验收：首位班主任、普通老师、未审批家长、有效家长；另建重名学生和第二个孩子。
- [ ] 测试同一孩子两个家长同时申请、重复提交与审批，确认只存在一个有效绑定且授权与申请结果一致。
- [ ] 直接构造篡改 action/payload 的云函数请求：角色伪造、班外 ID、其它孩子 ID、课程范围越界全部失败。
- [ ] 家长绑定两孩子成功，第三账号不能读；撤销及停用后已打开页面重新请求均失败；更名仍关联原学生 ID。
- [ ] 在 docs/acceptance.md 的第一阶段验收结果部分记录环境别名、日期、场景、实际结果和证据位置，不记录真实身份或凭据。不用模拟器测试替代跨账号验收。
- [ ] 仅当真实验收通过才更新路线为“身份与基础资料已交付”；提交“验收：记录身份与绑定权限验证结果”。

## 完成条件与计划自查

第一阶段覆盖身份、学生、绑定、老师、课程和授权范围；审批事务、数据隔离及真实环境验证各有任务。接口名与字段在统一契约中固定。不会引入周反馈、Word、消息或归档实现。

任务与验收目前均未执行。下一步需用户授权进入业务实现，建议在当前会话按任务逐项执行；如用户明确选择并行子智能体，再切换相应执行技能。
