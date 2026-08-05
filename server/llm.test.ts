/**
 * LLM client decoupling guard: no code change is needed to point this at a
 * different OpenAI-compatible provider (see docs/decoupling.md) — but an
 * unconfigured deployment must fail loudly instead of silently falling back
 * to Manus's own gateway URL.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

const ORIGINAL_URL = process.env.BUILT_IN_FORGE_API_URL;
const ORIGINAL_KEY = process.env.BUILT_IN_FORGE_API_KEY;

describe("invokeLLM configuration guard", () => {
  beforeEach(() => {
    delete process.env.BUILT_IN_FORGE_API_URL;
    delete process.env.BUILT_IN_FORGE_API_KEY;
    // env.ts reads process.env once at module load, so the module registry
    // must be reset for each test to pick up the mutated env vars.
    vi.resetModules();
  });

  afterEach(() => {
    if (ORIGINAL_URL !== undefined) process.env.BUILT_IN_FORGE_API_URL = ORIGINAL_URL;
    if (ORIGINAL_KEY !== undefined) process.env.BUILT_IN_FORGE_API_KEY = ORIGINAL_KEY;
    vi.resetModules();
  });

  it("throws a clear config error instead of silently calling forge.manus.im when the URL is unset", async () => {
    const { invokeLLM } = await import("./_core/llm");
    await expect(invokeLLM({ messages: [{ role: "user", content: "hi" }] })).rejects.toThrow(/BUILT_IN_FORGE_API_URL/);
  });

  it("throws a clear config error when the URL is set but the key is missing", async () => {
    process.env.BUILT_IN_FORGE_API_URL = "https://api.openai.com";
    const { invokeLLM } = await import("./_core/llm");
    await expect(invokeLLM({ messages: [{ role: "user", content: "hi" }] })).rejects.toThrow(/BUILT_IN_FORGE_API_KEY/);
  });
});
