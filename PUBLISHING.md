# Publishing LastFrame

This repository is meant to be published in three parts:

1. GitHub repository: source code only.
2. Vercel: online web demo.
3. GitHub Releases: Windows installer and optional portable executable.

## 1. Upload Source To GitHub

Upload the contents of this `lastframe` folder to a GitHub repository.

Do not upload generated folders or local dependencies:

```text
node_modules/
dist/
src-tauri/target/
src-tauri/gen/
```

They are ignored by `.gitignore` and can be regenerated.

## 2. Deploy Web Demo To Vercel

In Vercel, import the GitHub repository and use:

```text
Framework Preset: Vite
Build Command: npm run build
Output Directory: dist
Install Command: npm install
```

After deployment, add the Vercel URL to the README download/demo section.

## 3. Publish Windows Release

Create a GitHub Release, for example:

```text
Tag: v0.1.0
Title: LastFrame v0.1.0
```

Upload the release files from:

```text
C:\Users\Administrator\Documents\lastframe-builds
```

Recommended asset:

```text
LastFrame_0.1.0_x64-setup.exe
```

Optional portable asset:

```text
lastframe.exe
```

Use `RELEASE_NOTES_v0.1.0.md` from the same folder as the release description.

## Rebuild Locally

Web build:

```bash
npm install
npm run build
```

Windows desktop build:

```bash
npm install
npm run desktop:setup
npm run desktop:build
```
