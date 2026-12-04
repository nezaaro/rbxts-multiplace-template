import { Service, type OnStart } from "@flamework/core";
import { createPlayerStore } from "@rbxts/lyra";
import { Players } from "@rbxts/services";
import { t } from "@rbxts/t";
import Signal from "@rbxts/lemon-signal";

import { INITIAL_PLAYER_DATA, type PlayerData } from "../../shared/data-models/player-data";
import Log from "../../shared/logger";
import type { OnPlayerJoin, OnPlayerLeave } from "../hooks";

// Keep this name stable for existing player saves. Use a separate name for test data.
const STORE_NAME = "PlayerData";

const PLAYER_DATA_SCHEMA = t.strictInterface({
  settings: t.strictInterface({
    audio: t.strictInterface({
      music: t.number,
      soundEffects: t.number,
    }),
  }),
});

@Service()
export class DataService implements OnStart, OnPlayerJoin, OnPlayerLeave {
  public readonly loaded = new Signal<(player: Player, data: DeepReadonly<PlayerData>) => void>();
  public readonly updated = new Signal<(player: Player, data: DeepReadonly<PlayerData>) => void>();

  private readonly store = createPlayerStore({
    name: STORE_NAME,
    template: INITIAL_PLAYER_DATA,
    schema: PLAYER_DATA_SCHEMA,
  });

  private readonly loadedPlayers = new Set<Player>();
  private readonly pendingLoads = new Map<Player, Promise<void>>();

  public onStart(): void {
    game.BindToClose(() => this.store.closeAsync());
  }

  public onPlayerJoin(player: Player): void {
    this.pendingLoads.set(player, this.loadPlayer(player));
  }

  public onPlayerLeave(player: Player): void {
    task.spawn(async () => {
      const pendingLoad = this.pendingLoads.get(player);
      if (pendingLoad !== undefined) {
        await pendingLoad;
      }

      if (this.loadedPlayers.delete(player)) {
        try {
          await this.store.unload(player);
        } catch (error) {
          Log.warning(`[DataService] Failed to unload ${player.UserId}: ${tostring(error)}`);
        }
      }

      this.pendingLoads.delete(player);
    });
  }

  public isLoaded(player: Player): boolean {
    return this.loadedPlayers.has(player);
  }

  /** Async form for callers already using promises/async functions. */
  public async get(player: Player): Promise<DeepReadonly<PlayerData>> {
    this.assertLoaded(player);
    return this.store.get(player);
  }

  /** Synchronous form; only call after isLoaded(player) is true. */
  public getAsync(player: Player): DeepReadonly<PlayerData> {
    this.assertLoaded(player);
    return this.store.getAsync(player);
  }

  /** Wait for this player's initial load to finish, then return a read-only profile view. */
  public async waitForLoaded(player: Player): Promise<DeepReadonly<PlayerData>> {
    const pendingLoad = this.pendingLoads.get(player);
    if (pendingLoad !== undefined) {
      await pendingLoad;
    }

    return this.get(player);
  }

  /** Mutate data on the server. Return false from the callback to abort the update. */
  public async update(
    player: Player,
    transform: (data: PlayerData) => boolean,
  ): Promise<boolean> {
    this.assertLoaded(player);

    const committed = await this.store.update(player, transform);
    if (committed) {
      this.updated.Fire(player, this.store.getAsync(player));
    }

    return committed;
  }

  /**
   * Atomic multi-player transaction (useful for trades/transfers).
   * All participating profiles must already be loaded.
   */
  public async transact(
    players: Player[],
    transform: (state: Map<Player, PlayerData>) => boolean,
  ): Promise<boolean> {
    for (const player of players) {
      this.assertLoaded(player);
    }

    const committed = await this.store.tx(players, transform);
    if (committed) {
      for (const player of players) {
        this.updated.Fire(player, this.store.getAsync(player));
      }
    }

    return committed;
  }

  /** Force an immediate save; Lyra also saves data periodically. */
  public async save(player: Player): Promise<void> {
    this.assertLoaded(player);
    await this.store.save(player);
  }

  private async loadPlayer(player: Player): Promise<void> {
    try {
      await this.store.load(player);
    } catch (error) {
      // Lyra's PlayerStore handles data-load failures by kicking the affected player.
      Log.warning(`[DataService] Failed to load ${player.UserId}: ${tostring(error)}`);
      return;
    }

    // A player may leave while their data is loading.
    if (player.Parent !== Players) {
      try {
        await this.store.unload(player);
      } catch (error) {
        Log.warning(`[DataService] Cleanup after late load failed for ${player.UserId}: ${tostring(error)}`);
      }
      return;
    }

    this.loadedPlayers.add(player);
    this.loaded.Fire(player, this.store.getAsync(player));
  }

  private assertLoaded(player: Player): void {
    if (!this.loadedPlayers.has(player)) {
      error(`[DataService] Player data is not loaded for ${player.UserId}. Wait for the loaded signal first.`, 2);
    }
  }
}
