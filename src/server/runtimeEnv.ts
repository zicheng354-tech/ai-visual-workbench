/**
 * Vite 中间件启动时注入的运行时配置（供工作流引擎读取 OpenAI 模型名）。
 */
export interface RuntimeEnv {
  promptModel: string;
  imageModel: string;
}

let runtime: RuntimeEnv = {
  promptModel: "gpt-4o",
  imageModel: "gpt-image-1",
};

export function setRuntimeEnv(env: RuntimeEnv): void {
  runtime = env;
}

export function getRuntimeEnv(): RuntimeEnv {
  return runtime;
}
