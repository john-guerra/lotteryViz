import { vi } from "vitest";
import { processCourse } from "../export-lottery-to-canvas.mjs";

vi.mock("../db/myDB.js", () => ({
  default: {
    getCounts: (_, done) => done([]),
    getAllGrades: (_, done) => done([]),
  },
}));
vi.mock("../slack-checker/ledger.mjs", () => ({ getAwardedPosts: async () => [] }));
vi.mock("../front/src/students.mjs", () => ({
  classes: {
    active: { canvas: { courseId: 42 } },
    pinned: { canvas: { courseId: 44, lotteryAssignmentId: 17 } },
  },
}));
vi.mock("fs", () => ({
  default: {
    existsSync: () => false,
    readFileSync: () => JSON.stringify({ courses: { archived: { canvasId: 43 } } }),
    appendFileSync: vi.fn(),
  },
}));
vi.hoisted(() => vi.stubEnv("CANVAS_TOKEN", "test-only"));

afterAll(() => vi.unstubAllEnvs());
afterEach(() => vi.unstubAllGlobals());

describe("Canvas assignment selection", () => {
  test.each([
    ["active", "students.mjs"],
    ["archived", "canvas-config.json"],
  ])("stops before creating a duplicate for %s courses", async (course, file) => {
    const request = vi.fn(async (url) => {
      const assignments = [{ id: 17, name: "Renamed participation grade" }];
      return Response.json(url.includes("/assignments?") ? assignments : []);
    });
    vi.stubGlobal("fetch", request);

    const result = await processCourse(course, { log: () => {} });

    expect(request.mock.calls.some(([url]) => url.includes("/assignments?"))).toBe(true);
    expect(request.mock.calls.every(([, options]) => !options.method || options.method === "GET")).toBe(true);
    expect(result.success).toBe(false);
    expect(result.error).toContain("lotteryAssignmentId");
    expect(result.error).toContain(file);
  });

  test.each(["active", "pinned"])("reuses an existing assignment for %s", async (course) => {
    const request = vi.fn(async (url) => {
      if (url.includes("/assignments?")) return Response.json([{ id: 17, name: "Lottery Grade" }]);
      if (url.endsWith("/assignments/17")) return Response.json({ id: 17, name: "Renamed" });
      return Response.json([]);
    });
    vi.stubGlobal("fetch", request);

    const result = await processCourse(course, { log: () => {} });

    expect(result.success).toBe(true);
    expect(request.mock.calls.some(([url]) => url.includes("/assignments/17/submissions"))).toBe(true);
  });

  test("dry runs still preview without looking up an assignment", async () => {
    const request = vi.fn(async () => Response.json([]));
    vi.stubGlobal("fetch", request);

    const result = await processCourse("active", { dryRun: true, log: () => {} });

    expect(result.success).toBe(true);
    expect(request.mock.calls.some(([url]) => url.includes("/assignments"))).toBe(false);
  });
});
