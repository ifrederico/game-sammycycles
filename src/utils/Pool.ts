/** Object pool. Keeps the main loop free of garbage. */
export class Pool<T> {
  private free: T[] = [];
  private readonly create: () => T;
  created = 0;

  constructor(create: () => T, prewarm = 0) {
    this.create = create;
    for (let i = 0; i < prewarm; i++) {
      this.free.push(create());
      this.created++;
    }
  }

  take(): T {
    const item = this.free.pop();
    if (item !== undefined) return item;
    this.created++;
    return this.create();
  }

  give(item: T): void {
    this.free.push(item);
  }

  giveAll(items: T[]): void {
    for (let i = 0; i < items.length; i++) this.free.push(items[i]!);
    items.length = 0;
  }
}
