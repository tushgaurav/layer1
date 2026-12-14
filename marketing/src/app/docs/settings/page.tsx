import type { Metadata } from "next";
import Link from "next/link";
import { Code } from "@/components/docs/Code";

export const metadata: Metadata = {
  title: "Settings",
};

type Row = { key: string; def: string; text: React.ReactNode; yaml?: boolean };

// Every setting, grouped the way OctoPrint's Settings → Layer1 Touch UI form groups them.
// yaml: not in the form, only in config.yaml.
const GROUPS: { id: string; title: string; rows: Row[] }[] = [
  {
    id: "printer",
    title: "Printer",
    rows: [
      {
        key: "printer.name",
        def: "from OctoPrint",
        text: "Shown on Home, the lock screen and the pairing screen. Empty uses the name of OctoPrint's printer profile.",
      },
      {
        key: "printer.zMovesBed",
        def: "false",
        text: "Turn on if Z moves the bed rather than the nozzle (most CoreXY printers). Move then says Bed Up / Bed Down, and After Print says Lower Bed instead of Raise Z.",
      },
      {
        key: "printer.buildVolume / origin",
        def: "from OctoPrint",
        text: "[width, depth, height] in mm, and lowerleft or center. Set them in OctoPrint's printer profile (Settings → Printer Profiles). Level Bed and After Print use them to stay inside the bed.",
        yaml: true,
      },
    ],
  },
  {
    id: "temperatures",
    title: "Temperatures",
    rows: [
      {
        key: "presets",
        def: "PLA 200/60, PETG 235/75, TPU 225/50, ABS 245/100",
        text: "The preset buttons on Heat (nozzle/bed °C), in order. The first is also where + starts from a cold heater.",
      },
      {
        key: "limits.nozzleMax / bedMax",
        def: "250 / 100",
        text: "The highest target Layer1 allows. Hotends with a PTFE-lined throat shouldn't go above about 250 °C; raise it if yours is all-metal.",
      },
      {
        key: "limits.minExtrudeTemp",
        def: "170",
        text: "Below this, Layer1 refuses to extrude or retract, like the firmware's cold-extrusion limit.",
      },
    ],
  },
  {
    id: "filament",
    title: "Filament",
    rows: [
      {
        key: "filament.bowdenLength",
        def: "420",
        text: (
          <>
            <strong>Measure yours.</strong> On a Bowden setup, the length of the tube from the
            extruder to the hotend. On a direct-drive extruder, the length from the extruder gears to
            the nozzle (a few tens of mm). Load feeds this fast, then purges slowly.
          </>
        ),
      },
      {
        key: "filament.fastFeed / purgeFeed",
        def: "1500 / 240",
        text: "Feed speeds in mm/min. Many stock firmwares cap the extruder at 1500 (25 mm/s).",
      },
      { key: "filament.purgeLength", def: "60", text: "How much the purge pushes through, in mm." },
      { key: "filament.unloadExtra", def: "30", text: "Unload pulls back the feed length plus this, in mm." },
    ],
  },
  {
    id: "move",
    title: "Move and Level Bed",
    rows: [
      {
        key: "move.steps",
        def: "0.1, 1, 10, 50",
        text: "The step sizes on Move, in mm. The chosen step is both the jog distance and the extrude/retract length.",
        yaml: true,
      },
      {
        key: "level.inset",
        def: "30",
        text: "How far (mm) the corner spots sit in from the bed's edges. Set it so the nozzle stops over each levelling knob.",
      },
      {
        key: "level.paperZ / clearance",
        def: "0 / 5",
        text: "The Z height (mm) for the paper test, and how far Z goes up before moving between spots and when you leave the page.",
        yaml: true,
      },
    ],
  },
  {
    id: "after-print",
    title: "After Print",
    rows: [
      {
        key: "afterPrint.coolDown / lowerBed",
        def: "true / true",
        text: "After every print that finishes, switch the heaters, fan and motors off, and move Z out of the way. A choice made on the screen (Tune → After Print) wins.",
        yaml: true,
      },
      {
        key: "afterPrint.lowerBedBy",
        def: "100",
        text: "How far (mm) Z moves. It never goes past the top of the build volume.",
      },
      {
        key: "afterPrint.shutdownSeconds",
        def: "60",
        text: "The countdown before Shut Down Pi shuts down, which the screen can cancel. Uses OctoPrint's shutdown command (Settings → Server → Commands).",
      },
    ],
  },
  {
    id: "maintenance",
    title: "Maintenance",
    rows: [
      {
        key: "maintenance.tasks",
        def: "Lubricate Z screw 100, Check belt tension 100, Check screws and wheels 200, Replace nozzle 500",
        text: "Each task is due after that many hours of printing, counted from the print history since it was last marked done. A new task starts at 0 h. Tasks are matched by name, so renaming one starts its count again.",
      },
    ],
  },
  {
    id: "webcam",
    title: "Webcam",
    rows: [
      { key: "webcam.enabled", def: "true", text: "Show the camera on Home." },
      {
        key: "webcam.snapshot / stream",
        def: "/webcam/?action=snapshot / …stream",
        text: "OctoPi's default webcam URLs. The stream is only used full screen; Home refreshes the snapshot.",
      },
      { key: "webcam.snapshotSeconds", def: "3", text: "How often Home refreshes the snapshot." },
      { key: "webcam.flipH / flipV / rotate90", def: "false", text: "Camera orientation." },
    ],
  },
  {
    id: "screen",
    title: "Screen Defaults",
    rows: [
      {
        key: "ui.themeName",
        def: "graphite",
        text: (
          <>
            Choose graphite, blueprint, foundry, bloom, tide or arcade.{" "}
            <Link href="/docs/themes">Compare the themes</Link>.
          </>
        ),
      },
      {
        key: "ui.theme",
        def: "dark",
        text: "Choose dark or light for any theme. Try light on panels with greyish blacks.",
      },
      { key: "ui.clock24", def: "false", text: "24-hour clock." },
      {
        key: "ui.autoLockMinutes",
        def: "0",
        text: "Lock the screen after this many minutes without a touch. 0 never locks.",
      },
      {
        key: "ui.sleepMinutes",
        def: "0",
        text: "Turn the screen black after this many minutes without a touch. 0 never sleeps.",
      },
      {
        key: "ui.brightness",
        def: "100",
        text: "Percent, 30–100. SPI panels can't dim their backlight, so this darkens the picture instead.",
        yaml: true,
      },
      {
        key: "ui.quickInfoSeconds",
        def: "15",
        text: "Quick Info closes itself after this many seconds. 0 keeps it open until tapped.",
        yaml: true,
      },
      {
        key: "speedModes",
        def: "Quiet 50, Normal 100, Sport 125, Turbo 150",
        text: "The speed presets in Tune, as a percentage of the sliced speed (M220).",
        yaml: true,
      },
    ],
  },
];

