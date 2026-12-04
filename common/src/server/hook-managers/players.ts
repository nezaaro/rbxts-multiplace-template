import { Modding, Service, type OnStart } from "@flamework/core";
import { Players } from "@rbxts/services";

import type { OnPlayerJoin, OnPlayerLeave } from "../hooks";

@Service({ loadOrder: 1 })
export class PlayerLifecycleService implements OnStart {
  private readonly joinListeners = new Set<OnPlayerJoin>();
  private readonly leaveListeners = new Set<OnPlayerLeave>();
  private readonly activePlayers = new Set<Player>();

  public onStart(): void {
    Modding.onListenerAdded<OnPlayerJoin>((listener) => {
      this.joinListeners.add(listener);
      for (const player of this.activePlayers) {
        this.runJoin(listener, player);
      }
    });
    Modding.onListenerRemoved<OnPlayerJoin>((listener) => {
      this.joinListeners.delete(listener);
    });

    Modding.onListenerAdded<OnPlayerLeave>((listener) => {
      this.leaveListeners.add(listener);
    });
    Modding.onListenerRemoved<OnPlayerLeave>((listener) => {
      this.leaveListeners.delete(listener);
    });

    Players.PlayerAdded.Connect((player) => this.addPlayer(player));
    Players.PlayerRemoving.Connect((player) => this.removePlayer(player));

    for (const player of Players.GetPlayers()) {
      this.addPlayer(player);
    }
  }

  private addPlayer(player: Player): void {
    if (this.activePlayers.has(player)) return;

    this.activePlayers.add(player);
    for (const listener of this.joinListeners) {
      this.runJoin(listener, player);
    }
  }

  private removePlayer(player: Player): void {
    if (!this.activePlayers.delete(player)) return;

    for (const listener of this.leaveListeners) {
      task.spawn(() => listener.onPlayerLeave(player));
    }
  }

  private runJoin(listener: OnPlayerJoin, player: Player): void {
    task.spawn(() => listener.onPlayerJoin(player));
  }
}
