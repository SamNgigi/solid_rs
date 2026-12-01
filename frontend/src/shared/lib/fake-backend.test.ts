import { describe, expect, test } from "vite-plus/test";
import { createFakeBackend } from "./fake-backend";

describe("createFakeBackend", () => {
  test("returns a copy of the handler's result", async () => {
    const backend = createFakeBackend({ delay: 0 });
    const table = [{ id: 1 }];
    const result = await backend.request(() => table);
    expect(result).toEqual(table);
    expect(result).not.toBe(table);
    expect(result[0]).not.toBe(table[0]);
  });

  test("a queued failure rejects the next request only, without running it", async () => {
    const backend = createFakeBackend({ delay: 0 });
    let runs = 0;
    backend.failNext("Nope");
    await expect(backend.request(() => ++runs)).rejects.toThrow("Nope");
    expect(runs).toBe(0);
    await expect(backend.request(() => ++runs)).resolves.toBe(1);
  });

  test("reset drops queued failures", async () => {
    const backend = createFakeBackend({ delay: 0 });
    backend.failNext();
    backend.reset();
    await expect(backend.request(() => "ok")).resolves.toBe("ok");
  });

  test("waits for the configured delay", async () => {
    const backend = createFakeBackend({ delay: 0 });
    backend.settings.delay = 60;
    const start = performance.now();
    await backend.request(() => null);
    expect(performance.now() - start).toBeGreaterThanOrEqual(55);
  });
});
