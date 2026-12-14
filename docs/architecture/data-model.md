# 数据模型规划

以下为逻辑集合，尚未创建云端资源。稳定 ID 用于关联，姓名与别名只用于显示和匹配。

| 集合 | 数据与关联 |
| --- | --- |
| users | 用户 ID、微信身份、姓名、角色、有效状态 |
| students | 学生 ID、姓名、别名、班级、有效状态 |
| parent_bindings | 家长 ID、学生 ID、绑定状态 |
| courses | 课程 ID、名称、班级、有效状态 |
| course_teachers | 老师 ID、课程 ID、授权学生范围 |
| weeks | 周次 ID、班级、起止日期、在校日历、截止时间、归档时间、老师流程状态 |
| attendance | 周次 ID、学生 ID、在校状态、请假天数、在校天数 |
| course_uploads | 周次 ID、课程 ID、老师 ID、内容、提交状态 |
| course_participants | 课程上传 ID、学生 ID |
| individual_feedbacks | 周次 ID、学生 ID、学习/运动/做事/其它、来源、确认人 |
| weekly_reports | 周次 ID、学生 ID、生成类型、老师内容快照、发布信息、版本 |
| parent_feedbacks | 周报告 ID、家长 ID、标签和文字、签字、填写状态、查阅状态、提交时间 |
| reminder_logs | 周次、目标用户与任务、轮次、计划时间、结果与原因 |
| audit_logs | 操作人、对象、操作、时间、版本信息 |

## 约束

- weekly_reports 以周次 ID 与学生 ID 唯一；周次 ID 区分班级。
- attendance、individual_feedbacks 按周次和学生唯一；course_participants 按课程上传与学生唯一。
- 整周请假只有请假记录，不创建空报告和家长待填任务。
- 参与关系关联具体上传内容，支持同课程的不同内容和名单。
- 发布保存内容快照，课程原文和名单后续变化不能覆盖历史。
- 导入预览不写正式反馈；人工确认学生 ID 后才写入。
- 归档后服务端禁止直接覆盖；并发与重试通过版本和幂等约束处理。
- Word 原件存文件存储，数据库保存必要引用；保留期限在导入设计确认。

客户端通过云函数访问私有集合。具体索引、事务与幂等接口在对应模块计划中定义。
