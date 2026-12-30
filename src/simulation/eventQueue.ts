interface Entry { at: number; order: number; run: () => void }

// Binary min-heap ordered by time, then by insertion, so equal-time events run in a fixed order.
export class EventQueue {
  private heap: Entry[] = []
  private order = 0

  push(at: number, run: () => void): void {
    const heap = this.heap
    const entry = { at, order: this.order++, run }
    let i = heap.length
    heap.push(entry)
    while (i > 0) {
      const parent = (i - 1) >> 1
      if (!before(entry, heap[parent])) break
      heap[i] = heap[parent]
      i = parent
    }
    heap[i] = entry
  }

  peekTime(): number {
    return this.heap.length > 0 ? this.heap[0].at : Infinity
  }

  pop(): Entry | undefined {
    const heap = this.heap
    const top = heap[0]
    const last = heap.pop()
    if (!top || !last || heap.length === 0) return top
    let i = 0
    for (;;) {
      let child = 2 * i + 1
      if (child >= heap.length) break
      if (child + 1 < heap.length && before(heap[child + 1], heap[child])) child++
      if (!before(heap[child], last)) break
      heap[i] = heap[child]
      i = child
    }
    heap[i] = last
    return top
  }
}

function before(a: Entry, b: Entry): boolean {
  return a.at < b.at || (a.at === b.at && a.order < b.order)
}
