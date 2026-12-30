# Remix Gemini 95 — Early-2000s Glossy Blue & MP3 Visualizer Edition

A nostalgic retro desktop operating system simulator reskinned with **glossy early-2000s translucent blue glass window chrome**, cohesive **crystal vector desktop icons**, a luminous **translucent taskbar & two-column Start Menu**, and a sculpted **Retro MP3 Audio Visualizer skin** powered by the Web Audio API.

---

## Visual & Interactive Highlights

- **Glossy Translucent Blue Window Chrome**: Rounded early-2000s frosted glass frames (`backdrop-filter`), two-tone specular title bars, active vs. inactive focus styling, glossy gel Minimize / Maximize / ruby Close controls, dragging, double-click maximize, and resizing.
- **Custom Crystal Vector Icons & Wallpaper**: Layered glossy SVG icons for every desktop application, title bar, Start Menu item, and file explorer drive paired with a luminous sapphire glass-wave desktop backdrop.
- **Early-2000s Taskbar & Two-Column Start Menu**: Glossy translucent blue taskbar featuring a domed emerald-aqua **Start** button, active glowing window tabs, a live system tray clock, quick MP3/mute toggles, a Show Desktop sliver, and a two-column Start Menu with window management shortcuts (`Cascade Windows`, `Show Desktop`, `Close All Windows`).
- **Nostalgic Windows 95 System Sounds**: Pure Web Audio API synthesized audio cues for window opening chimes, closing chimes, minimize/maximize glides, Start menu chord, tactile UI button clicks, and alert/victory fanfares—synced with the taskbar mute toggle.
- **GemPlayer — Retro MP3 Visualizer Skin**:
  - **4 Built-In Synthesized Y2K Tracks** powered by the browser Web Audio API (`Crystal Horizon`, `Cybernetic Breeze`, `Midnight Modem 56k`, `Aqua Glass Lounge`).
  - **4 Live 60fps Canvas Visualizer Modes**: `LED Spectrum` (segmented falling peak caps), `WMP Plasma` (luminous flowing ribbons & orb), `Cyber Tunnel` (radial EQ ring & starfield), and `Oscilloscope` (dual-trace phosphor wave).
  - **Real 5-Band Graphic Equalizer**: Working `BiquadFilterNode` sliders (`60Hz`, `250Hz`, `1kHz`, `4kHz`, `12kHz`) with `Flat`, `Bass`, `Trance`, and `Crystal` presets.
  - **Sculpted LCD Readout & Transport Deck**: Backlit emerald/cyan marquee, live stereo VU meter, interactive seek scrubber, playlist drawer, volume slider, and seamless tab switching to the original **YouTube Video** mode.
- **Full Suite of Classic & AI Desktop Apps**:
  - **My Gemtop** file explorer with `C:` drive navigation and Image Viewer
  - **Chrome** retro AI web generator
  - **GemNotes** notepad with AI story generation
  - **GemPaint** drawing canvas with live witty AI art critic
  - **Gemini Messenger** real-time AI chat window
  - **GemSweeper** Minesweeper with AI hints
  - **Doom II** classic DOS embed

---

## Tech Stack

- **Frontend**: TypeScript, Vite, Tailwind CSS v4, HTML5 Canvas 2D, Web Audio API
- **Backend**: Express + `tsx` dev/production server with server-side `@google/genai` proxy (`/api/*`)
- **Typography**: `Plus Jakarta Sans` (UI) & `JetBrains Mono` (LCD readouts, timers, code)

---

## Local Setup & Running

### Prerequisites

- **Node.js** `v18+` (recommended `v20+`)
- **npm** `v9+`
- A **Gemini API Key** (optional for desktop UI & MP3 visualizer; required for AI-powered features in Gemini Messenger, GemNotes, Chrome, GemPaint critique, and GemSweeper hints)

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Set `GEMINI_API_KEY` in your shell or a local `.env` file (never commit API keys):

```bash
export GEMINI_API_KEY="your-gemini-api-key"
```

### 3. Start the Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### 4. Build & Run for Production

```bash
npm run build
npm start
```

---

## Project Structure

```text
├── public/
│   └── favicon.svg                # Glossy translucent blue equalizer favicon
├── src/
│   ├── assets/images/             # Generated early-2000s glass-wave wallpaper
│   ├── icons.ts                   # Glossy crystal SVG icon library
│   └── mp3Visualizer.ts           # Web Audio synth, 5-band EQ & 4-mode canvas visualizer
├── index.html                     # Desktop DOM, windows, Start Menu & taskbar
├── index.css                      # Early-2000s glossy translucent blue & MP3 skin styles
├── index.ts                       # Window manager, desktop apps & MP3/YouTube bindings
├── server.ts                      # Express + Vite middleware & Gemini API proxy
└── package.json
```
