import { afterEach, describe, expect, it, vi } from "vitest";
import { api, apiUrl, normaliseApiBase } from "../api/client";

describe("API base URL", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("defaults to relative /api paths (Docker Nginx / Vite proxy)", () => {
    expect(normaliseApiBase(undefined)).toBe("");
    expect(normaliseApiBase("   ")).toBe("");
    expect(apiUrl("/health", "")).toBe("/api/health");
    expect(apiUrl("missions", "")).toBe("/api/missions");
  });

  it("uses an external origin without duplicate slashes", () => {
    for (const raw of ["https://bks-api.onrender.com", "https://bks-api.onrender.com/", "https://bks-api.onrender.com//", " https://bks-api.onrender.com/api/ "]) {
      const base = normaliseApiBase(raw);
      expect(base).toBe("https://bks-api.onrender.com");
      expect(apiUrl("/tutor/feedback", base)).toBe("https://bks-api.onrender.com/api/tutor/feedback");
      expect(apiUrl("//health", base)).toBe("https://bks-api.onrender.com/api/health");
    }
  });

  it("the client sends requests to the configured location (unset in tests -> relative)", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ status: "ok" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await api.missions();
    expect(fetchMock.mock.calls[0][0]).toBe("/api/missions");
  });
});
