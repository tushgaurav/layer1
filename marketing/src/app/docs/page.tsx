import type { Metadata } from "next";
import Link from "next/link";
import { Code, Note } from "@/components/docs/Code";
import { PLUGIN_ZIP } from "@/lib/links";

export const metadata: Metadata = {
  title: "Getting Started",
};

export default function GettingStarted() {
  return (
    <>
      <h1>Getting Started</h1>
      <p className="docs-lede">
        Layer1 is an OctoPrint plugin that puts a full-screen touch interface on a small screen
        attached to your Raspberry Pi. Setting it up takes three steps: install the plugin, run one
        command on the Pi, and pair the screen.
      </p>

      <h2 id="what-you-need">What you need</h2>
      <ul>
        <li>
          A Raspberry Pi running <strong>OctoPrint</strong>, usually OctoPi. Layer1 is tested on
          OctoPrint 2.0.
        </li>
        <li>
          A screen on the Pi. Layer1 is made for 3.5&Prime; 480×320 SPI touchscreens (the ILI9486
          kind sold as Waveshare (A) and many clones, or Adafruit&rsquo;s PiTFT 3.5&Prime;), and
          fills a 5&Prime; or 7&Prime; HDMI screen
          just as well. See <Link href="/docs/screens">Screens and Touch</Link>.
        </li>
        <li>
          SSH access to the Pi, for one command: <code>ssh pi@octopi.local</code>.
        </li>
      </ul>

      <h2 id="try-it">Try it first</h2>
      <p>
        You can see Layer1 without a screen. Once the plugin is installed, open{" "}
        <code>http://octopi.local/plugin/layer1/</code> in any browser, or try the{" "}
        <Link href="/#screens">live demo</Link> on this site, which runs against a simulated printer.
      </p>

      <h2 id="install-the-plugin">1. Install the plugin</h2>
      <ol>
        <li>
          In OctoPrint, open <strong>Settings → Plugin Manager → Get More</strong>.
        </li>
        <li>
          Search for <strong>Layer1</strong> and click <strong>Install</strong>. If it isn&rsquo;t
          listed yet, paste this into <strong>&hellip;from URL</strong> instead:
          <Code>{PLUGIN_ZIP}</Code>
        </li>
        <li>Restart OctoPrint when it asks.</li>
      </ol>
      <p>
        OctoPrint then shows a Layer1 setup step, which is also under{" "}
        <strong>Settings → Layer1 Touch UI</strong>. It tells you whether the screen is set up yet and shows
        the exact command for the next step.
      </p>

      <h2 id="put-it-on-the-screen">2. Put it on the screen</h2>
      <p>
        The plugin comes with an installer for the Pi. Copy the command from{" "}
        <strong>Settings → Layer1 Touch UI</strong>, which has the real path filled in, and run it on the Pi
        over SSH. It looks like this:
      </p>
      <Code>{`
sudo bash /home/pi/oprint/lib/python3.11/site-packages/octoprint_layer1/pi_setup/install.sh
sudo reboot
`}</Code>
      <p>It does two things:</p>
      <ul>
        <li>
          <strong>Turns on the screen driver</strong> in the Pi&rsquo;s boot config. It makes a backup
          first, and <Link href="/docs/screens#undo">can undo it</Link>.
        </li>
        <li>
          <strong>Installs the kiosk:</strong> a minimal X server and Chromium, with no desktop, and a
          service that opens Layer1 full screen at boot. This downloads a few packages and takes a few
          minutes.
        </li>
      </ul>
      <p>
        The installer is for the 3.5&Prime; ILI9486 screen by default. For another screen, an HDMI
        display, or to rotate it, add an option. See{" "}
        <Link href="/docs/screens#installer-options">installer options</Link>.
      </p>
      <Note>
        <p>
          Can&rsquo;t open OctoPrint&rsquo;s settings? This finds the installer on OctoPi and runs
          it:
        </p>
        <Code>{`
L1="$(~/oprint/bin/python -c "import importlib.util as u; print(u.find_spec('octoprint_layer1').submodule_search_locations[0])")/pi_setup"
sudo bash "$L1/install.sh"
`}</Code>
      </Note>

      <h2 id="pair">3. Pair the screen</h2>
      <p>
        After the reboot the screen shows <strong>Pair this screen with OctoPrint</strong>. Open
        OctoPrint on your computer or phone, log in, and click <strong>Allow</strong> on the request
        from Layer1. The screen then switches to Home, and you&rsquo;re done.
      </p>
      <p>
        If taps land in the wrong place, <Link href="/docs/screens#touch">calibrate the touch</Link>.
        Then set your temperature presets and filament lengths in{" "}
        <Link href="/docs/settings">Settings</Link>. Measure your Bowden tube before the first
        filament load.
      </p>

      <h2 id="how-it-works">How it works</h2>
      <p>
        The plugin only serves Layer1&rsquo;s web page, at <code>/plugin/layer1/</code>. Every
        printer action goes through OctoPrint&rsquo;s normal API with an application key you approve
        once, so OctoPrint&rsquo;s permissions, safety checks and your other plugins all still apply.
        On the Pi, the kiosk is just a browser pointed at that page.
      </p>
      <p>
        Because the screen loads the page from the plugin, updating the plugin updates the screen.
        You never run the installer again for an update. Fonts, icons and everything else are
        bundled, so the Pi needs no internet to run Layer1.
      </p>
      <p>
        Layer1 never changes your system by itself. Only the installer does, when you run it.
      </p>
    </>
  );
}
