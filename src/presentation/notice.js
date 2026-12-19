export function announce(game, str, d = 1.6) {
  game.ui.notice = str;
  game.ui.ttl = d;
}
