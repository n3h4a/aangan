import { test, expect } from "@playwright/test";
import { coverage } from "../src/coverage";
import { initial, helpers } from "../src/family";

test("a conflicting request moves a helper down without transferring ownership", () => {
  const tasks = initial.tasks.map((t) =>
    t.id === "2"
      ? { ...t, offer: { to: "Riya", expires: Date.now() + 50000 } }
      : t,
  );
  const plan = coverage(tasks, helpers, "11:00");
  expect(plan.map((p) => p.name)).toEqual(["Kabir", "Riya", "Anaya"]);
  expect(plan[1].owned).toHaveLength(0);
  expect(plan[1].pending).toHaveLength(1);
  expect(plan[2].owned).toHaveLength(2);
  expect(coverage(tasks, ["Riya"], "08:30")[0].clash).toBe(false);
  expect(coverage([], ["B", "A"]).map((p) => p.name)).toEqual(["B", "A"]);
});
