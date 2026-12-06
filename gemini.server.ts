import {
  AuthenticationError,
  ConfigurationError,
  GatewayError,
  PaymentRequiredError,
  PermissionDeniedError,
  RateLimitError,
  streamMessage,
  type MessagesRequest,
} from "@lovable.dev/ai-gateway";

export const AI_GATEWAY_MODEL = "anthropic/claude-sonnet-5-5" as const;
export const AI_MAX_TOKENS = 4096;

export type ClaudeMessage = MessagesRequest["messages"][number];

export function mapGatewayError(err: unknown, fallbackError: string): string {
  if (err instanceof PaymentRequiredError) {
    return "Недостаточно кредитов Lovable AI для выполнения запроса. Пополните баланс в настройках рабочего пространства.";
  }
  if (err instanceof RateLimitError) {
    return "Превышен лимит запросов к ИИ. Попробуйте повторить чуть позже.";
  }
  if (err instanceof AuthenticationError || err instanceof ConfigurationError) {
    return "Ошибка настройки встроенного Lovable AI. Попробуйте обновить страницу или повторить позже.";
  }
  if (err instanceof PermissionDeniedError) {
    return "Доступ к модели Claude временно ограничен настройками рабочего пространства.";
  }
  if (err instanceof GatewayError) {
    return fallbackError;
  }
  return err instanceof Error && err.message ? err.message : fallbackError;
}

export async function callGeminiJson(params: {
  messages: ClaudeMessage[];
  logLabel: string;
  emptyError: string;
  fallbackError: string;
}): Promise<string> {
  try {
    const stream = await streamMessage({
      model: AI_GATEWAY_MODEL,
      max_tokens: AI_MAX_TOKENS,
      messages: params.messages,
    });

    let rawText = "";
    for await (const event of stream) {
      if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
        rawText += event.delta.text;
      }
    }

    const trimmed = rawText.trim();
    if (!trimmed) {
      throw new Error(params.emptyError);
    }

    return trimmed;
  } catch (err) {
    if (err instanceof GatewayError) {
      console.error(`[Lovable AI] ${params.logLabel} failed:`, {
        code: err.code,
        httpStatus: err.httpStatus,
        outcome: err.outcome,
        ids: err.ids,
        message: err.message,
      });
    }
    throw new Error(mapGatewayError(err, params.fallbackError));
  }
}