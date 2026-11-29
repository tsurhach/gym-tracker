import { test } from "node:test";
import assert from "node:assert/strict";
import { scheduleChime, stopNodes } from "../js/rest.js";

// Fake AudioContext whose clock reads 10 s. Records every start/stop time.
const fakeAudio = () => {
  const made = [];
  const node = (kind) => {
    const n = {
      kind,
      starts: [],
      stops: [],
      stopped: false,
      frequency: {},
      gain: {
        setValueAtTime() {},
        exponentialRampToValueAtTime() {},
        linearRampToValueAtTime() {},
      },
      connect: () => n,
      disconnect() {},
      start: (t) => n.starts.push(t),
      stop(t) {
        n.stops.push(t);
        n.stopped = true;
      },
    };
    made.push(n);
    return n;
  };
  return {
    made,
    currentTime: 10,
    sampleRate: 8000,
    destination: {},
    createOscillator: () => node("osc"),
    createGain: () => node("gain"),
    createBufferSource: () => node("src"),
    createBuffer: () => ({ getChannelData: () => ({ fill() {} }) }),
  };
};

test("chime is scheduled on the audio clock: now + remaining", () => {
  const a = fakeAudio();
  const s = scheduleChime(a, 90_000, 0, null); // 90 s left
  assert.deepEqual(
    s.nodes.map((o) => o.starts[0]),
    [100, 100.4, 100.8],
  );
  assert.equal(s.keep.stops[0], 107); // keep-alive outlives the chime start by 7 s
});

test("+15 / -15 re-arm: cancel the old nodes, schedule at the new time", () => {
  const a = fakeAudio();
  const first = scheduleChime(a, 90_000, 0, null);
  stopNodes([...first.nodes, first.keep]);
  assert.ok(first.nodes.every((n) => n.stopped) && first.keep.stopped);
  assert.equal(scheduleChime(a, 105_000, 0, null).nodes[0].starts[0], 115);
  assert.equal(scheduleChime(a, 75_000, 0, null).nodes[0].starts[0], 85);
});

test("custom sound is scheduled at the same time, cut at 6 s", () => {
  const a = fakeAudio();
  const s = scheduleChime(a, 30_000, 0, { duration: 9 });
  assert.equal(s.nodes.length, 1);
  assert.equal(s.nodes[0].starts[0], 40);
  assert.equal(s.nodes[0].stops[0], 46);
});

test("nothing to schedule when the rest has already ended", () => {
  assert.equal(scheduleChime(fakeAudio(), 1_000, 1_000, null), null);
  assert.equal(scheduleChime(fakeAudio(), 1_000, 5_000, null), null);
});
