import { Builder } from '../types';

export class BuilderManager {
  private builders: Builder[] = [];

  public setBuilders(builders: Builder[]) {
    this.builders = builders.map(b => ({ ...b }));
  }

  public getAllBuilders(): Builder[] {
    return [...this.builders];
  }

  public getFreeBuilder(): Builder | null {
    return this.builders.find(b => !b.isBusy) || null;
  }

  public assignBuilder(buildingId: string, durationSeconds: number): boolean {
    const builder = this.getFreeBuilder();
    if (!builder) return false;

    builder.isBusy = true;
    builder.currentBuildingId = buildingId;
    builder.freeAtTime = Date.now() + durationSeconds * 1000;
    return true;
  }

  public freeBuilderForBuilding(buildingId: string): void {
    const builder = this.builders.find(b => b.currentBuildingId === buildingId);
    if (builder) {
      builder.isBusy = false;
      builder.currentBuildingId = null;
      builder.freeAtTime = null;
    }
  }

  public update(): boolean {
    let changed = false;
    const now = Date.now();
    for (const builder of this.builders) {
      if (builder.isBusy && builder.freeAtTime !== null && now >= builder.freeAtTime) {
        builder.isBusy = false;
        builder.freeAtTime = null;
        builder.currentBuildingId = null;
        changed = true;
      }
    }
    return changed;
  }

  public getBusyCount(): number {
    return this.builders.filter(b => b.isBusy).length;
  }

  public getFreeCount(): number {
    return this.builders.filter(b => !b.isBusy).length;
  }
}
