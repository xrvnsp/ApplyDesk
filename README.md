# ApplyDesk

Prepare a portrait once, then save a small JPG for an application portal and a full-resolution sheet for the printer. ApplyDesk is a browser-based toolkit for browsing centers and photo counters.

**[Open ApplyDesk](https://3nethiran.pages.dev)** · [Read the portfolio case study](docs/CASE_STUDY.md) · [Run locally](#run-locally)

![ApplyDesk showing the sample portrait, alignment guides, editing controls and an eight-photo sheet](docs/images/passport.png)

## Try it without uploading a file

1. Select **Try a sample** in [Passport photo](https://3nethiran.pages.dev/#passport). Drag the portrait to reframe it or scroll over it to zoom.
2. Choose **4 photos** or **8 photos**. Select **Download sheet** for a maximum-quality 3048 × 2032 JPG, or **Sheet as PDF** for a lossless print layout.
3. For a digital application, open **Single photo size**, set the file limit, then choose **Single photo**. The setting only affects the 700 × 900 JPG.

The guides help with framing. They never appear in exports. Check the receiving authority’s dimensions and editing rules. Leave face touch-up off for official photos.

## File tools

| Tool | What it does |
| --- | --- |
| [Image resizer](https://3nethiran.pages.dev/#resize) | Set pixel dimensions, lock proportions or start a 2× or 4× enlargement. Standard interpolation preserves the image geometry but cannot recover missing detail. |
| [Image cropper](https://3nethiran.pages.dev/#crop) | Drag the selection or enter its width, height and position. Export JPG or PNG. |
| [Image compressor](https://3nethiran.pages.dev/#image) | Set a JPG target in KB or KiB. The result reports the actual byte count. |
| [PDF compressor](https://3nethiran.pages.dev/#pdf) | Compress a scanned PDF by adjusting page resolution and JPEG quality. Review the result for readability. |

Use **Maximum size** for an upload limit. **Exact size** adds padding after compression if needed. A 50 KB target is 50,000 bytes, while 50 KiB is 51,200 bytes. If a target is too small, the app explains what to change.

**Keep the original PDF.** Recompression turns pages into images. It discards selectable text, links, forms and digital signatures.

## Print setup

Use 4 × 6 inch paper in landscape orientation at **100% scale**. Disable headers, footers, page fitting and borderless enlargement. Each portrait measures 35 × 45 mm, with 2 mm between copies. Four copies use the left half of the paper. Eight use both halves.

The layout leaves 3.2 mm on the sides and 4.8 mm at the top and bottom. Check your printer’s margins and measure a test print with a ruler.

## Keyboard shortcuts

| Action | Shortcut |
| --- | --- |
| Open or paste a photo | Ctrl + O / Ctrl + V |
| Save the sheet as JPG or PDF | Ctrl + S / Ctrl + Shift + S |
| Print the sheet | Ctrl + P |
| Undo or redo | Ctrl + Z / Ctrl + Y |
| Toggle guides or choose a layout | G / 4 / 8 |
| Show shortcuts | ? |

On macOS, use Command in place of Ctrl.

## How it works

React, Vite and Tailwind CSS power the interface. MediaPipe detects faces locally. Canvas handles cropping, adjustments and sheet layout. PDF.js renders uploaded pages, and jsPDF creates PDF downloads.

**Remove background** sends the cropped JPEG to a same-origin Pages Function. A service binding calls a private Cloudflare Worker, which requests foreground segmentation from Cloudflare Images. The Worker returns a PNG with caching disabled. If the service fails or returns an opaque image, ApplyDesk tries local segmentation. The app does not store uploaded portraits on its server.

The editor keeps work in memory across tabs. Refreshing clears it. Theme and guide preferences persist in the browser.

## Run locally

Use Node.js and npm. The project was tested with Node.js 26 and npm 11.

```sh
git clone https://github.com/xrvnsp/ApplyDesk.git
cd ApplyDesk
npm ci
npm run dev
```

Open [localhost:8787](http://127.0.0.1:8787). This serves a production build with local Wrangler bindings. For live UI updates, keep that server running and run `npm run ui` in another terminal. Vite proxies API calls to port 8787.

## Verify changes

With the local server running, use a second terminal. Run the smoke test first to generate sample files in the ignored `test-output/` directory.

```sh
npx playwright install chromium --only-shell
npm test
node guide-test.mjs
node tools-test.mjs
node loader-test.mjs
node size-test.mjs
```

The size checks require Poppler’s `pdfinfo` and `pdftoppm` on PATH. For optional portrait tests, place a non-sensitive test image at `test-output/portrait.jpg` and run `node theme-test.mjs`. The local emulator may return an opaque image. Use `node live-test.mjs` only when you intend to test the deployed site and consume a Cloudflare Images transformation.

## Deployment

The checked-in production settings target **3nethiran**. For a separate deployment, create your own Pages project, update the project name in [package.json](package.json) and [wrangler.jsonc](wrangler.jsonc), and match the service binding to the Worker name in [wrangler.worker.jsonc](wrangler.worker.jsonc). Configure Cloudflare Images and authenticate Wrangler in the intended account.

- `npm run build` creates the static bundle in `dist/`.
- `npm run deploy:worker` publishes the private background removal service.
- `npm run deploy:pages` publishes the built site and Pages Function.
- `npm run deploy` runs all three in order.

## Assets and acknowledgements

The [sample portrait](public/sample.svg) is an illustration. The bundled MediaPipe models are [BlazeFace short range](https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite) and [Selfie Segmenter](https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite). Vite copies the vision runtime from the installed MediaPipe package at build time. The interface uses Inter, Lucide icons and React Image Crop.
