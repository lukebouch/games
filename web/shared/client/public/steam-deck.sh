#!/usr/bin/env bash
# Puts Bonus Room in a Steam Deck's library, as a full-screen Chrome window. In Desktop Mode, open Konsole and run:
#   curl -fsSL https://games.lukebouch.com/steam-deck.sh | bash
# Running it again updates the launcher. To remove it, end the line with: | bash -s -- --uninstall
set -euo pipefail

URL=https://games.lukebouch.com
CHROME=com.google.Chrome
HOME_DIR="$HOME/.local/share/bonus-room"
PLAY="$HOME_DIR/play.sh"
ICON="$HOME_DIR/icon.svg"
LAUNCHER="$HOME/.local/share/applications/bonus-room.desktop"
# Inside Chrome's own folder, as its sandbox can't write elsewhere.
PROFILE="$HOME/.var/app/$CHROME/bonus-room"

stop() { echo "Not installed: $*" >&2; exit 1; }

# Steam's list of added games is binary, but holds the path of each as plain text.
in_steam() {
  local list
  for list in "$HOME"/.local/share/Steam/userdata/*/config/shortcuts.vdf; do
    if [ -f "$list" ] && grep -qaF "$PLAY" "$list"; then return 0; fi
  done
  return 1
}

get_chrome() {
  if ! flatpak info "$CHROME" >/dev/null 2>&1; then
    echo "Installing Chrome. This can take a few minutes."
    # For this user alone, which needs no password.
    flatpak remote-add --user --if-not-exists flathub https://dl.flathub.org/repo/flathub.flatpakrepo ||
      stop "couldn't reach Flathub. Check the internet connection and try again."
    flatpak install --user --noninteractive flathub "$CHROME" || stop "Chrome couldn't be installed."
  fi
  # Chrome finds controllers through udev, which its sandbox hides.
  flatpak override --user --filesystem=/run/udev:ro "$CHROME"
}

write_launcher() {
  mkdir -p "$HOME_DIR" "$(dirname "$LAUNCHER")"
  # Sound is allowed from the start because Chrome doesn't count a controller's button as a click. Steam ends Chrome
  # abruptly, so it is told not to offer to restore the page.
  cat >"$PLAY" <<PLAY_END
#!/usr/bin/env bash
exec flatpak run $CHROME --user-data-dir="$PROFILE" --no-first-run --no-default-browser-check \\
  --password-store=basic --hide-crash-restore-bubble --autoplay-policy=no-user-gesture-required --kiosk $URL
PLAY_END
  cat >"$ICON" <<'ICON_END'
<svg xmlns="http://www.w3.org/2000/svg" viewBox="-8 -8 48 48" fill="#292924">
  <rect x="-8" y="-8" width="48" height="48" rx="10" fill="#fff"/>
  <rect x="1" y="1" width="14" height="14" rx="4"/>
  <circle cx="24" cy="8" r="7"/>
  <rect x="1" y="17" width="14" height="14" rx="4"/>
  <path d="M22 17h4v5h5v4h-5v5h-4v-5h-5v-4h5z"/>
</svg>
ICON_END
  cat >"$LAUNCHER" <<LAUNCHER_END
[Desktop Entry]
Type=Application
Name=Bonus Room
Comment=Multiplayer games to play with friends
Exec="$PLAY"
Icon=$ICON
Categories=Game;
Terminal=false
LAUNCHER_END
  chmod +x "$PLAY" "$LAUNCHER"
}

add_to_steam() {
  if in_steam; then return 0; fi
  command -v steamos-add-to-steam >/dev/null || return 1
  echo "Adding it to Steam."
  # In the background: if Steam was closed this opens it, and may not return until it is closed again.
  steamos-add-to-steam "$LAUNCHER" >/dev/null 2>&1 &
  for _ in {1..30}; do
    if in_steam; then return 0; fi
    sleep 1
  done
  return 1
}

install() {
  command -v flatpak >/dev/null || stop "this needs Flatpak, which SteamOS comes with."
  get_chrome
  write_launcher
  echo
  if add_to_steam; then
    echo "Bonus Room is in your Steam library, under Non-Steam."
  else
    echo "Bonus Room is installed, but I couldn't confirm that Steam added it. Look in your library under Non-Steam."
    echo "If it isn't there, find Bonus Room in the start menu, right-click it and choose Add to Steam."
  fi
  echo "Return to Gaming Mode to play. If the controls do nothing, choose a Gamepad layout in its controller settings."
  echo "Steam + X opens the keyboard. To quit, press the Steam button and choose Exit Game."
}

uninstall() {
  rm -rf "$HOME_DIR" "$PROFILE"
  rm -f "$LAUNCHER"
  echo "Removed. Chrome is still installed. To take Bonus Room out of Steam, choose Manage > Remove non-Steam game."
}

# Last, so that a download cut short does nothing.
main() {
  [ "$(id -u)" != 0 ] || stop "run it without sudo."
  case "${1:-}" in
    '') install ;;
    --uninstall) uninstall ;;
    *) stop "unknown option $1" ;;
  esac
}
# Nothing it runs may read the rest of this script as its input.
main "$@" </dev/null
