import type { Metadata } from "next";
import Link from "next/link";
import { Code, Note } from "@/components/docs/Code";

export const metadata: Metadata = {
  title: "Screens and Touch",
};

export default function Screens() {
  return (
    <>
      <h1>Screens and Touch</h1>
      <p className="docs-lede">
        Which screens work, the installer&rsquo;s options, rotation, touch calibration, and the
        kiosk that shows Layer1 on the screen.
      </p>

      <Note>
        <p>
          The commands on this page use <code>$L1</code> for the plugin&rsquo;s{" "}
          <code>pi_setup</code> folder: the folder of the installer that{" "}
          <strong>Settings → Layer1 Touch UI</strong> shows. Set it once per SSH session:
        </p>
        <Code>{`
L1="$(~/oprint/bin/python -c "import importlib.util as u; print(u.find_spec('octoprint_layer1').submodule_search_locations[0])")/pi_setup"
`}</Code>
      </Note>

      <h2 id="supported-screens">Supported screens</h2>
      <div className="docs-table">
        <table>
          <thead>
            <tr>
              <th>Screen</th>
              <th>Installer option</th>
              <th>Notes</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>3.5&Prime; ILI9486 SPI with XPT2046 touch (Waveshare (A), most clones)</td>
              <td>
                <code>piscreen</code> (the default)
              </td>
              <td>Uses the driver built into Raspberry Pi OS. Try this first.</td>
            </tr>
            <tr>
              <td>The same screen, with Waveshare&rsquo;s own driver</td>
              <td>
                <code>waveshare35a</code>
              </td>
              <td>
                If <code>piscreen</code> stays white. Needs Waveshare&rsquo;s overlay file first,
                see <a href="#waveshare">below</a>.
              </td>
            </tr>
            <tr>
              <td>Adafruit PiTFT 3.5&Prime; resistive (HX8357D with STMPE610 touch)</td>
              <td>
                <code>pitft35r</code>
              </td>
              <td>
                Uses the driver built into Raspberry Pi OS. You don&rsquo;t need Adafruit&rsquo;s
                installer, see <a href="#pitft">below</a>.
              </td>
            </tr>
            <tr>
              <td>HDMI screens (5&Prime;, 7&Prime;, any size)</td>
              <td>
                <code>none</code>
              </td>
              <td>No driver needed. Layer1&rsquo;s layout grows to fill the screen.</td>
            </tr>
            <tr>
              <td>A screen you already set up (e.g. with LCD-show)</td>
              <td>
                <code>none</code>
              </td>
              <td>Leaves your driver alone and installs only the kiosk.</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        At 480×320 you get exactly what the screenshots on this site show. Bigger screens give the
        extra room to the camera, the layer gauge and the controls.
      </p>

      <h2 id="installer-options">Installer options</h2>
      <Code>{`
sudo bash "$L1/install.sh"                    # 3.5" ILI9486 screen, landscape
sudo bash "$L1/install.sh" piscreen 270       # the same, upside down
sudo bash "$L1/install.sh" waveshare35a       # Waveshare's own driver
sudo bash "$L1/install.sh" pitft35r           # Adafruit PiTFT 3.5" resistive
sudo bash "$L1/install.sh" none               # HDMI, or a driver you set up yourself
`}</Code>
      <p>
        The second option is the rotation: <code>90</code> (landscape, the default) or{" "}
        <code>270</code> (landscape, upside down). Layer1 is laid out for landscape. The installer
        is safe to run again, for example to change the rotation, and it keeps your kiosk settings.
        Reboot after running it.
      </p>

      <h2 id="check">Check the screen</h2>
      <p>After the reboot, this reports what the Pi sees of the screen and its touch controller:</p>
      <Code>{`bash "$L1/check-screen.sh"`}</Code>
      <p>
        Add <code>test</code> to also fill the small screen with coloured static for two seconds.
        If you see it, the driver works:
      </p>
      <Code>{`sudo bash "$L1/check-screen.sh" test`}</Code>

      <h2 id="waveshare">Waveshare&rsquo;s driver</h2>
      <p>
        If the screen stays white with <code>piscreen</code>, try Waveshare&rsquo;s own overlay.
        Download <code>waveshare35a.dtbo</code> from Waveshare&rsquo;s 3.5inch RPi LCD (A) wiki page,
        copy it into the boot overlays folder, then run the installer with{" "}
        <code>waveshare35a</code>:
      </p>
      <Code>{`
sudo cp waveshare35a.dtbo /boot/firmware/overlays/   # /boot/overlays/ on older systems
sudo bash "$L1/install.sh" waveshare35a
sudo reboot
`}</Code>
      <p>
        This driver needs the older framebuffer mode, so the installer also comments out the{" "}
        <code>vc4-kms-v3d</code> line in the boot config. Undoing it puts that line back.
      </p>

      <h2 id="pitft">Adafruit PiTFT 3.5&Prime;</h2>
      <p>
        The resistive PiTFT 3.5&Prime; uses an overlay that comes with Raspberry Pi OS, so
        there&rsquo;s nothing to download and no need for Adafruit&rsquo;s installer:
      </p>
      <Code>{`
sudo bash "$L1/install.sh" pitft35r          # landscape; add 270 for upside down
sudo reboot
`}</Code>
      <p>
        Its touch controller doesn&rsquo;t turn with the display, so the installer also saves a
        touch matrix that matches the rotation. It does this only if no touch matrix is saved
        yet, so it never replaces a calibration. If touch is still off after the reboot, run{" "}
        <a href="#touch">the calibration</a>.
      </p>
      <p>
        Already ran Adafruit&rsquo;s installer? Layer1&rsquo;s installer turns off its overlay
        line in the boot config. If you added a touch fix to{" "}
        <code>/etc/X11/xorg.conf.d/</code> by hand (e.g. <code>99-calibration.conf</code>), delete
        it and use <code>layer1-kiosk calibrate</code> instead, so there&rsquo;s only one touch
        setting.
      </p>

      <h2 id="undo">Undo the screen driver</h2>
      <p>
        The installer adds its lines to the boot config (<code>config.txt</code>) between two marker
        comments, and comments out other screen overlays that would conflict with it. It saves a
        timestamped backup first. To take it all back out:
      </p>
      <Code>{`
sudo bash "$L1/setup-screen.sh" remove
sudo reboot
`}</Code>

      <h2 id="touch">Touch calibration</h2>
      <p>If taps land in the wrong place, run the calibration and tap each crosshair:</p>
      <Code>{`sudo layer1-kiosk calibrate`}</Code>
      <p>
        When it finishes, the screen shows a <code>set-touch</code> command with nine numbers. Run
        it to save them. If the axes are just swapped or mirrored, one of the quick fixes is faster:
      </p>
      <Code>{`
sudo layer1-kiosk rotate-touch 90        # also 0, 180, 270
sudo layer1-kiosk rotate-touch swap      # x and y swapped
sudo layer1-kiosk rotate-touch invert-x  # or invert-y
sudo layer1-kiosk reset-touch            # back to none
`}</Code>
      <p>
        You can also open the calibration from the screen: <strong>More → Display</strong>.
      </p>

      <h2 id="kiosk">The kiosk</h2>
      <p>
        The kiosk is a system service, <code>layer1-kiosk</code>, that starts X and Chromium full
        screen at boot. Control it with the <code>layer1-kiosk</code> command:
      </p>
      <Code>{`
layer1-kiosk status                 # is it running?
layer1-kiosk logs                   # recent log output
sudo layer1-kiosk restart           # also start, stop
sudo layer1-kiosk uninstall         # remove the kiosk
`}</Code>

      <h3 id="kiosk-config">Kiosk settings</h3>
      <p>
        Its settings are in <code>/etc/layer1-kiosk.conf</code>. Edit it with{" "}
        <code>sudo nano /etc/layer1-kiosk.conf</code>, then apply with{" "}
        <code>sudo layer1-kiosk restart</code>.
      </p>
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
            <tr>
              <td>
                <code>URL</code>
              </td>
              <td>
                <code>http://127.0.0.1/plugin/layer1/static/index.html</code>
              </td>
              <td>The page to show: Layer1, served by the plugin.</td>
            </tr>
            <tr>
              <td>
                <code>FBDEV</code>
              </td>
              <td>
                <code>auto</code>
              </td>
              <td>
                The screen&rsquo;s framebuffer. <code>auto</code> picks the first one that isn&rsquo;t
                HDMI, and falls back to HDMI when there&rsquo;s none. Set e.g.{" "}
                <code>/dev/fb1</code> if it picks wrong.
              </td>
            </tr>
            <tr>
              <td>
                <code>TOUCH_MATRIX</code>
              </td>
              <td>empty</td>
              <td>
                Nine numbers that map touches to the screen. <code>calibrate</code> and{" "}
                <code>rotate-touch</code> set it for you.
              </td>
            </tr>
            <tr>
              <td>
                <code>TOUCH_DEVICE</code>
              </td>
              <td>
                <code>ADS7846|stmpe|[Tt]ouch</code>
              </td>
              <td>
                Which input devices get the touch matrix: a pattern matched against the names{" "}
                <code>xinput list</code> shows.
              </td>
            </tr>
            <tr>
              <td>
                <code>API_KEY</code>
              </td>
              <td>empty</td>
              <td>
                An OctoPrint API key. Leave it empty and pair from the screen instead, so the key
                never sits in this file.
              </td>
            </tr>
            <tr>
              <td>
                <code>CHROMIUM_FLAGS</code>
              </td>
              <td>
                <code>--disable-gpu</code>
              </td>
              <td>Extra Chromium flags.</td>
            </tr>
            <tr>
              <td>
                <code>SCALE</code>
              </td>
              <td>
                <code>1</code>
              </td>
              <td>Zoom. Raise it if everything looks too small on a large screen.</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h3 id="uninstall">Removing it</h3>
      <p>
        <code>sudo layer1-kiosk uninstall</code> removes the kiosk service and its files. It keeps{" "}
        <code>/etc/layer1-kiosk.conf</code>, and leaves Xorg and Chromium installed. To remove those
        too:
      </p>
      <Code>{`sudo apt remove xserver-xorg-core xinit chromium-browser chromium && sudo apt autoremove`}</Code>
      <p>
        To turn the screen driver off, see <a href="#undo">Undo the screen driver</a>. Remove the
        plugin itself in OctoPrint under <strong>Settings → Plugin Manager</strong>. Do that last,
        since the commands above come with it. If you removed the plugin first,{" "}
        <code>layer1-kiosk uninstall</code> still works. See also{" "}
        <Link href="/docs/troubleshooting">Troubleshooting</Link>.
      </p>
    </>
  );
}
