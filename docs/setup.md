# Layer1 — developer notes

**Setting Layer1 up, using it, its settings and troubleshooting are in the user docs at
[layer1.nodebench.com/docs](https://layer1.nodebench.com/docs)** (source:
`marketing/src/app/docs/`). This file is for working on Layer1 itself.

![screens: home while printing, files, temperature, move](preview.png)

## How it fits together

```
┌──────────── Raspberry Pi (OctoPi) ──────────────────────────────────────┐
│                                                                          │
│  3.5" SPI screen ◄── X11 (no desktop) ◄── Chromium kiosk                 │
│                                              │  http://127.0.0.1/plugin/layer1/
│                                              ▼                           │
│  OctoPrint ──► plugin "Layer1": serves the touch app (static)            │
│      ▲  REST API + push socket, authenticated with an app key            │
│      └──────────── USB ──────────► Your 3D printer                       │
└──────────────────────────────────────────────────────────────────────────┘
```

* **`octoprint_layer1/`** – the OctoPrint plugin. It only serves the web app; every printer
  action goes through OctoPrint's normal API, so OctoPrint's permissions, safety
  checks and your existing plugins all still apply. The app pairs itself with
  OctoPrint using OctoPrint's *Application Keys* flow (you click **Allow** once).
* **`octoprint_layer1/pi_setup/`** – the Pi installer, shipped inside the plugin so it always
  matches the installed version. `install.sh` runs `setup-screen.sh` (screen driver in
  `config.txt`) and then `install-kiosk.sh` (Xorg + Chromium + the `layer1-kiosk` service, from
  `kiosk_files/`). Settings → Layer1 Touch UI shows the command with the real path
  (`get_template_vars` → `plugin_layer1_install_script`). `.gitattributes` keeps these files LF
  so a wheel built on Windows still runs on the Pi.
* **`tools/deploy.ps1`** – copies the plugin to the Pi from Windows and installs it with
  `tools/install-plugin.sh`; `-Kiosk` also installs the kiosk.

Graphite uses Geist for text and Geist Mono for live readings. All theme fonts and
[Lucide](https://lucide.dev) icons are bundled in the plugin, so the Pi needs no internet. To add an icon, see
[Development](../README.md#development) in the main README.

## Try it on your PC (no printer needed)

```powershell
python tools/serve.py 8765
```

Open <http://localhost:8765/index.html?demo=printing>. Other scenarios:
`?demo`, `?demo=paused`, `?demo=finished`, `?demo=heating`, `?demo=offline`,
`?demo=error`. Jump to a screen with `&page=files|heat|move|more|calibrate`, open a
page with `&sheet=temps|history|maintenance|lock|locked|finished|asleep` (and the others listed at
the top of `app.js`). Try `&themeName=blueprint&theme=light` to open Blueprint in light mode.
More → Display lets you pick a theme and mode. Each saved choice overrides its URL option.
Resize the window to see the layout adapt; at 480×320 it is exactly what the 3.5" screen shows.

## Develop on a Pi

```powershell
.\tools\deploy.ps1          # copy to ~/layer1 on the Pi and install the plugin from there
.\tools\deploy.ps1 -Kiosk   # also install the kiosk
```

Then on the Pi, the installer and diagnostics are in `~/layer1/octoprint_layer1/pi_setup/`.

## Status

| Part | Tested |
|---|---|
| Layer1 in a browser (every screen, demo mode) | ✅ Chrome at 480×320; headless Chromium at 800×480, 1024×600, 844×390 (phone sideways) and 1440×900 |
| Plugin + UI against real OctoPrint 2.0.2 (virtual printer): pairing, socket, commands, bad-key → re-pair | ✅ |
| UI on a real 3.5" panel (Pi 4, Raspberry Pi OS trixie, LCD-show `tft35a`, Chromium kiosk, demo mode) | ✅ Renders 1:1 on the ILI9486 panel. Touch not checked yet |
| Kiosk service, X11 on the SPI framebuffer, touch matrix | ⚠️ Written for Raspberry Pi OS (Bullseye/Bookworm), not yet run on a Pi |
| `install.sh` / `setup-screen.sh` overlays | ⚠️ Depends on your exact screen; the docs list fallbacks |
| Filament load/unload lengths | ⚠️ Measure your Bowden tube before the first load |
