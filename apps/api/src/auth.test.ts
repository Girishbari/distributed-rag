import assert from "node:assert/strict";
import { test } from "node:test";
import { hashPassword, verifyPassword } from "./auth";

test("a password verifies against its own hash and nothing else", async () => {
  const stored = await hashPassword("correct horse");
  assert.equal(await verifyPassword("correct horse", stored), true);
  assert.equal(await verifyPassword("wrong horse", stored), false);
  assert.notEqual(stored, await hashPassword("correct horse"));
});
