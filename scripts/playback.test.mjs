import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const code = await readFile(new URL("../src/components/Videos/playback.js", import.meta.url), "utf8");
const { playback, recordMatchOpen, posts, consent } = await import("data:text/javascript;base64," + Buffer.from(`
  export const posts = [];
  export const consent = { allowed: false };
  const analytics = { track() {}, expireConsent() {}, getConsent: () => consent.allowed ? "granted" : "denied" };
  class ApiService { async post(url, body) { posts.push({url, body}); } }
  const store = new Map();
  const localStorage = {getItem: k => store.get(k), setItem: (k,v) => store.set(k,v), removeItem: k => store.delete(k)};
  ${code.replace(/^import .*$/gm, "")}
`).toString("base64"));
test("only playback starts count, including a replay but excluding resumes", () => {
  const event = {currentTarget: {dataset: {}}};
  let next = 0;
  const player = playback("clip", "one", () => next++);
  assert.equal(posts.length, 0);
  player.onPlaying(event);
  playback("clip", "one").onPlaying(event);
  assert.equal(posts.length, 1);
  assert.equal(posts[0].body.viewer_id, undefined);
  player.onEnded(event);
  assert.equal(next, 1);
  consent.allowed = true;
  player.onPlaying(event);
  playback("recording", "two").onPlaying(event);
  assert.equal(posts.length, 3);
  assert.ok(posts[1].body.viewer_id);
  assert.equal(posts[2].body.viewer_id, posts[1].body.viewer_id);
  assert.equal(posts[2].url, "webClient/videos/recording/two/plays");
});

test("match openings use consent and a separate endpoint from video plays", () => {
  consent.allowed = true;
  recordMatchOpen("one");
  recordMatchOpen("one");
  assert.equal(posts.at(-1).url, "webClient/match/one/views");
  const viewer = posts.at(-1).body.viewer_id;
  assert.ok(viewer);
  assert.equal(posts.at(-2).body.viewer_id, viewer);
  consent.allowed = false;
  recordMatchOpen("one");
  assert.equal(posts.at(-1).body.viewer_id, undefined);
});
