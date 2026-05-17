/** 工作流业务校验 / 执行错误（与 HTTP 层错误区分）。 */
export class WorkflowError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WorkflowError";
  }
}
