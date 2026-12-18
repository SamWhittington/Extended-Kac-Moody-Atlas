/** Growable store of Int32 vectors with constant-time lookup (open addressing, linear probing). */
export class VectorTable {
  count = 0;
  data: Int32Array;
  private slots: Int32Array;

  constructor(
    readonly dim: number,
    capacity = 1024,
  ) {
    this.data = new Int32Array(capacity * dim);
    this.slots = new Int32Array(tableSize(capacity)).fill(-1);
  }

  /** Index of the vector `v` (at `offset`), or −1. */
  find(v: Int32Array, offset = 0): number {
    const mask = this.slots.length - 1;
    for (let s = this.hash(v, offset) & mask; ; s = (s + 1) & mask) {
      const k = this.slots[s];
      if (k < 0 || this.equals(k, v, offset)) return k;
    }
  }

  /** Index of `v`, inserting it if new; `added` tells which. */
  insert(v: Int32Array, offset = 0): { index: number; added: boolean } {
    if ((this.count + 1) * 2 > this.slots.length) this.rehash(this.slots.length * 2);
    const mask = this.slots.length - 1;
    let s = this.hash(v, offset) & mask;
    for (; this.slots[s] >= 0; s = (s + 1) & mask) {
      if (this.equals(this.slots[s], v, offset)) return { index: this.slots[s], added: false };
    }
    if ((this.count + 1) * this.dim > this.data.length) {
      const grown = new Int32Array(this.data.length * 2);
      grown.set(this.data);
      this.data = grown;
    }
    this.data.set(v.subarray(offset, offset + this.dim), this.count * this.dim);
    this.slots[s] = this.count;
    return { index: this.count++, added: true };
  }

  /** Drop every vector from `count` on. */
  truncate(count: number): void {
    this.count = count;
    this.rehash(this.slots.length);
  }

  vectors(): Int32Array {
    return this.data.slice(0, this.count * this.dim);
  }

  private hash(v: Int32Array, offset: number): number {
    let h = 0x811c9dc5;
    for (let i = 0; i < this.dim; i++) h = Math.imul(h ^ v[offset + i], 0x01000193);
    h ^= h >>> 16;
    h = Math.imul(h, 0x85ebca6b);
    return h ^ (h >>> 13);
  }

  private equals(k: number, v: Int32Array, offset: number): boolean {
    const base = k * this.dim;
    for (let i = 0; i < this.dim; i++) if (this.data[base + i] !== v[offset + i]) return false;
    return true;
  }

  private rehash(size: number): void {
    this.slots = new Int32Array(size).fill(-1);
    const mask = size - 1;
    for (let k = 0; k < this.count; k++) {
      let s = this.hash(this.data, k * this.dim) & mask;
      while (this.slots[s] >= 0) s = (s + 1) & mask;
      this.slots[s] = k;
    }
  }
}

function tableSize(capacity: number): number {
  let n = 16;
  while (n < capacity * 2) n *= 2;
  return n;
}
