# LastFrame

LastFrame is a web and desktop video last-frame extractor. Drop a video into the app, preview the rendered final frame, inspect the original PNG, and save one or all extracted frames without uploading the video anywhere.

## Demo And Downloads

- Online demo: deploy this repository to Vercel, then place the demo URL here.
- Windows installer: publish `LastFrame_0.1.0_x64-setup.exe` in GitHub Releases.
- Portable Windows app: optionally publish `lastframe.exe` in GitHub Releases.

## Features

- Local processing: videos stay on the user's machine.
- Browser-rendered PNG export at the original frame size.
- No scaling, filters, JPEG, or WebP compression.
- Batch queue with per-file preview and save.
- Batch ZIP download for all extracted PNG files.
- Click any extracted preview to inspect the original PNG.
- Web deployment on Vercel and desktop packaging with Tauri.

## Current Format Scope

The MVP focuses on formats the browser/WebView can decode directly, especially MP4, MOV, M4V, and WebM. MKV, AVI, WMV, and FLV are planned for a later compatibility mode.

Color behavior is screenshot-oriented: the PNG matches the frame as the current browser or desktop WebView renders it. Different system players, HDR pipelines, or professional editing tools may render the same file differently.

## Web Quick Start

```bash
npm install
npm run dev
```

Open the local web app with one command. It builds `dist/` if needed, starts a preview server on port `5287`, and opens the browser:

```bash
npm run open:web
```

Build for production:

```bash
npm run build
```

Preview the production build:

```bash
npm run preview
```

## Desktop App

The desktop version uses Tauri and reuses the same React/Vite frontend.

Prerequisites:

- Node.js 20 or 22 LTS recommended; Node.js 18+ also works for the web build.
- Rust and Cargo
- Microsoft C++ Build Tools
- Microsoft Edge WebView2 Runtime

Install the Tauri CLI once after Rust is available:

```bash
npm run desktop:setup
```

Run the desktop app in development:

```bash
npm run desktop:dev
```

Build a Windows installer:

```bash
npm run desktop:build
```

Open an already built desktop app:

```bash
npm run open:desktop
```

The Windows bundle is emitted under:

```text
src-tauri/target/release/bundle/
```

## Deploy To Vercel

1. Push this repository to GitHub.
2. Import it in Vercel.
3. Use the default Vite settings:
   - Build command: `npm run build`
   - Output directory: `dist`
4. Vercel will apply the headers in `vercel.json`.

## Notes For The Next Phase

If FFmpeg support is added later for full container compatibility, revisit licensing before shipping FFmpeg binaries or wasm core. This MVP does not bundle FFmpeg.

## Repository Hygiene

Do not commit generated or local-only files such as `node_modules/`, `dist/`, `src-tauri/target/`, `src-tauri/gen/`, installers, or local launch `.bat` files. They are ignored in `.gitignore` and can be regenerated with the commands above.

For the full publish checklist, see [PUBLISHING.md](./PUBLISHING.md).