export default function Settings() {
  return (
    <>
      <h1>Settings</h1>
      <p className="docs-lede">
        Most settings are in OctoPrint under <strong>Settings → Layer1 Touch UI</strong>. When you save,
        open screens reload by themselves.
      </p>
      <p>
        A few, marked <span className="docs-tag">config.yaml</span>, aren&rsquo;t in the form. Set
        them in OctoPrint&rsquo;s <code>~/.octoprint/config.yaml</code> under{" "}
        <code>plugins: layer1:</code>, then restart OctoPrint:
      </p>
      <Code label="~/.octoprint/config.yaml">{`
plugins:
  layer1:
    move:
      steps: [0.1, 1, 10, 50]
    speedModes:
    - {name: Quiet, factor: 50}
    - {name: Normal, factor: 100}
`}</Code>
      <p>
        Choices made on the screen itself (theme, brightness, sleep, lock, After Print) are
        remembered on that screen and win over these defaults.
      </p>

      {GROUPS.map((g) => (
        <section key={g.id}>
          <h2 id={g.id}>{g.title}</h2>
          <div className="docs-table">
            <table>
              <thead>
                <tr>
                  <th>Setting</th>
                  <th>Default</th>
                  <th>Meaning</th>
                </tr>
              </thead>
              <tbody>
                {g.rows.map((r) => (
                  <tr key={r.key}>
                    <td>
                      <code>{r.key}</code>
                      {r.yaml && <span className="docs-tag">config.yaml</span>}
                    </td>
                    <td>{r.def}</td>
                    <td>{r.text}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}

      <h2 id="older-versions">Coming from an older version</h2>
      <p>
        Earlier versions kept settings in <code>~/.octoprint/data/layer1/config.json</code>. If that
        file is there, Layer1 copies whatever differs from the defaults into OctoPrint&rsquo;s
        settings once, at startup, and renames it <code>config.json.imported</code>. The build
        volume and origin aren&rsquo;t copied: they come from OctoPrint&rsquo;s printer profile.
      </p>
    </>
  );
}
