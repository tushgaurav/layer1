#!/usr/bin/env bash
# Put Layer1 on the Pi's own screen in one go: the screen driver, then the kiosk
# (a minimal X11 running only Chromium, started at boot). It ships inside the
# plugin, so it always matches the installed version. OctoPrint shows the exact
# path under Settings -> Layer1 Touch UI. Safe to re-run.
#
#   sudo bash install.sh                      3.5" ILI9486 screen (Waveshare (A) and clones), landscape
#   sudo bash install.sh piscreen 270         the same, landscape upside down (0/180 = portrait)
#   sudo bash install.sh waveshare35a [rot]   Waveshare's own overlay (copy waveshare35a.dtbo first)
#   sudo bash install.sh pitft35r [rot]       Adafruit PiTFT 3.5" resistive (no Adafruit installer needed)
#   sudo bash install.sh none                 leave the screen alone (HDMI, or a driver you set up)
#
# Then reboot. Guide: https://layer1.nodebench.com/docs
set -euo pipefail

usage() { sed -n '2,13p' "$0" | sed 's/^# \{0,1\}//'; }

SCREEN="${1:-piscreen}"
ROT="${2:-90}"
case "$SCREEN" in
  piscreen|waveshare35a|pitft35r|none) ;;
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

# The PiTFT's touch controller ignores the display's rotate=, so give it a matching
# matrix. Only when none is saved yet: never overwrite a calibration.
if [[ "$SCREEN" == pitft35r ]]; then
  case "$ROT" in
    90) TM="0 1 0 -1 0 1 0 0 1" ;;
    270) TM="0 -1 1 1 0 0 0 0 1" ;;
    *) TM="" ;;
  esac
  CUR="$(. /etc/layer1-kiosk.conf 2>/dev/null; echo "${TOUCH_MATRIX:-}")"
  if [[ -n "$CUR" ]]; then
    echo "    keeping your saved touch matrix. If touch is off after the reboot: sudo layer1-kiosk calibrate"
  elif [[ -n "$TM" ]]; then
    /usr/local/bin/layer1-kiosk set-touch "$TM" >/dev/null
    echo "    touch matrix for rotation $ROT saved"
  else
    echo "    portrait rotation: set up touch after the reboot with  sudo layer1-kiosk calibrate"
  fi
fi

echo
echo "All set. Reboot to start the screen:  sudo reboot"
echo "Then click Allow on the pairing request in OctoPrint's web page."
