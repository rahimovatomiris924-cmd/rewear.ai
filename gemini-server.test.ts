import { describe, expect, it } from "vitest";
import {
  AuthenticationError,
  PaymentRequiredError,
  PermissionDeniedError,
  RateLimitError,
} from "@lovable.dev/ai-gateway";
import { AI_GATEWAY_MODEL, mapGatewayError } from "@/lib/gemini.server";

describe("gemini.server", () => {
  it("uses built-in Lovable AI Claude Sonnet 5.5 model slug", () => {
    expect(AI_GATEWAY_MODEL).toBe("anthropic/claude-sonnet-5-5");
  });

  it("maps Lovable AI Gateway errors to clear Russian messages", () => {
    expect(mapGatewayError(new PaymentRequiredError("402"), "fallback")).toContain("кредитов");
    expect(mapGatewayError(new RateLimitError("429"), "fallback")).toContain("лимит");
    expect(mapGatewayError(new AuthenticationError("401"), "fallback")).toContain("настройки");
    expect(mapGatewayError(new PermissionDeniedError("403"), "fallback")).toContain("ограничен");
  });
});