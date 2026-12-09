import test from "node:test";
import assert from "node:assert/strict";
import { requestPersistentStorage } from "../src/services/persistence.js";

test("Uses existing persistent storage without requesting it again", async () => {
  let requests = 0;
  const result = await requestPersistentStorage({
    persisted: async () => true,
    persist: async () => {
      requests++;
      return true;
    },
  });
  assert.equal(result, "granted");
  assert.equal(requests, 0);
});

test("Reports whether a persistent storage request was granted", async () => {
  for (const granted of [true, false]) {
    let requests = 0;
    const result = await requestPersistentStorage({
      persisted: async () => false,
      persist: async () => {
        requests++;
        return granted;
      },
    });
    assert.equal(result, granted ? "granted" : "denied");
    assert.equal(requests, 1);
  }
});

test("Distinguishes unsupported storage from browser errors", async () => {
  assert.equal(await requestPersistentStorage(undefined), "unsupported");
  assert.equal(
    await requestPersistentStorage({ persisted: async () => true }),
    "granted",
  );
  assert.equal(
    await requestPersistentStorage({ persisted: async () => false }),
    "unsupported",
  );
  const error = new Error("Permission check failed");
  await assert.rejects(
    requestPersistentStorage({
      persisted: async () => {
        throw error;
      },
      persist: async () => true,
    }),
    error,
  );
});
