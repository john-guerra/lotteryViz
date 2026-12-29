import { parseArgs } from "../export-lottery-to-canvas.mjs";

describe("parseArgs", () => {
  test("parses a single course", () => {
    expect(parseArgs(["--course", "sample_course"]).courses).toEqual(["sample_course"]);
  });

  test("--all includes active Canvas courses and deduplicates archived names", () => {
    const active = {
      current: { canvas: { courseId: 1 } },
      shared: { canvas: { courseId: 2 } },
      local: {},
    };
    const archive = { shared: { canvasId: 3 }, previous: { canvasId: 4 } };
    const options = parseArgs(["--all", "--dry-run"], active, archive);

    expect(options.courses).toEqual(["current", "shared", "previous"]);
    expect(options.dryRun).toBe(true);
  });

  test("-a keeps archived courses without an active Canvas block", () => {
    const options = parseArgs(["-a"], { old: {}, local: {} }, { old: { canvasId: 1 } });
    expect(options.courses).toEqual(["old"]);
  });

  test("parses short flags", () => {
    const options = parseArgs(["-c", "sample_course", "-d", "-v"]);
    expect(options).toMatchObject({ dryRun: true, verbose: true });
  });

  test("no longer returns a gradeType", () => {
    expect(parseArgs(["-c", "sample_course"]).gradeType).toBeUndefined();
  });

  test("rejects the removed --grade-type flag with an explanation", () => {
    expect(() => parseArgs(["--grade-type", "accumulated"])).toThrow(
      /--grade-type has been removed/
    );
  });

  test("rejects the short -g form too", () => {
    expect(() => parseArgs(["-g", "lottery"])).toThrow(/--grade-type has been removed/);
  });
});
