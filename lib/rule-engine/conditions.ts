import type { Condition, Primitive } from "./schema";
import type { FactContext } from "./facts";

function compare(actual: Primitive, op: string, expected: Primitive | Primitive[] | undefined): boolean {
  switch (op) {
    case "eq":
      return actual === expected;
    case "neq":
      return actual !== expected;
    case "in":
      return Array.isArray(expected) && expected.includes(actual);
    case "nin":
      return Array.isArray(expected) && !expected.includes(actual);
    case "lt":
      return typeof actual === "number" && typeof expected === "number" && actual < expected;
    case "lte":
      return typeof actual === "number" && typeof expected === "number" && actual <= expected;
    case "gt":
      return typeof actual === "number" && typeof expected === "number" && actual > expected;
    case "gte":
      return typeof actual === "number" && typeof expected === "number" && actual >= expected;
    case "isTrue":
      return actual === true;
    case "isFalse":
      return actual === false;
    case "isNull":
      return actual === null;
    default:
      return false;
  }
}

/** Recursively evaluate a declarative rule condition against resolved facts. */
export function evaluateCondition(condition: Condition, facts: FactContext): boolean {
  if ("all" in condition) return condition.all.every((c) => evaluateCondition(c, facts));
  if ("any" in condition) return condition.any.some((c) => evaluateCondition(c, facts));
  if ("not" in condition) return !evaluateCondition(condition.not, facts);
  return compare(facts[condition.fact], condition.op, condition.value);
}
