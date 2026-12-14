import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Using Layer1",
};

export default function Using() {
  return (
    <>
      <h1>Using Layer1</h1>
      <p className="docs-lede">
        Five screens on the rail down the side, a status bar along the top, and a few pages that
        open over them.
      </p>

      <h2 id="home">Home</h2>
      <ul>
        <li>
          <strong>Camera:</strong> tap it for full screen. <strong>Live / 3D</strong> switches to a 3D
          view drawn from the G-code: printed layers solid, the layer being printed highlighted, the
          rest faint. When idle it shows the last print. Tap it for full screen and drag to rotate.
          Files on the SD card or over 64&nbsp;MB show the slicer picture instead. Your choice is
          remembered.
        </li>
        <li>
          <strong>Progress:</strong> a layer-stack gauge, time left, finish time, height and speed.
        </li>
        <li>
          <strong>Buttons:</strong> Pause, Tune and Stop while printing; Preheat, Home and Print when
          idle; Print Again after a print finishes.
        </li>
      </ul>

      <h2 id="files">Files</h2>
      <p>
        OctoPrint&rsquo;s file library, with slicer thumbnails and folders. Sort by{" "}
        <strong>Recent</strong>, <strong>Name</strong>, or print time (<strong>Shortest</strong> /{" "}
        <strong>Longest</strong>), and switch between a list and a grid with the button next to
        Refresh. Both choices are remembered. Tap a file for its details, then{" "}
        <strong>Print</strong>.
      </p>
      <p>
        Thumbnails are the pictures your slicer saves into the G-code. OctoPrint reads them
        itself, and Layer1 also shows the ones from the{" "}
        <a href="https://plugins.octoprint.org/plugins/prusaslicerthumbnails/">
          Slicer Thumbnails
        </a>{" "}
        plugin. Files without one show a placeholder.
      </p>

      <h2 id="heat">Heat</h2>
      <p>
        Nozzle and bed, with ±5° buttons. Tap a target to type an exact one on the keypad. The
        presets (PLA, PETG, TPU, ABS and Cool) set both at once; change them in{" "}
        <Link href="/docs/settings#temperatures">Settings</Link>. Each heater has a 10-minute
        sparkline. Tap it for a bigger graph of nozzle and bed over 5, 10 or 30 minutes, and drag
        along it to read any moment.
      </p>

      <h2 id="move">Move</h2>
      <p>
        An XY pad, Z (or <strong>Bed Up</strong> / <strong>Bed Down</strong> if{" "}
        <Link href="/docs/settings#printer">Z moves the bed</Link>), steps from 0.1 to 50&nbsp;mm,
        extrude and retract, and Motors Off. <strong>Level Bed</strong> moves the nozzle to each
        corner for the paper test. Move is locked while printing.
      </p>

      <h2 id="more">More</h2>
      <ul>
        <li>
          <strong>Filament:</strong> load, unload and purge, using your{" "}
          <Link href="/docs/settings#filament">feed length</Link>.
        </li>
        <li>
          <strong>Tune:</strong> speed modes, flow rate and the part fan, during a print.
        </li>
        <li>
          <strong>History:</strong> every print that finished, failed or was stopped, with totals and
          Print Again. Prints from before Layer1 was installed are imported from OctoPrint.
        </li>
        <li>
          <strong>Maintenance:</strong> tasks like oiling the Z screw, each due after so many hours
          of printing. More gets a dot when one is due, and <strong>Mark Done</strong> starts its
          count again.
        </li>
        <li>
          <strong>Printer:</strong> the connection to the printer.
        </li>
        <li>
          <strong>System:</strong> restart OctoPrint, reboot or shut down, reload the screen, and
          unpair.
        </li>
        <li>
          In <strong>Display</strong>, tap the current theme to preview all six. Choose{" "}
          <strong>Dark</strong> or <strong>Light</strong> to see every preview in that mode.
          Each tap applies immediately. This screen remembers the theme and mode separately.
          Display also has brightness, screen sleep and touch calibration. In a phone or tablet
          browser, <strong>Full Screen</strong> hides the address bar. On an iPhone, add Layer1
          to the Home Screen instead and open it from there.
        </li>
        <li>
          <strong>Lock:</strong> shows the print big enough to read across the room. Hold to unlock.
          It can lock by itself after 1, 5 or 15 minutes.
        </li>
      </ul>

      <h2 id="status-bar">Status bar and Quick Info</h2>
      <p>
        Tap the status bar for <strong>Quick Info</strong>: nozzle and bed, the job, fan, speed,
        flow and Z, the printer connection, the network, and the Pi (CPU temperature, under-voltage,
        free disk, uptime). Tap anywhere to close it.
      </p>
      <p>
        Tap the Wi-Fi icon for the <strong>Network</strong> page: Wi-Fi or Ethernet details, the IP
        address, and QR codes that open OctoPrint and Layer1 on your phone.
      </p>

      <h2 id="after-a-print">After a print</h2>
      <p>
        When a print finishes, a card shows a camera photo of the part, the time taken against the
        estimate, filament used and the bed cooling down, with Print Again. After Print (in Tune)
        can switch the heaters, fan and motors off and move Z out of the way after every print.
      </p>
      <p>
        If the screen is set to sleep, a print finishing, failing or pausing wakes it.
      </p>
    </>
  );
}
