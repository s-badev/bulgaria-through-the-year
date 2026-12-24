// While the photographs of a chosen moment are loading, the frame on screen stays.
// `next()` says what to do with this frame: 'hold' it, 'reveal' the finished new one, or just 'draw'.
export class PhotoHold {
  constructor(limit = 8000) { this.limit = limit; this.since = null; this.seen = new Set(); this.holding = false; }
  next(missing, now) {
    if (!missing.length) { this.since = null; this.seen.clear(); }
    // Another choice needs other photographs: it gets its own time limit.
    else if (missing.some(id => !this.seen.has(id))) { this.since = now; for (const id of missing) this.seen.add(id); }
    const hold = missing.length > 0 && now - this.since < this.limit; // never freeze for good on a dead connection
    const reveal = this.holding && !hold;
    this.holding = hold;
    return hold ? 'hold' : reveal ? 'reveal' : 'draw';
  }
}
