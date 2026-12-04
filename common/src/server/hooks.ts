/** Called once for each player entering the server. */
export interface OnPlayerJoin {
  onPlayerJoin(player: Player): void;
}

/** Called once for each player leaving the server. */
export interface OnPlayerLeave {
  onPlayerLeave(player: Player): void;
}
