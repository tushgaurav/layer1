import type { Metadata } from "next";
import Link from "next/link";
import { Code } from "@/components/docs/Code";

export const metadata: Metadata = {
  title: "Troubleshooting",
};

export default function Troubleshooting() {
  return (
    <>
      <h1>Troubleshooting</h1>
      <p className="docs-lede">
        Start with the status in OctoPrint under <strong>Settings → Layer1 Touch UI</strong>: it shows
        whether the kiosk is installed and running, and whether a screen is paired.
      </p>

      <h2 id="screen-white">The screen is white or blank</h2>
      <p>
        The screen driver isn&rsquo;t loaded. Check what the Pi sees (<code>$L1</code> is{" "}
        <Link href="/docs/screens">the installer&rsquo;s folder</Link>):
      </p>
      <Code>{`sudo bash "$L1/check-screen.sh" test`}</Code>
      <p>
        If there&rsquo;s no coloured static, try{" "}
        <Link href="/docs/screens#waveshare">Waveshare&rsquo;s driver</Link>, and make sure you
        rebooted after running the installer.
      </p>

      <h2 id="console">The screen shows the console, not Layer1</h2>
      <p>The kiosk isn&rsquo;t running, or picked the wrong display. Look at its log:</p>
      <Code>{`layer1-kiosk logs`}</Code>
      <p>
        Find the line <code>layer1-kiosk: using /dev/fbN</code>. If it picked the wrong
        framebuffer, set <code>FBDEV=&quot;/dev/fb1&quot;</code> in{" "}
        <code>/etc/layer1-kiosk.conf</code> and run <code>sudo layer1-kiosk restart</code>.
      </p>

      <h2 id="touch">Taps land in the wrong place</h2>
      <p>
        Run <code>sudo layer1-kiosk calibrate</code>, or use one of the{" "}
        <Link href="/docs/screens#touch">quick touch fixes</Link>.
      </p>

      <h2 id="no-octoprint">The screen says &ldquo;No OctoPrint&rdquo;</h2>
      <p>OctoPrint isn&rsquo;t running, or is still starting. Check it with:</p>
      <Code>{`sudo service octoprint status`}</Code>

      <h2 id="pairing">Stuck on pairing</h2>
      <p>
        The request only appears in a logged-in OctoPrint tab. Open or refresh OctoPrint, then tap{" "}
        <strong>Ask Again</strong> on the screen. Requests expire after a while.
      </p>

      <h2 id="camera">Camera offline</h2>
      <p>
        Check that <code>http://octopi.local/webcam/?action=snapshot</code> shows a picture. If your
        camera is elsewhere, change the <Link href="/docs/settings#webcam">webcam URLs</Link>.
      </p>

      <h2 id="fan">Fan shows &ldquo;not reported yet&rdquo;</h2>
      <p>
        OctoPrint doesn&rsquo;t report the fan speed. Layer1 learns it from the next fan command
        (<code>M106</code>) sent to the printer.
      </p>

      <h2 id="thumbnails">Files have no thumbnails</h2>
      <p>
        Make sure your slicer saves thumbnails into the G-code; OctoPrint reads them from there.
        If it still finds none, the{" "}
        <a href="https://plugins.octoprint.org/plugins/prusaslicerthumbnails/">
          Slicer Thumbnails
        </a>{" "}
        plugin is worth a try: Layer1 shows its thumbnails too.
      </p>

      <h2 id="old-ui">Updated the plugin, but the screen shows the old version</h2>
      <p>
        On the screen, open <strong>More → System → Reload Screen</strong>.
      </p>

      <h2 id="report">Still stuck?</h2>
      <p>
        Open an issue on{" "}
        <a href="https://github.com/tushgaurav/layer1/issues">GitHub</a> with the output of{" "}
        <code>bash &quot;$L1/check-screen.sh&quot;</code> and <code>layer1-kiosk logs</code>.
      </p>
    </>
  );
}
