import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

async function render() {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);
  return worker.fetch(new Request("http://localhost/", { headers: { accept: "text/html" } }), { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } }, { waitUntil() {}, passThroughOnException() {} });
}

test("server-renders the Botsea marketplace shell and production metadata", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);
  const html = await response.text();
  assert.match(html, /<title>Botsea — The NFT Marketplace for BOT Chain<\/title>/i);
  assert.match(html, /THE NFT LIQUIDITY LAYER FOR BOT CHAIN/);
  assert.match(html, /Trending now/);
  assert.match(html, /Pixel Optimus/);
  assert.match(html, /og\.png/);
  assert.doesNotMatch(html, /codex-preview|Building your site|react-loading-skeleton/i);
});

test("routes every write through the verified BOT Chain mainnet contracts", async () => {
  const source = await readFile(new URL("../app/Botsea.tsx", import.meta.url), "utf8");
  assert.match(source, /0xb7c4e8eEC514868E19F7f328284295B8457965B7/);
  assert.match(source, /0xe2F25b46533C58f257A8D9f0C10Cec633A0a6592/);
  assert.match(source, /id: "0x2a5"/);
  assert.match(source, /createCollectionOffer/);
  assert.match(source, /acceptCollectionOffer/);
  assert.match(source, /sweepNative/);
  assert.match(source, /setApprovalForAll/);
  assert.match(source, /waitForReceipt/);
  assert.match(source, /Minimum listing is 0\.01 BOT/);
  assert.doesNotMatch(source, /rpc\.bohr\.life|0x3c8/);
});

test("keeps Botsea independent from the Pixel Optimus mint website", async () => {
  const [page, layout, source] = await Promise.all([
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/layout.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/Botsea.tsx", import.meta.url), "utf8"),
  ]);
  assert.match(page, /<Botsea \/>/);
  assert.match(layout, /botsea\.pixel-optimus\.workers\.dev/);
  assert.match(source, /List a collection/);
  assert.match(source, /More BOT Chain collections are surfacing/);
  assert.doesNotMatch(source, /MINT 1|Free mint|mintNft/);
});

test("defaults to the system color scheme and remembers manual theme choices", async () => {
  const [layout, source, styles] = await Promise.all([
    readFile(new URL("../app/layout.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/Botsea.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/globals.css", import.meta.url), "utf8"),
  ]);
  assert.match(layout, /botsea-theme/);
  assert.match(source, /type Theme = "system" \| "dark" \| "light"/);
  assert.match(source, /localStorage\.setItem\("botsea-theme"/);
  assert.match(styles, /prefers-color-scheme:dark/);
  assert.match(styles, /data-theme="dark"/);
});

test("provides a guarded batch listing queue for owned unlisted NFTs", async () => {
  const source = await readFile(new URL("../app/Botsea.tsx", import.meta.url), "utf8");
  assert.match(source, /BATCH LISTING/);
  assert.match(source, /Batch listing · approve this collection once/);
  assert.match(source, /current\.length < 20/);
  assert.match(source, /SELECTORS\.createListing/);
  assert.match(source, /Minimum listing is 0\.01 BOT/);
  assert.match(source, /await waitForReceipt\(hash\)/);
});
