import SizeSettings, { initialSize } from "./SizeSettings";
import { fitSize, byteTarget, describe, SizeError } from "./target";
import { Process, paintStatus } from "./Process";
import React, { useRef, useState, useEffect } from "react";
import { Download, Upload, LoaderCircle } from "lucide-react";
import ReactCrop from "react-image-crop";
import "react-image-crop/dist/ReactCrop.css";
import { Crop, Expand, Images, FileText, X, RotateCcw } from "lucide-react";
import { canvas } from "./photo";
import { resize, compressPDF } from "./compress";
export const tools = ["Image compressor", "Image resizer", "PDF compressor"];
const format = (n) =>
  n >= 1000000 ? (n / 1000000).toFixed(2) + " MB" : Math.ceil(n / 1000) + " KB";
export default function FileTools({ tool, photo, active: visible }) {
  const cropping = tool === "Image cropper";
  const [ratio, setRatio] = useState(0),
    [crop, setCrop] = useState(null);
  const Icon = cropping
    ? Crop
    : tool === tools[2]
      ? FileText
      : tool === tools[0]
        ? Images
        : Expand;
  const seen = useRef(false);
  const [fromPortrait, setFromPortrait] = useState(false);
  function preset(image, aspect) {
    const maxWidth = image.width * 0.9,
      maxHeight = image.height * 0.9;
    const w = aspect ? Math.min(maxWidth, maxHeight * aspect) : maxWidth;
    const h = aspect ? w / aspect : maxHeight;
    setCrop({
      unit: "%",
      x: 50 - (w * 50) / image.width,
      y: 50 - (h * 50) / image.height,
      width: (w * 100) / image.width,
      height: (h * 100) / image.height,
    });
  }
  const [ext, setExt] = useState("png");

  const pdf = tool === tools[2],
    compress = tool === tools[0];
  const [src, setSrc] = useState(null),
    [file, setFile] = useState(null),
    [dims, setDims] = useState([photo?.width, photo?.height]),
    [locked, lock] = useState(true);
  const [settings, setSettings] = useState(() =>
      initialSize(compress || pdf, pdf),
    ),
    [quality, setQuality] = useState(3),
    [png, setPNG] = useState(!compress),
    [result, setResult] = useState(null),
    [message, say] = useState(""),
    [busy, setBusy] = useState(false);
  const active = useRef(),
    preview = useRef(),
    picker = useRef();

  const box =
    cropping && src && crop
      ? ["x", "y", "width", "height"].map((k, i) =>
          Math.round((crop[k] * (i % 2 ? src.height : src.width)) / 100),
        )
      : null;
  if (box) {
    box[2] = Math.min(src.width - box[0], box[2]);
    box[3] = Math.min(src.height - box[1], box[3]);
  }
  useEffect(() => {
    if (!visible) return;
    if (!seen.current && !pdf && photo) choose(photo, null);
    seen.current = true;
  }, [visible]);
  useEffect(() => {
    if (!photo && fromPortrait) {
      active.current?.abort();
      choose(null, null);
    }
  }, [photo, fromPortrait]);
  useEffect(() => {
    if (!visible || busy) return;
    function paste(e) {
      if (e.clipboardData.files[0]) open(e.clipboardData.files[0]);
    }
    function keys(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "o") {
        e.preventDefault();
        picker.current.click();
      }
    }
    window.addEventListener("paste", paste);
    window.addEventListener("keydown", keys);
    return () => {
      window.removeEventListener("paste", paste);
      window.removeEventListener("keydown", keys);
    };
  }, [visible, busy]);
  useEffect(() => () => active.current?.abort(), []);
  useEffect(() => {
    if (result) return () => URL.revokeObjectURL(result.url);
  }, [result]);
  useEffect(() => {
    if (!src || pdf) return;
    const c = preview.current;

    const scale = Math.min(1, 1300 / src.width, 900 / src.height);
    c.width = Math.max(1, Math.round(src.width * scale));
    c.height = Math.max(1, Math.round(src.height * scale));
    c.getContext("2d").drawImage(src, 0, 0, c.width, c.height);
  }, [src]);
  function reset() {
    setResult(null);
    say("");
  }
  function choose(image, f) {
    reset();
    setFromPortrait(!!image && !f);
    if (cropping && image) preset(image, ratio);
    setFile(f);
    setSrc(image);
    if (image) setDims([image.width, image.height]);
  }
  async function open(f) {
    if (!f) return;
    choose(null, null);
    if (f.size > 50000000) return say("Please choose a file under 50 MB.");
    if (pdf) {
      if (f.type !== "application/pdf" && !/\.pdf$/i.test(f.name))
        return say("Choose a PDF.");
      choose(null, f);
      return;
    }
    try {
      setBusy(true);
      setTask("Opening image…");
      await paintStatus();
      choose(await createImageBitmap(f), f);
    } catch {
      say("Choose a valid JPG, PNG or WebP image.");
    } finally {
      setBusy(false);
    }
  }

  function setSelection(i, value) {
    if (!box) return;
    reset();
    const b = box.slice(),
      w = src.width,
      h = src.height;
    b[i] = Math.round(+value);
    if (i >= 2) {
      b[i] = Math.max(1, Math.min(b[i], i === 2 ? w : h));
      if (ratio) {
        if (i === 2) b[3] = Math.max(1, Math.round(b[2] / ratio));
        else b[2] = Math.max(1, Math.round(b[3] * ratio));
        if (b[2] > w || b[3] > h) {
          b[2] = Math.min(w, Math.round(h * ratio));
          b[3] = Math.min(h, Math.round(w / ratio));
        }
      }
    }
    b[0] = Math.max(0, Math.min(w - b[2], b[0]));
    b[1] = Math.max(0, Math.min(h - b[3], b[1]));
    setCrop({
      unit: "%",
      x: (b[0] * 100) / w,
      y: (b[1] * 100) / h,
      width: (b[2] * 100) / w,
      height: (b[3] * 100) / h,
    });
  }
  function dimension(i, v) {
    reset();
    const next = [...dims];
    next[i] = v === "" ? "" : Number(v);
    if (locked && v)
      next[1 - i] = Math.max(
        1,
        Math.round(v * (i ? src.width / src.height : src.height / src.width)),
      );
    setDims(next);
  }
  const [task, setTask] = useState("");
  async function run(target = dims, factor = 0) {
    if (busy) return;
    const operation = pdf
      ? "Compressing PDF"
      : cropping
        ? "Cropping image"
        : compress
          ? "Compressing image"
          : factor
            ? "Upscaling " + factor + "×"
            : "Resizing image";
    setTask(operation + "…");
    reset();
    setBusy(true);
    const ctrl = new AbortController();
    active.current = ctrl;
    try {
      const useTarget = pdf || compress || (cropping ? ext === "jpg" : !png);
      const limit = useTarget ? byteTarget(settings) : 0,
        exact = settings.mode === "exact";
      await paintStatus();
      if (ctrl.signal.aborted) return;
      let output = src;
      if (cropping) {
        if (
          !box ||
          box[2] < 1 ||
          box[3] < 1 ||
          box[2] * box[3] > 16000000 ||
          Math.max(box[2], box[3]) > 8192
        )
          throw Error(
            "Select a crop up to 16 megapixels and 8,192 pixels per side.",
          );
        output = canvas(box[2], box[3]);
        output.getContext("2d").drawImage(src, ...box, 0, 0, box[2], box[3]);
      }
      const originalFits =
        limit &&
        file &&
        file.size <= limit &&
        (!exact || file.size === limit) &&
        (pdf ||
          (compress &&
            file.type === "image/jpeg" &&
            target[0] === src.width &&
            target[1] === src.height));
      const encoded = originalFits
        ? file
        : cropping
          ? await resize(
              output,
              output.width,
              output.height,
              limit,
              ext === "png",
            )
          : pdf
            ? await compressPDF(file, quality, setTask, ctrl.signal, limit)
            : await resize(src, ...target, limit, png);
      if (ctrl.signal.aborted) return;
      const b = await fitSize(encoded, limit, exact);
      if (ctrl.signal.aborted) return;
      if (pdf && !limit && b.size >= file.size)
        return say(
          "This PDF is already smaller than the new copy. Keep the original or try stronger compression.",
        );
      say("");
      setResult({
        url: URL.createObjectURL(b),
        size: b.size,
        label: originalFits
          ? "Original already fits"
          : limit && exact
            ? "Exact size ready"
            : factor
              ? factor + "× upscale complete"
              : pdf
                ? "PDF compressed"
                : cropping
                  ? "Crop complete"
                  : compress
                    ? "Image compressed"
                    : "Resize complete",
        detail: limit
          ? describe(b.size) +
            (exact && b.size > encoded.size
              ? " · " + describe(b.size - encoded.size) + " padding"
              : "")
          : pdf
            ? format(file.size) + " → " + format(b.size)
            : (cropping ? box.slice(2) : target).join(" × ") +
              " px · " +
              b.type.split("/")[1].toUpperCase() +
              " · " +
              format(b.size),
        filename:
          "ApplyDesk-" +
          (cropping
            ? "crop-" + box.slice(2).join("x") + "." + ext
            : pdf
              ? "compressed.pdf"
              : target.join("x") + (png ? ".png" : ".jpg")),
      });
    } catch (e) {
      say(
        pdf && !(e instanceof SizeError)
          ? "Could not compress this PDF. Check for a password, file damage or oversized pages."
          : e.message,
      );
    } finally {
      setBusy(false);
    }
  }

  const view = (
    <canvas
      ref={preview}
      style={{
        width:
          "min(100%, " + (src ? (410 * src.width) / src.height : 0) + "px)",
      }}
    />
  );
  return (
    <div
      className="fileTools work"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        if (!busy) open(e.dataTransfer.files[0]);
      }}
    >
      <section className="card fileStage">
        <input
          hidden
          ref={picker}
          type="file"
          accept={pdf ? "application/pdf" : "image/png,image/jpeg,image/webp"}
          onChange={(e) => {
            open(e.target.files[0]);
            e.target.value = "";
          }}
        />
        {!file && !src ? (
          <div className="drop" onClick={() => !busy && picker.current.click()}>
            <div className="toolArt">
              <Icon />
            </div>
            <h2>{pdf ? "Drop your PDF here" : "Drop your image here"}</h2>
            <p>{pdf ? "PDF" : "JPG, PNG or WebP"} up to 50 MB</p>
            <button disabled={busy} className="primary upload">
              {busy ? (
                <>
                  <LoaderCircle className="spinJob" />
                  {task}
                </>
              ) : (
                <>
                  <Upload />
                  {pdf ? "Choose PDF" : "Choose image"}
                </>
              )}
            </button>
          </div>
        ) : (
          <>
            <div className="sourceInfo">
              <div>
                <strong>{file?.name || "Edited portrait"}</strong>
                <p>
                  {src && src.width + " × " + src.height + " px "}
                  {file && format(file.size)}
                </p>
              </div>
              <button
                className="link"
                disabled={busy}
                onClick={() => picker.current.click()}
              >
                Replace
              </button>
              <button
                aria-label="Clear file"
                disabled={busy}
                onClick={() => choose(null, null)}
              >
                <X />
              </button>
            </div>
            <div className="bigPreview" aria-busy={busy}>
              {busy && (
                <div className="jobShade" aria-hidden="true">
                  <LoaderCircle className="spinJob" />
                  {task}
                </div>
              )}
              {pdf ? (
                <div className="toolArt">
                  <FileText />
                </div>
              ) : cropping ? (
                <ReactCrop
                  crop={crop}
                  aspect={ratio || undefined}
                  disabled={busy}
                  keepSelection
                  ruleOfThirds
                  onChange={(_, c) => {
                    reset();
                    setCrop(c);
                  }}
                >
                  <canvas ref={preview} />
                </ReactCrop>
              ) : (
                view
              )}
            </div>
          </>
        )}
        {!pdf && photo && src !== photo && (
          <button
            className="link reuse"
            disabled={busy}
            onClick={() => choose(photo, null)}
          >
            Use edited passport photo
          </button>
        )}
      </section>
      <section className="card fileSettings">
        <h2>
          <Icon />
          {pdf
            ? "PDF settings"
            : cropping
              ? "Crop settings"
              : compress
                ? "Compression settings"
                : "Image size"}
        </h2>
        {!src && !file && (
          <p className="placeholderText">
            {pdf
              ? "Choose a PDF to select compression strength."
              : cropping
                ? "Choose an image to crop freely or select a fixed ratio."
                : compress
                  ? "Choose an image to set a JPG size limit in KB."
                  : "Choose an image to enter dimensions or upscale by 2× or 4×."}
          </p>
        )}
        {pdf && (
          <p>
            Best for scans. The copy contains page images only. Selectable text,
            links, forms and digital signatures will be lost. Keep your
            original.
          </p>
        )}
        <fieldset disabled={busy}>
          {cropping && src && (
            <>
              <label>
                Aspect ratio
                <select
                  value={ratio}
                  onChange={(e) => {
                    reset();
                    setRatio(+e.target.value);
                    preset(src, +e.target.value);
                  }}
                >
                  {[
                    [0, "Freeform"],
                    [1, "Square · 1:1"],
                    [7 / 9, "Passport · 7:9"],
                    [3 / 4, "Portrait · 3:4"],
                    [4 / 3, "Landscape · 4:3"],
                    [16 / 9, "Wide · 16:9"],
                  ].map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <div className="cropFields">
                {[2, 3, 0, 1].map((i) => (
                  <label key={i}>
                    {["Left", "Top", "Width", "Height"][i]} (px)
                    <input
                      type="number"
                      min={i >= 2 ? 1 : 0}
                      value={box?.[i] ?? 0}
                      onChange={(e) => setSelection(i, e.target.value)}
                      onFocus={(e) => e.target.select()}
                    />
                  </label>
                ))}
              </div>
              <p>Choose Freeform to edit width and height independently.</p>
              <button
                className="link"
                onClick={() => {
                  reset();
                  preset(src, ratio);
                }}
              >
                <RotateCcw />
                Reset crop
              </button>
              <label>
                Output
                <select
                  value={ext}
                  onChange={(e) => {
                    reset();
                    setExt(e.target.value);
                  }}
                >
                  <option value="png">PNG</option>
                  <option value="jpg">JPG</option>
                </select>
              </label>
            </>
          )}
          {src && !cropping && (
            <>
              <div className="fields">
                {["Width (px)", "Height (px)"].map((label, i) => (
                  <label key={label}>
                    {label}
                    <input
                      type="number"
                      min="1"
                      value={dims[i]}
                      onChange={(e) => dimension(i, e.target.value)}
                    />
                  </label>
                ))}
              </div>
              <label className="lock">
                <input
                  type="checkbox"
                  checked={locked}
                  onChange={(e) => {
                    reset();
                    lock(e.target.checked);
                    if (e.target.checked) setDims([src.width, src.height]);
                  }}
                />
                Keep proportions
              </label>
              {!compress && (
                <>
                  <label>
                    Output
                    <select
                      value={png ? "png" : "jpg"}
                      onChange={(e) => {
                        reset();
                        setPNG(e.target.value === "png");
                      }}
                    >
                      <option value="png">PNG · lossless encoding</option>
                      <option value="jpg">JPG · smaller file</option>
                    </select>
                  </label>
                  <div className="presets">
                    {[1, 2, 4].map((k) => (
                      <button
                        key={k}
                        onClick={() => {
                          reset();
                          lock(true);
                          const target = [src.width * k, src.height * k];
                          setDims(target);
                          if (k > 1) run(target, k);
                        }}
                      >
                        {k === 1 ? "Original" : k + "× upscale"}
                      </button>
                    ))}
                  </div>
                  {!busy && !result && !message && (
                    <p>
                      Choose 2× or 4× to start immediately. For custom
                      dimensions, select Resize image.
                    </p>
                  )}
                </>
              )}
            </>
          )}
          {pdf && file && (
            <label>
              Quality ceiling
              <select
                value={quality}
                onChange={(e) => {
                  reset();
                  setQuality(+e.target.value);
                }}
              >
                <option value="0">Strong · 96 dpi</option>
                <option value="1">Balanced · 135 dpi</option>
                <option value="2">Light · 180 dpi</option>
                <option value="3">High detail · 240 dpi</option>
              </select>
            </label>
          )}
          {((pdf && file) || (src && (cropping ? ext === "jpg" : !png))) && (
            <SizeSettings
              value={settings}
              pdf={pdf}
              optional={!compress && !pdf}
              onChange={(value) => {
                reset();
                setSettings(value);
              }}
            />
          )}
        </fieldset>
        <Process
          busy={busy}
          done={!!result}
          label={busy ? task : message || result?.label}
          detail={
            busy
              ? !pdf && src
                ? (cropping ? box.slice(2) : dims).join(" × ") + " px"
                : null
              : result?.detail
          }
        />
        {result ? (
          <a className="primary" download={result.filename} href={result.url}>
            <Download />
            Download {result.filename.split(".").pop().toUpperCase()}
          </a>
        ) : (
          !busy &&
          (src || file) && (
            <button
              disabled={busy}
              className="primary wide"
              onClick={() => run()}
            >
              {cropping
                ? "Crop image"
                : pdf
                  ? "Compress PDF"
                  : compress
                    ? "Compress image"
                    : "Resize image"}
            </button>
          )
        )}
      </section>
    </div>
  );
}
