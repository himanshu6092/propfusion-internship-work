# StreamCast — Professional Desktop Capture Console

StreamCast is a premium, client-side screen recording utility engineered in vanilla HTML5, CSS3, and ES6 JavaScript. Built to provide a high-fidelity capture console directly inside the browser, it features professional audio mixing, mechanical-style visual keycaps, viewport viewfinder guides, and real-time Decibel VU signal level monitoring.

---

## ⚡ Core Features

* **Dual-Source Audio Mixer**: Seamlessly mixes system/tab audio (desktop sound) and local microphone voice input into a single stereo track using the Web Audio API.
* **Hardware-Grade VU Decibel Meter**: Features a responsive decibel scale (from `-60` to `0` dB) with peak-decay visual rendering to accurately gauge microphone gain before and during capture.
* **Tactile Keyboard Hotkeys**: 
  * `R` — Start Recording
  * `Space` — Pause / Resume
  * `Esc` — Stop Recording
  * Interactive onscreen keycaps sink and release using physical depth translation upon keypress.
* **Viewport Viewfinder Guide**: Grid overlay toggle displaying a rule-of-thirds photography alignment matrix.
* **Procedural Synthesizer Cues**: Generates clean start/stop chime cues and pause/resume chirps procedurally using low-latency Web Audio oscillators.
* **Dynamic Details Dashboard**: Reports capture metadata in real-time, detailing resolution width/height, encoding formats, tracks layout, and actual file size.
* **Local Option Persistence**: Uses `localStorage` to save settings configurations (e.g. microphone selections, audio cues) across page refreshes.

---

## 🛠️ Tech Stack

* **Structure**: Semantic HTML5 markup
* **Styling**: Vanilla CSS3 (Custom properties, grid systems, backdrop blur glassmorphism, springy timing physics)
* **Logic**: ES6+ JavaScript (MIME type compatibility fallbacks, raw amplitude RMS decibel conversions)
* **Web APIs**: MediaRecorder API, Web Audio API, Media Stream Capture (`getDisplayMedia` & `getUserMedia`)
* **Assets**: Google Fonts (Plus Jakarta Sans & JetBrains Mono), FontAwesome Icons

---

## 🚀 How to Run Locally

Due to browser security protocols, media capture devices (`getDisplayMedia` and `getUserMedia`) require a **Secure Context** (HTTPS or `localhost`). Running the application directly from the filesystem (`file://`) will cause permissions to be blocked.

### Quick Start with Node.js
If you have Node.js installed, launch a local server inside the project root directory:

```bash
# Serve the directory locally
npx http-server -p 8080
```
Then visit **`http://localhost:8080`** in your browser.

### Quick Start with Python
If you have Python installed:

```bash
# Serve on port 8000
python -m http.server 8000
```
Then visit **`http://localhost:8000`** in your browser.

---

## ⌨️ Keyboard Shortcuts Legend

| Keycap | Description | Action |
|:---:|---|---|
| <kbd>R</kbd> | **Start** | Initiates screen share display selector and starts recording |
| <kbd>Space</kbd> | **Pause / Resume** | Toggles pause state (Timer pulses orange; chunks are suspended) |
| <kbd>Esc</kbd> | **Stop** | Completes stream assembly and exposes WebM save controls |

---

## 🔒 Browser Compatibility Notes

* Ensure the **"Share audio"** checkbox is ticked in the Chrome screen sharing dialog if you wish to record system sounds.
* Sharing individual **Windows** in Chrome does not support desktop audio capture natively; use **Chrome Tab** or **Entire Screen** for mixed audio.
* Supported and tested on Google Chrome, Microsoft Edge, and Opera (browsers using the Chromium engine).
