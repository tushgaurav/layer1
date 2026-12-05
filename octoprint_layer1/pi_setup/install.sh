#!/usr/bin/env bash
# Put Layer1 on the Pi's own screen in one go: the screen driver, then the kiosk
# (a minimal X11 running only Chromium, started at boot). It ships inside the
# plugin, so it always matches the installed version. OctoPrint shows the exact
# path under Settings -> Layer1 Touch UI. Safe to re-run.
#
#   sudo bash install.sh                      3.5" ILI9486 screen (Waveshare (A) and clones), landscape
#   sudo bash install.sh piscreen 270         the same, landscape upside down (0/180 = portrait)
#   sudo bash install.sh waveshare35a [rot]   Waveshare's own overlay (copy waveshare35a.dtbo first)
#   sudo bash install.sh none                 leave the screen alone (HDMI, or a driver you set up)
#
# Then reboot. Guide: https://layer1.nodebench.com/docs
set -euo pipefail

usage() { sed -n '2,13p' "$0" | sed 's/^# \{0,1\}//'; }

SCREEN="${1:-piscreen}"
ROT="${2:-90}"
case "$SCREEN" in
  piscreen|waveshare35a|none) ;;
  -h|--help|help) usage; exit 0 ;;
  *) usage >&2; exit 1 ;;
esac

if [[ $EUID -ne 0 ]]; then
  echo "Run with sudo:  sudo bash $0 $*" >&2
  exit 1
fi
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "==> Step 1 of 2: screen driver ($SCREEN)"
if [[ "$SCREEN" == none ]]; then
  echo "    skipped"
else
  bash "$HERE/setup-screen.sh" "$SCREEN" "$ROT"
fi

echo
echo "==> Step 2 of 2: kiosk"
bash "$HERE/install-kiosk.sh"

echo
echo "All set. Reboot to start the screen:  sudo reboot"
echo "Then click Allow on the pairing request in OctoPrint's web page."
