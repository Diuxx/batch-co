import { validate } from "../src/core/schema.js";
import test from "node:test";
import assert from "node:assert/strict";
import { initial } from "../src/core/seed.js";
import { hash } from "../src/services/sync.js";
import { autoSync } from "../src/services/auto-sync.js";

test("Rapid changes debounce, and a pending timer cannot follow an account switch", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const ui = {
    key: "user:1",
    driveConnected: true,
    record: { anchor: { version: 1 } },
  };
  let calls = 0;
  const sync = autoSync({
    ui,
    online: () => true,
    editing: () => false,
    update: () => {},
    synchronize: () => calls++,
  });
  sync.schedule();
  t.mock.timers.tick(1500);
  sync.schedule();
  t.mock.timers.tick(1999);
  assert.equal(calls, 0);
  t.mock.timers.tick(1);
  assert.equal(calls, 1);
  sync.schedule();
  ui.key = "user:2";
  t.mock.timers.tick(2000);
  ui.record.anchor = null;
  sync.schedule();
  t.mock.timers.tick(2000);
  assert.equal(calls, 1);
});

function storage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
}

async function setup(t) {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const local = (globalThis.localStorage = storage());
  globalThis.sessionStorage = storage();
  globalThis.location = {
    hostname: "localhost",
    href: "http://localhost/#jour",
    hash: "#jour",
    reload: t.mock.fn(),
  };
  Object.defineProperty(navigator, "onLine", {
    value: false,
    writable: true,
    configurable: true,
  });
  t.after(() => {
    delete navigator.onLine;
    delete globalThis.location;
    delete globalThis.localStorage;
    delete globalThis.sessionStorage;
  });
  const { profile } = await import("../src/ui/profile.js");
  const owner = "user:1";
  local.setItem("batch:google", owner);
  const data = validate(initial(false));
  const remote = {
    version: 1,
    data: { owner, content: structuredClone(data) },
  };
  const record = {
    data,
    revision: "a",
    anchor: { digest: await hash(data), version: 1 },
  };
  const api = {
    user: 1,
    async getSession() {
      if (!navigator.onLine)
        throw Object.assign(Error("offline"), { code: "NETWORK_ERROR" });
      return {
        authenticated: true,
        driveConnected: true,
        user: { id: this.user },
      };
    },
    readDocument: t.mock.fn(async () => remote),
    saveDocument: t.mock.fn(async () => ({ version: 2 })),
  };
  const ui = {};
  let work;
  const noop = () => {};
  const account = profile(
    {
      ui,
      render: noop,
      sessionRestored: noop,
      renderStorageStatus: noop,
      close: noop,
      startupStatus: noop,
      toast: noop,
      editing: () => false,
      formOpen: () => false,
      run: (fn) => (work = fn()),
      withSaving: (_, fn) => fn(),
      write: async (key, previous, changes) => ({ ...changes, revision: "b" }),
    },
    { api, read: async (key) => (key === owner ? record : undefined) },
  );
  return {
    owner,
    account,
    local,
    ui,
    api,
    remote,
    async flush() {
      t.mock.timers.tick(2000);
      await work;
    },
  };
}

test("A shopping-only permission cannot expose journal or weights after restart", async (t) => {
  const { account, local, owner, ui } = await setup(t);
  local.setItem("batch:offline", owner);
  await account.start();
  assert.equal(ui.key, "guest");
});

test("Offline restart and reconnect send only the trusted profile's pending changes", async (t) => {
  const { account, local, owner, ui, api, flush } = await setup(t);
  local.setItem("batch:offline-full", owner);
  await account.start();
  assert.equal(ui.offline, true);
  assert.equal(location.hash, "#jour");
  ui.record.data.settings.nickname = "Updated";
  account.scheduleSync();
  await flush();
  assert.equal(api.readDocument.mock.callCount(), 0);
  navigator.onLine = true;
  await account.refresh(true);
  await flush();
  assert.equal(api.saveDocument.mock.callCount(), 1);
  assert.equal(api.saveDocument.mock.calls[0].arguments[1].owner, owner);
  assert.equal(ui.record.anchor.version, 2);
  assert.equal(ui.syncState, "saved");
});

test("A changed Google session revokes trust before any Drive read", async (t) => {
  const { account, local, owner, api, flush } = await setup(t);
  local.setItem("batch:offline-full", owner);
  await account.start();
  api.user = 2;
  navigator.onLine = true;
  await assert.rejects(account.refresh(true), /Session modifiée/);
  await flush();
  assert.equal(local.getItem("batch:offline-full"), null);
  assert.equal(api.readDocument.mock.callCount(), 0);
  assert.equal(location.reload.mock.callCount(), 1);
});

test("A divergent remote edit stops automatic retries and preserves both copies", async (t) => {
  const { account, ui, api, remote, flush } = await setup(t);
  navigator.onLine = true;
  await account.start();
  ui.record.data.settings.nickname = "Local";
  remote.data.content.settings.nickname = "Remote";
  remote.version++;
  await flush();
  assert.equal(ui.syncState, "conflict");
  account.scheduleSync();
  await flush();
  assert.equal(api.readDocument.mock.callCount(), 1);
  assert.equal(api.saveDocument.mock.callCount(), 0);
  assert.equal(ui.record.data.settings.nickname, "Local");
  assert.equal(remote.data.content.settings.nickname, "Remote");
});
