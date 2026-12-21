# ApplyDesk | One portrait, two different jobs

**A web application for browsing centers and photo counters**

[Try the live project](https://3nethiran.pages.dev) · [View the source](https://github.com/xrvnsp/ApplyDesk)

A customer needs eight passport photos and a digital copy under 50 KB. Both come from the same portrait, but the operator has two different goals. The upload must fit the portal’s limit. The print needs every available pixel.

I designed ApplyDesk around that distinction. The operator frames the portrait once. **Download sheet** always produces a full-resolution sheet. **Single photo** has its own file-size controls.

![The editing workspace with an illustrated portrait and the eight-copy layout selected](images/passport.png)

## Project scope

I worked on the operator workflow, responsive interface, browser image processing, Cloudflare integration and automated checks. The project grew from a passport photo editor into five tools after the workflow exposed related tasks such as cropping a document, resizing a portrait and preparing a scanned PDF.

The central design constraint was keeping a routine print job fast even as those tasks were added.

## Three decisions that shaped the product

### 1. Give print and upload separate controls

An early version applied a single size setting to every download. That meant a limit chosen for a portal could reduce the quality of a whole print sheet. The operator also had to open a menu to choose the most common output.

I moved size controls beside **Single photo** and made the sheet a direct download. The print panel now answers two questions at a glance. How many copies will print, and where will they sit on the paper?

<img src="images/sheet.png" alt="Preview of eight portraits in two rows of four, ready for landscape printing" width="500">

The layout uses 20 pixels per millimeter. A 35 × 45 mm portrait becomes 700 × 900 pixels. A landscape 6 × 4 inch sheet becomes 3048 × 2032 pixels. At that scale, the 2 mm cutting gaps are 40 pixels. Four-copy mode leaves the right half clear.

### 2. Make each action’s result visible

During use, the 2× and 4× controls caused confusion. Clicking one changed the width and height, but the operator still had to press Resize image. The interface gave no clear indication of whether processing had started.

I changed each preset to start the job immediately. A progress indicator names the operation. When it finishes, a persistent result shows dimensions, format, file size and the next action. Custom dimensions still use an explicit Resize image button so typing a number will never start an export.

| One-click enlargement | Exact-size export |
| --- | --- |
| ![Completed 2× enlargement with output dimensions and a PNG download](images/upscale.png) | ![50 KB compression with a 50,000-byte result and disclosed padding](images/target.png) |

File size needed the same clarity. Some forms impose an upper bound, while others ask for a specific size. The compressor distinguishes those cases, explains KB versus KiB and reports any padding. If a target cannot fit, it asks for a larger budget or smaller dimensions.

### 3. Keep everyday edits local

Cropping, guide overlays, resizing and compression run in the browser. Only the explicit background removal action sends the cropped portrait to Cloudflare. I kept that boundary visible next to the button so an operator can decide before sending a photo.

A Pages Function calls a private Worker through a service binding. The Worker uses Cloudflare Images for segmentation. A local model provides a fallback when the remote result is unavailable or opaque. The operator can restore the original background.

The other tools moved from pop-ups into tabs with individual URLs. An operator can leave a portrait open, compress a document and return to the same crop. On mobile, shorter labels keep all five tools in one row.

## What I verified

The following are browser and file checks using sample material. They measure output correctness. I have not measured customer throughput or application acceptance rates.

| Scenario | Observed result |
| --- | --- |
| Apply an invalid single-photo target, then export four and eight copies | Both layouts still produced 3048 × 2032 JPGs and 6 × 4 inch PDFs. |
| Turn guides on and off | The exported JPG bytes were identical in each layout. |
| Enter 63 KiB for a JPG | The downloaded image reopened at exactly 64,512 bytes. |
| Compress a sample PDF | The 23 KB and 200 KB files reopened and rendered. The app rejected a 1 KB target that could not fit. |
| Enlarge the sample portrait | 2× produced a 1400 × 1800 PNG. The 4× test verified loading, completion and recovery after an invalid request. |

[Export tests](../size-test.mjs) · [Guide and wheel tests](../guide-test.mjs) · [Processing feedback tests](../loader-test.mjs)

## What I would test next

I would ask operators to complete the same two-output job on their usual equipment. I would record time to the first usable sheet, repeat downloads, and how often they change the wrong size control. I would also measure prints from several printers, since driver scaling can change a correctly sized digital file.

The most useful design lesson came from the size control. Putting a setting next to the output it affects made its scope clear and prevented a digital upload limit from changing a print job.
