# Morph - Ultimate File Converter

I built Morph as a fast, private file converter that runs directly in the browser. It converts files locally, so the original file never gets uploaded to a server.

## Features

- Converts images, documents, data files, audio, and video frames
- Only shows output formats that make sense for the selected file
- Drag and drop, file picker, and clipboard paste support
- Adjustable quality for JPG and WEBP exports
- Local conversion history with no file content stored
- No account, watermark, upload, or email required
- Responsive layout for desktop, tablet, and mobile

## Supported conversions

| File type | Input formats | Available output |
| --- | --- | --- |
| Images | PNG, JPG, WEBP, SVG, GIF, BMP, AVIF | PNG, JPG, WEBP, PDF |
| PDFs | PDF | First-page PNG/JPG, extracted TXT |
| Documents | DOCX, TXT, Markdown, HTML | PDF, DOCX, TXT, Markdown, HTML |
| Data | CSV, TSV, JSON, XLSX | CSV, TSV, JSON, XLSX, TXT, PDF |
| Audio | MP3, M4A, AAC, OGG, FLAC, WAV | WAV |
| Video | MP4, WEBM, MOV, M4V, OGV | PNG, JPG, WEBP still frame |

## How it works

1. Select, drop, or paste a file.
2. Morph detects the file type.
3. It displays compatible output formats.
4. Choose a format and optional image quality.
5. Click **Convert**.
6. Download the converted file.

All processing happens inside the browser using Canvas, Web Audio, PDF, DOCX, and spreadsheet libraries. Larger conversion libraries are loaded only when needed.

## Run locally

Requirements:

- Node.js 18 or newer
- npm

Install and start the development server:

```bash
npm install
npm run dev
```

Open the local address printed in the terminal, usually `http://localhost:5173`.

## Production build

```bash
npm run build
npm run preview
```

The production files are created in `dist`.

## Available scripts

- `npm run dev` - start the Vite development server
- `npm run build` - type-check and create a production build
- `npm run preview` - preview the production build locally
- `npm run lint` - check the code with ESLint
- `npm audit` - check installed packages for known vulnerabilities

## Tech stack

- React
- TypeScript
- Vite
- PDF.js and PDF-Lib
- Mammoth and DOCX
- ExcelJS
- Lucide icons

## Privacy

- Files are not sent to a backend.
- File contents are not stored in local storage.
- Recent history only saves the file name, formats, size, and conversion time.
- Clearing the history removes that saved metadata.
- Closing or refreshing the page removes active converted files from memory.

## Browser limitations

- PDF image export currently uses the first page.
- Video conversion exports a still frame, not another video format.
- Audio and video support depends on codecs available in the browser and operating system.
- Very large files may be limited by the device's available memory.
- The app uses a 150 MB input limit to protect the browser from freezing.

## Project structure

```text
src/
  App.tsx                Main interface and conversion workflow
  styles.css             Responsive application styles
  lib/converter.ts       Format detection and conversion engines
  main.tsx               React entry point
```

## Quality checks

The project has been checked with:

- TypeScript production build
- ESLint
- npm security audit
- Browser accessibility audit
- Desktop and mobile browser testing
- CSV to JSON and SVG to PNG conversion tests

## License

This project does not currently include a license. Add one before allowing reuse or redistribution.
