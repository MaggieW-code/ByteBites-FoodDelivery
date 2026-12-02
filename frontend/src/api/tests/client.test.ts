import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// The Docker image builds with API_BASE_URL=/api so nginx can proxy to the backend;
// every api module must honour it instead of hardcoding the backend address.
describe("API_BASE_URL", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("API_BASE_URL", "/api");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("[]", { status: 200 })));
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("is used by the restaurants API", async () => {
    const { fetchRestaurants } = await import("../restaurants");
    await fetchRestaurants();
    expect(vi.mocked(fetch).mock.calls[0][0]).toBe("/api/restaurants");
  });

  it("is used by the menus API", async () => {
    const { fetchMenu } = await import("../menus");
    await fetchMenu("r1");
    expect(vi.mocked(fetch).mock.calls[0][0]).toBe("/api/restaurants/r1/menu");
  });
});
