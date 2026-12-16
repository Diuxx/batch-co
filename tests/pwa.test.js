import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const source = new URL("../src/", import.meta.url);
const manifest = JSON.parse(readFileSync(new URL("manifest.json", source)));

test("Manifest launches the same standalone app at root and subpaths", () => {
  assert.equal(manifest.display, "standalone");
  assert.ok(manifest.name && manifest.short_name && manifest.description);
  assert.equal(manifest.lang, "fr");
  for (const base of ["https://example.test/", "https://example.test/batch/"]) {
    const manifestUrl = new URL("manifest.json", base);
    assert.equal(new URL(manifest.id, manifestUrl).href, base);
    assert.equal(new URL(manifest.start_url, manifestUrl).href, base);
    assert.equal(new URL(manifest.scope, manifestUrl).href, base);
  }
});

test("Manifest provides separate valid standard and maskable PNG icons", () => {
  const expected = [
    ["192x192", "any"],
    ["512x512", "any"],
    ["512x512", "maskable"],
  ];
  const paths = new Set();
  for (const [size, purpose] of expected) {
    const icon = manifest.icons.find(
      (item) => item.sizes === size && item.purpose === purpose,
    );
    assert.ok(icon, `Missing ${size} ${purpose} icon`);
    assert.equal(icon.type, "image/png");
    paths.add(icon.src);
    const png = readFileSync(new URL(icon.src, source));
    assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
    assert.equal(png.subarray(12, 16).toString("ascii"), "IHDR");
    const [width, height] = size.split("x").map(Number);
    assert.equal(png.readUInt32BE(16), width);
    assert.equal(png.readUInt32BE(20), height);
  }
  assert.equal(paths.size, expected.length);
});

test("Service worker serves only public query-free assets from its scope", async () => {
  const handlers = {};
  const cached = [];
  runInNewContext(readFileSync(new URL("worker.js", source), "utf8"), {
    self: {
      registration: { scope: "https://example.test/batch/" },
      addEventListener: (type, handler) => {
        handlers[type] = handler;
      },
    },
    URL,
    build: "test",
    assets: ["index.html", "app.js"],
    caches: {
      open: async () => ({
        match: async (url) => {
          cached.push(url);
          return "cached";
        },
      }),
    },
  });
  function fetchEvent(url, method = "GET") {
    let response;
    handlers.fetch({
      request: { url, method },
      respondWith: (promise) => {
        response = promise;
      },
    });
    return response;
  }
  assert.equal(await fetchEvent("https://example.test/batch/"), "cached");
  assert.deepEqual(cached, ["https://example.test/batch/index.html"]);
  for (const [url, method] of [
    ["https://example.test/batch/?auth=callback", "GET"],
    ["https://example.test/batch/index.html?auth=callback", "GET"],
    ["https://example.test/batch/app.js?token=private", "GET"],
    ["https://example.test/api/session", "GET"],
    ["https://example.test/api/sync/batch-and-co", "GET"],
    ["https://example.test/batch/app.js", "POST"],
    ["https://other.test/batch/app.js", "GET"],
  ]) {
    assert.equal(fetchEvent(url, method), undefined, `${method} ${url}`);
  }
});

test("Service worker updates remove only older caches for their own scope", async () => {
  const handlers = {};
  const deleted = [];
  let claimed = false;
  const prefix = "batch-shell:https://example.test/batch/:";
  runInNewContext(readFileSync(new URL("worker.js", source), "utf8"), {
    self: {
      registration: { scope: "https://example.test/batch/" },
      clients: {
        claim: async () => {
          claimed = true;
        },
      },
      addEventListener: (type, handler) => {
        handlers[type] = handler;
      },
    },
    URL,
    build: "new",
    assets: [],
    caches: {
      keys: async () => [
        prefix + "old",
        prefix + "new",
        "batch-shell:https://example.test/other/:old",
        "another-app",
      ],
      delete: async (key) => {
        deleted.push(key);
      },
    },
  });
  let activation;
  handlers.activate({
    waitUntil: (promise) => {
      activation = promise;
    },
  });
  await activation;
  assert.deepEqual(deleted, [prefix + "old"]);
  assert.equal(claimed, true);
});

test("Only a complete current build cache reports offline readiness", async () => {
  const handlers = {};
  const scope = "https://example.test/batch/";
  const urls = [scope + "index.html"];
  const cache = {
    keys: async () => urls.map((url) => ({ url })),
    addAll: async (requests) => {
      assert.ok(
        requests.every(
          (request) =>
            request.redirect === "error" && request.credentials === "omit",
        ),
      );
      throw Error("Failed asset");
    },
  };
  runInNewContext(readFileSync(new URL("worker.js", source), "utf8"), {
    self: {
      registration: { scope },
      addEventListener: (key, handler) => (handlers[key] = handler),
    },
    URL,
    Request,
    build: "test",
    assets: ["index.html", "app.js"],
    caches: { open: async () => cache },
  });
  let pending;
  const waitUntil = (promise) => (pending = promise);
  handlers.install({ waitUntil });
  await assert.rejects(pending, /Failed asset/);
  const responses = [];
  const event = {
    data: "check-offline",
    ports: [{ postMessage: (value) => responses.push(value) }],
    waitUntil,
  };
  handlers.message(event);
  await pending;
  urls.push(scope + "app.js");
  handlers.message(event);
  await pending;
  assert.deepEqual(responses, [false, true]);
});
