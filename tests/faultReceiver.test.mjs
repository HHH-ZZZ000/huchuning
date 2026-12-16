import { test } from "node:test";
import assert from "node:assert/strict";
import { FaultReceiver } from "../algorithm/faultReceiver.mjs";

const msg = (seq, state = "open") => ({
  device: "bench01", fault: "uart_timeout", eventId: "frame-" + seq, seq, state,
});

test("one simulated notification per fault episode, no resurrection after recovery", () => {
  const receiver = new FaultReceiver();
  const inputs = [msg(1), msg(1), msg(2), msg(4,"resolved"), msg(3), msg(5)];
  const results = inputs.map(input => receiver.receive(input));
  console.log("WAS reference", results.map(r => r.reason).join(" -> "));
  assert.deepEqual(results.map(r => r.reason), ["new_fault","duplicate","ongoing","resolved","late","new_fault"]);
  assert.deepEqual(results.map(r => r.notify), [true,false,false,false,false,true]);
});

test("wrong fields, reused ID and conflicting sequence do not change state", () => {
  const receiver = new FaultReceiver();
  for (const bad of [null, {}, msg(0), { ...msg(2), fault:"unknown" }, { ...msg(3), state:"other" }])
    assert.deepEqual(receiver.receive(bad), { notify:false, reason:"invalid" });
  assert.equal(receiver.receive(msg(1)).notify, true);
  for (const conflict of [{ ...msg(2,"resolved"), eventId:"frame-1" }, { ...msg(1), eventId:"diff" }])
    assert.deepEqual(receiver.receive(conflict), { notify:false, reason:"conflict" });
  assert.equal(receiver.receive(msg(2)).reason, "ongoing");
});

test("sources are independent and old frames stay stale after recent-ID eviction", () => {
  const receiver = new FaultReceiver();
  receiver.receive(msg(1));
  assert.equal(receiver.receive({ ...msg(1), device:"bench02" }).notify, true);
  assert.equal(receiver.receive({ ...msg(1), fault:"sensor_offline" }).notify, true);
  for (let i=2; i<=205; i++) receiver.receive(msg(i,"resolved"));
  assert.deepEqual(receiver.receive(msg(1)), { notify:false, reason:"late" });
  assert.equal(receiver.receive(msg(206)).notify, true);
});
