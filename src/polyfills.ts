// Small fallbacks so the app also runs on older Android System WebViews (< Chrome 98).
// Must be imported before anything else.

if (typeof globalThis.structuredClone !== 'function') {
  // App data is plain JSON, so a JSON round-trip is an exact copy.
  globalThis.structuredClone = (<T,>(v: T): T => (v === undefined ? v : JSON.parse(JSON.stringify(v)))) as typeof structuredClone;
}

if (!Array.prototype.at) {
  Object.defineProperty(Array.prototype, 'at', {
    configurable: true,
    writable: true,
    value: function <T>(this: T[], i: number) {
      const n = Math.trunc(i) || 0;
      return this[n < 0 ? this.length + n : n];
    },
  });
}

if (!Array.prototype.findLastIndex) {
  Object.defineProperty(Array.prototype, 'findLastIndex', {
    configurable: true,
    writable: true,
    value: function <T>(this: T[], fn: (v: T, i: number, a: T[]) => unknown) {
      for (let i = this.length - 1; i >= 0; i--) if (fn(this[i], i, this)) return i;
      return -1;
    },
  });
}

export {};
