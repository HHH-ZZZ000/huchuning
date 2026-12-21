/**
 * MA reference receiver for synthetic equipment faults, with no radio or push access.
 * eventId identifies one synthetic fault message, not the end-to-end F07 event.
 * The reference pattern uses VisualEventLog.identity / suppression / shown.
 * Each source must issue a persistent ascending sequence per device and fault.
 */
const identifier = /^[A-Za-z0-9_-]{1,64}$/;
const validId = value => typeof value === "string" && identifier.test(value);
const faults = new Set(["uart_timeout", "sensor_offline"]);

export class FaultReceiver {
  #latest = new Map();
  #seen = new Map();

  receive(event) {
    if (!event || !validId(event.device) || !faults.has(event.fault) ||
        !validId(event.eventId) || !Number.isSafeInteger(event.seq) || event.seq < 1 ||
        !["open", "resolved"].includes(event.state)) {
      return { notify: false, reason: "invalid" };
    }
    const { device, fault, seq, eventId, state } = event;
    const source = device + "|" + fault;
    const identity = source + "|" + eventId;
    const last = this.#latest.get(source);
    const known = this.#seen.get(identity);
    if (known) {
      const identical = known.seq === seq && known.state === state;
      return { notify: false, reason: identical ? "duplicate" : "conflict" };
    }
    if (last && seq <= last.seq) {
      return { notify: false, reason: seq === last.seq ? "conflict" : "late" };
    }
    // A heartbeat may carry a new message ID without starting a new fault.
    const notify = state === "open" && last?.state !== "open";
    this.#latest.set(source, { seq, state });
    this.#seen.set(identity, { seq, state });
    if (this.#seen.size > 200) this.#seen.delete(this.#seen.keys().next().value);
    return { notify, reason: notify ? "new_fault" : state === "resolved" ? "resolved" : "ongoing" };
  }
}
