/** +10% per 30 active seconds, smoothly rising to 2.2x after six minutes. */
export function timeSpeedMultiplier(seconds: number): number {
  return Math.min(2.2, 1 + Math.max(0, seconds) / 300);
}

interface GridBrick { row: number; col: number; dead: boolean }

/** Logical grid membership survives brick-array cleanup and multi-hit attacks. */
export class SiegeGrid<T extends GridBrick> {
  private members = new Set<T>();
  add(brick: T): void { this.members.add(brick); }
  remove(brick: T): void { this.members.delete(brick); }
  reset(): void { this.members.clear(); }

  /** One advance per resolution, even if rows and columns clear together.
   * Empty lanes never count; discarded/offscreen bricks must be removed first.
   */
  consumeClear(): boolean {
    const rows = new Map<number, boolean>();
    const columns = new Map<number, boolean>();
    for (const brick of this.members) {
      rows.set(brick.row, (rows.get(brick.row) ?? true) && brick.dead);
      columns.set(brick.col, (columns.get(brick.col) ?? true) && brick.dead);
    }
    const cleared = [...rows.values(), ...columns.values()].some(Boolean);
    for (const brick of this.members) if (brick.dead) this.members.delete(brick);
    return cleared;
  }
}
