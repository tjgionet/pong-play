import { test } from "node:test";
import assert from "node:assert/strict";
test("[J-999#1] a throwaway that fails", () => { assert.equal(1 + 1, 3); });
