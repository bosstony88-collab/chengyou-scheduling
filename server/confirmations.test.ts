import { describe, it, expect } from "vitest";
import { appRouter } from "./routers";

describe("confirmations router", () => {
  it("should have confirmations.send procedure", () => {
    expect(appRouter._def.procedures).toHaveProperty("confirmations.send");
  });

  it("should have confirmations.respond procedure", () => {
    expect(appRouter._def.procedures).toHaveProperty("confirmations.respond");
  });

  it("should have confirmations.list procedure", () => {
    expect(appRouter._def.procedures).toHaveProperty("confirmations.list");
  });
});

describe("PWA configuration", () => {
  it("manifest.json should exist with correct structure", async () => {
    const fs = await import("fs/promises");
    const path = await import("path");
    const manifestPath = path.resolve(__dirname, "../client/public/manifest.json");
    const content = await fs.readFile(manifestPath, "utf-8");
    const manifest = JSON.parse(content);

    expect(manifest.name).toBe("排課系統");
    expect(manifest.short_name).toBe("排課系統");
    expect(manifest.display).toBe("standalone");
    expect(manifest.start_url).toBe("/");
    expect(manifest.icons).toHaveLength(2);
    expect(manifest.icons[0].sizes).toBe("192x192");
    expect(manifest.icons[1].sizes).toBe("512x512");
  });

  it("service worker file should exist", async () => {
    const fs = await import("fs/promises");
    const path = await import("path");
    const swPath = path.resolve(__dirname, "../client/public/sw.js");
    const stat = await fs.stat(swPath);
    expect(stat.isFile()).toBe(true);
  });
});
