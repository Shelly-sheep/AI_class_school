import {
  APICallError,
  NoObjectGeneratedError,
  TypeValidationError,
} from "ai";

export type ModelErrorCode =
  | "INVALID_MODEL_ID"
  | "UNKNOWN_PROVIDER"
  | "MISSING_API_KEY"
  | "INVALID_API_KEY"
  | "MODEL_NOT_FOUND"
  | "RATE_LIMITED"
  | "INSUFFICIENT_QUOTA"
  | "MODEL_TIMEOUT"
  | "INVALID_STRUCTURED_OUTPUT"
  | "PROVIDER_ERROR";

export class ModelConfigError extends Error {
  readonly code: ModelErrorCode;

  constructor(code: ModelErrorCode, message: string) {
    super(message);
    this.name = "ModelConfigError";
    this.code = code;
  }
}

export interface ModelApiError {
  status: number;
  code: ModelErrorCode;
  message: string;
}

/** 把供应商异常映射成可读、稳定且不泄露密钥的错误 */
export function toModelApiError(error: unknown): ModelApiError {
  if (error instanceof ModelConfigError) {
    return { status: 400, code: error.code, message: error.message };
  }

  if (error instanceof APICallError) {
    const status = error.statusCode ?? 502;
    if (status === 401 || status === 403) {
      return {
        status: 401,
        code: "INVALID_API_KEY",
        message: "API Key 无效或没有访问该模型的权限",
      };
    }
    if (status === 404) {
      return {
        status: 404,
        code: "MODEL_NOT_FOUND",
        message: "模型不存在，或当前 Key 无权访问该模型",
      };
    }
    if (status === 402) {
      return {
        status: 402,
        code: "INSUFFICIENT_QUOTA",
        message: "账户额度不足，请检查供应商余额",
      };
    }
    if (status === 429) {
      return {
        status: 429,
        code: "RATE_LIMITED",
        message: "请求过于频繁，请稍后重试",
      };
    }
    return {
      status: 502,
      code: "PROVIDER_ERROR",
      message: `模型服务返回错误（HTTP ${status}）`,
    };
  }

  if (error instanceof NoObjectGeneratedError) {
    return {
      status: 502,
      code: "INVALID_STRUCTURED_OUTPUT",
      message: "模型未返回符合 Schema 的结构化 JSON，请更换模型后重试",
    };
  }

  if (error instanceof TypeValidationError) {
    return {
      status: 502,
      code: "INVALID_STRUCTURED_OUTPUT",
      message: "模型返回的 JSON 未通过 Schema 校验",
    };
  }

  if (
    error instanceof Error &&
    (error.name === "TimeoutError" || error.name === "AbortError")
  ) {
    return {
      status: 504,
      code: "MODEL_TIMEOUT",
      message: "模型响应超时，请稍后重试",
    };
  }

  return {
    status: 502,
    code: "PROVIDER_ERROR",
    message: "模型调用失败，请检查供应商配置与网络连接",
  };
}
