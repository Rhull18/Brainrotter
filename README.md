<p align="center">
  <img src="icons/icon128.png" alt="Brainrotter icon: a black brain with a play symbol and a down arrow" width="128">
</p>

<h1 align="center">Brainrotter: Auto-Scroll for Shorts</h1>

A small browser extension that moves to the next YouTube Short when the current one ends. Put Shorts on your second monitor and keep your hands free.

<p align="center">
  <img src="docs/popup-minutes.png" alt="Brainrotter popup in Minutes mode, with auto-scroll on and 9:58 left" width="280">
  &nbsp;&nbsp;
  <img src="docs/popup-videos.png" alt="Brainrotter popup in Videos mode, with auto-scroll on and 3 videos left" width="280">
</p>

## Features

- **Auto-scroll:** goes to the next Short when the current one finishes, instead of looping it.
- **Power button:** turn auto-scroll on or off from the popup. Shorts loop normally when it's off.
- **"Still watching?" check:** pauses after a set number of minutes or videos until you click **Keep watching**. A "Pausing after this Short" label warns you first.
- **Time left:** the popup shows a live countdown of the minutes or videos left before it pauses.
- **Respects your pause:** a Short you pause yourself stays paused.
- **Handles items without a video:** moves on after about 12 seconds, so the feed doesn't get stuck.

## Install

You need a Chromium-based browser, version 123 or newer. It was developed and tested on Opera GX, and should also work in Chrome, Edge and Brave.

1. On this page, click **Code → Download ZIP**, then extract it.
2. Open your browser's extensions page, such as `chrome://extensions`, `edge://extensions`, `brave://extensions` or `opera://extensions`.
3. Turn on **Developer mode**.
4. Click **Load unpacked** and select the extracted folder that contains `manifest.json`.
5. Refresh any YouTube tabs you already have open.

## Use

1. Open any [YouTube Short](https://www.youtube.com/shorts/).
2. Click the Brainrotter icon in your toolbar to open the popup.
3. Use the power button to turn auto-scroll on or off.
4. Under **Pause after**, choose **Minutes** or **Videos**, then pick a limit:

| Count by | Options |
|---|---|
| Minutes | 0, 5, 10, 30 (default) or custom |
| Videos | 0, 3, 5, 10 or custom |

Click **Custom** to type any number from 1 to 999. Choose **0** to never be asked. When the limit is reached, the current Short finishes before the feed pauses.

## Good to know

- **Keep the YouTube tab visible.** The window doesn't need to be focused, but auto-scroll isn't reliable in a hidden tab, and may not be in a minimized or fully covered window.
- **YouTube updates can break it.** The extension depends on how the Shorts page is built. If it stops advancing, please open an issue with your browser and its version.

## Privacy

Brainrotter doesn't collect or send any data. It runs only on `www.youtube.com` and uses the `storage` permission to save your settings in your browser.

## Project files

| File | Purpose |
|---|---|
| `manifest.json` | Extension details and permissions |
| `content.js` | Detects when a Short ends and moves to the next one |
| `popup.html`, `popup.js` | The popup and its controls |
| `defaults.js` | Default settings |
| `icons/` | Extension icons |
| `docs/` | Screenshots for this page |

There is no build step. After editing a file, reload the extension and refresh YouTube.

## Disclaimer

Brainrotter is an independent project. It is not affiliated with or endorsed by YouTube or Google. It automates moving between Shorts, so check YouTube's [Terms of Service](https://www.youtube.com/t/terms) and use it at your own discretion. It is meant for personal viewing, not for inflating view counts.

## License

[MIT](LICENSE) © 2026 Rhullstone
