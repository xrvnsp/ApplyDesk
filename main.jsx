import SizeSettings, { initialSize } from "./SizeSettings";
import { describe, byteTarget, SizeError } from "./target";
import { paintStatus } from "./Process";
import React, { useState, useEffect, useRef, useMemo } from "react";
import FileTools, { tools } from "./FileTools";
import { Shortcuts, useShortcuts } from "./shortcuts";
import { createRoot } from "react-dom/client";
import {
  Crop,
  Keyboard,
  SlidersHorizontal,
  Undo2,
  Redo2,
  CircleHelp,
  Upload,
  Printer,
  Download,
  Check,
  ScanFace,
  Image as Photo,
  Images,
  ShieldCheck,
  X,
  RotateCcw,
  WandSparkles,
  Sun,
  Moon,
  Sparkles,
  Contrast,
  ZoomIn,
  FileText,
  ArrowRight,
  Move,
  Layers,
  LoaderCircle,
  Replace,
  Expand,
} from "lucide-react";
import "@fontsource-variable/inter/index.css";
import "./style.css";
import { cropBox, portrait, sheet, jpg, pdf, detect, remove } from "./photo";

function Art() {
  return (
    <div className="art" aria-hidden="true">
      <div className="back" />
      <div className="front">
        <img src="/sample.svg" />
      </div>
      <svg viewBox="0 0 200 145" fill="currentColor">
        <path d="M38 26q2 14 13 15-11 2-13 15-2-13-13-15 11-1 13-15M165 78q2 11 11 12-9 2-11 12-2-10-11-12 9-1 11-12" />
        <circle cx="157" cy="30" r="3" />
        <circle cx="39" cy="102" r="2.6" />
      </svg>
    </div>
  );
}
function Layout({ n, current, select, src }) {
  return (
    <button
      className={"layout " + (current === n ? "selected" : "")}
      aria-pressed={current === n}
      onClick={() => select(n)}
    >
      <span className="radio">
        {current === n && <Check size={12} strokeWidth={3.2} />}
      </span>
      <span className="mini">
        {Array.from({ length: n }, (_, i) => (
          <span
            key={i}
            style={{
              gridColumn: (i % (n / 2)) + 1,
              gridRow: Math.floor(i / (n / 2)) + 1,
            }}
          >
            {src && <img src={src} alt="" />}
          </span>
        ))}
      </span>
      {n} photos
    </button>
  );
}
function Display({ image }) {
  const ref = useRef();
  useEffect(() => {
    ref.current.getContext("2d").drawImage(image, 0, 0);
  }, [image]);
  return <canvas ref={ref} width={image.width} height={image.height} />;
}
const adjust = {
  auto: false,
  sharp: 0,
  brightness: 0,
  contrast: 0,
  touchup: 0,
};
function CropGuide() {
  return (
    <svg className="guide" viewBox="0 0 350 450" aria-hidden="true">
      <g fill="none" stroke="white" strokeWidth="1.8" strokeDasharray="8 6">
        <path d="M175 0V450 M0 27H350 M0 184H105 M245 184H350 M0 336H350" />
        <ellipse
          cx="175"
          cy="181.5"
          rx="108"
          ry="154.5"
          strokeDasharray="4 5"
        />
      </g>
      {[
        [27, "Head"],
        [184, "Eyes"],
        [336, "Chin"],
      ].map(([y, title]) => (
        <g key={title} transform={"translate(5 " + y + ")"}>
          <rect
            x="0"
            y="-13"
            width="57"
            height="26"
            rx="6"
            fill="#102748"
            opacity=".86"
          />
          <text
            x="28.5"
            y="5"
            textAnchor="middle"
            fill="white"
            fontSize="16"
            fontWeight="550"
          >
            {title}
          </text>
        </g>
      ))}
    </svg>
  );
}

const tabs = [
  [
    "passport",
    "Passport photo",
    ScanFace,
    "Passport photo maker",
    "Crop, arrange and print passport photos in seconds.",
  ],
  [
    "resize",
    tools[1],
    Expand,
    tools[1],
    "Set exact dimensions or enlarge an image without generating new details.",
  ],
  [
    "crop",
    "Image cropper",
    Crop,
    "Image cropper",
    "Drag the crop area or its edges to frame your image.",
  ],
  [
    "image",
    tools[0],
    Photo,
    tools[0],
    "Choose a maximum file size for your JPG.",
  ],
  [
    "pdf",
    tools[2],
    FileText,
    tools[2],
    "Reduce the file size of scanned documents.",
  ],
];
function currentTab() {
  return Math.max(
    0,
    tabs.findIndex((t) => t[0] === location.hash.slice(1)),
  );
}
function App() {
  const [tab, setTab] = useState(currentTab);
  useEffect(() => {
    function update() {
      setTab(currentTab());
    }
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  function navigate(index) {
    setTab(index);
    location.hash = tabs[index][0];
  }

  const [dark, setDark] = useState(
    () => document.documentElement.dataset.theme === "dark",
  );
  function switchTheme() {
    const theme = dark ? "light" : "dark";
    document.documentElement.dataset.theme = theme;
    setDark(!dark);
    try {
      localStorage.setItem("applydesk.theme", theme);
    } catch {}
  }
  const frame = useRef();
  const [guides, setGuides] = useState(() => {
    try {
      return localStorage.getItem("applydesk.guides") !== "off";
    } catch {
      return true;
    }
  });
  function toggleGuides() {
    setGuides(!guides);
    try {
      localStorage.setItem("applydesk.guides", guides ? "off" : "on");
    } catch {}
  }
  const [img, setImg] = useState(null),
    [pos, setPos] = useState(null),
    [count, setCount] = useState(8);
  const [message, say] = useState(""),
    [busy, setBusy] = useState(false),
    [cut, setCut] = useState(null);
  const [modal, show] = useState(""),
    [hover, highlight] = useState(false);
  const file = useRef(),
    dialog = useRef(),
    version = useRef(0),
    base = useRef(),
    drag = useRef();
  const photo = useMemo(() => img && portrait(img, pos, cut), [img, pos, cut]);
  const thumb = useMemo(() => {
    if (!photo) return;
    const t = document.createElement("canvas");
    t.width = 70;
    t.height = 90;
    t.getContext("2d").drawImage(photo, 0, 0, 70, 90);
    return t.toDataURL();
  }, [photo]);
  const printSheet = useMemo(
    () => photo && modal === "Sheet preview" && sheet(photo, count),
    [photo, count, modal],
  );
  const paper = useRef();
  useEffect(() => {
    function prepare() {
      if (!tab && photo) sheet(photo, count, paper.current);
    }
    window.addEventListener("beforeprint", prepare);
    return () => window.removeEventListener("beforeprint", prepare);
  }, [photo, count, tab]);
  const name = "ApplyDesk-" + count + "-photos";
  function clear() {
    version.current++;
    setImg(null);
    setPos(null);
    setCut(null);
    setBusy(false);
    say("");
  }
  async function load(f) {
    if (!f) return;
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(f.type) ||
      f.size > 20 * 1024 * 1024
    ) {
      say("Choose a JPG, PNG or WebP file up to 20 MB.");
      return;
    }
    const id = ++version.current;
    setBusy(false);
    say("Opening photo…");
    try {
      const image = await createImageBitmap(f);
      if (id !== version.current) return;
      const initial = {
        level: false,
        x: image.width / 2,
        y: image.height / 2,
        zoom: 1,
        ...adjust,
      };
      base.current = initial;
      setPos(initial);
      setImg(image);
      setCut(null);
      say("Finding face…");
      try {
        const crop = await detect(image);
        if (id !== version.current) return;
        if (crop) {
          base.current = { ...initial, ...crop };
          setPos((p) => ({ ...p, ...crop }));
          say("Face centered automatically");
        } else say("Drag and zoom to center one face.");
      } catch {
        if (id === version.current)
          say("Auto crop unavailable. Drag and zoom to adjust.");
      }
    } catch {
      if (id === version.current)
        say("Cannot open this file. Try a different photo.");
    }
  }
  async function sample() {
    const image = new Image();
    image.src = "/sample.svg";
    await image.decode();
    const c = document.createElement("canvas");
    c.width = 420;
    c.height = 540;
    c.getContext("2d").drawImage(image, 0, 0);
    c.toBlob(load);
  }
  useEffect(() => {
    function paste(e) {
      if (!dialog.current.open && !tab && e.clipboardData.files[0])
        load(e.clipboardData.files[0]);
    }

    window.addEventListener("paste", paste);
    return () => {
      window.removeEventListener("paste", paste);
    };
  }, [tab]);
  useEffect(() => {
    if (modal) dialog.current.showModal();
    else dialog.current.close();
  }, [modal]);
  function move(change) {
    version.current++;
    setBusy(false);
    setCut(null);
    say(cut ? "Crop changed. Background restored." : "");
    setPos((p) => ({ ...p, ...change }));
  }
  React.useLayoutEffect(() => {
    const target = frame.current;
    if (!target || !img) return;
    function wheel(e) {
      if (!e.deltaY || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      const delta =
        e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 300 : 1);
      const zoom = Math.min(
        8,
        Math.max(
          1,
          pos.zoom * Math.exp(-Math.max(-300, Math.min(300, delta)) * 0.0015),
        ),
      );
      if (zoom === pos.zoom) return;
      const rect = target.getBoundingClientRect();
      const b = cropBox(img, pos);
      const ratio = pos.zoom / zoom;
      const cx =
        b.x +
        b.w *
          (0.5 + ((e.clientX - rect.left) / rect.width - 0.5) * (1 - ratio));
      const cy =
        b.y +
        b.h *
          (0.5 + ((e.clientY - rect.top) / rect.height - 0.5) * (1 - ratio));
      const next = cropBox(img, { zoom, x: cx, y: cy });
      move({ zoom, x: next.x + next.w / 2, y: next.y + next.h / 2 });
    }
    target.addEventListener("wheel", wheel, { passive: false });
    return () => target.removeEventListener("wheel", wheel);
  });
  async function background() {
    if (cut) {
      setCut(null);
      say("Original background restored");
      return;
    }
    const id = ++version.current;
    setBusy(true);
    say("Removing background…");
    try {
      const result = await remove(portrait(img, { ...pos, ...adjust }));
      if (id !== version.current) return;
      setCut(result.image);
      say(
        result.local
          ? "Background removed on this device"
          : "Background removed",
      );
    } catch {
      if (id === version.current)
        say("Could not remove background. Try again.");
    } finally {
      if (id === version.current) setBusy(false);
    }
  }
  const [exportSize, setExportSize] = useState(() => initialSize());
  const [saving, setSaving] = useState("");
  async function save(format) {
    if (saving || busy) return;
    const job = version.current;
    setSaving(format === "PDF" ? "Preparing PDF…" : "Preparing JPG…");
    try {
      await paintStatus();
      if (job !== version.current) return;

      const bytes = format === "single" ? byteTarget(exportSize) : 0,
        exact = exportSize.mode === "exact";
      const n =
        format === "PDF"
          ? await pdf(sheet(photo, count), name)
          : format === "single"
            ? await jpg(photo, "ApplyDesk-35x45mm", bytes, exact)
            : await jpg(sheet(photo, count), name);
      if (job === version.current) say("Download started · " + describe(n));
    } catch (e) {
      say(
        e instanceof SizeError
          ? e.message
          : "Download failed. Please try again.",
      );
    } finally {
      setSaving("");
    }
  }
  const pick = () => file.current.click();
  const print = () => {
    show("");
    dialog.current.close();
    setTimeout(() => window.print(), 100);
  };
  const step = useShortcuts({
    img,
    pos,
    cut,
    busy,
    modal: modal || tab,
    show,
    pick,
    save,
    print,
    toggleGuides,
    setCount,
    restore(next, dir) {
      version.current++;
      setPos(next.pos);
      setCut(next.cut);
      say(dir < 0 ? "Edit undone" : "Edit redone");
    },
  });
  return (
    <>
      <header>
        <div className="wrap flex items-center justify-between">
          <div className="brand flex items-center">
            <img width="36" src="/logo.svg" alt="" />
            Apply<span>Desk</span>
          </div>
          <div className="headerActions">
            {!tab && (
              <button
                className="shortcutIcon"
                title="Keyboard shortcuts (?)"
                aria-label="Keyboard shortcuts"
                onClick={() => show("Keyboard shortcuts")}
              >
                <Keyboard />
              </button>
            )}
            <button
              className="themeButton"
              aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
              title={dark ? "Light mode" : "Dark mode"}
              onClick={switchTheme}
            >
              {dark ? <Sun /> : <Moon />}
            </button>
            {!tab && (
              <button className="help" onClick={() => show("How it works")}>
                <CircleHelp />
                How it works
              </button>
            )}
          </div>
        </div>
      </header>
      <main className="wrap">
        <nav role="tablist" className="appTabs" aria-label="ApplyDesk tools">
          {tabs.map(([id, label, Icon], i) => (
            <button
              role="tab"
              aria-label={label}
              id={"tab-" + id}
              key={id}
              aria-selected={i === tab}
              aria-controls={"panel-" + id}
              tabIndex={i === tab ? 0 : -1}
              onClick={() => navigate(i)}
              onKeyDown={(e) => {
                const next = {
                  ArrowRight: (i + 1) % tabs.length,
                  ArrowLeft: (i + tabs.length - 1) % tabs.length,
                  Home: 0,
                  End: tabs.length - 1,
                }[e.key];
                if (next !== undefined) {
                  e.preventDefault();
                  navigate(next);
                  document.getElementById("tab-" + tabs[next][0]).focus();
                }
              }}
            >
              <Icon />
              <span className="longName">{label}</span>
              <span className="shortName">
                {["Passport", "Resize", "Crop", "Compress", "PDF"][i]}
              </span>
            </button>
          ))}
        </nav>
        <div className="intro">
          <h1>{tabs[tab][3]}</h1>
          <p>{tabs[tab][4]}</p>
        </div>
        <input
          hidden
          type="file"
          ref={file}
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => {
            load(e.target.files[0]);
            e.target.value = "";
          }}
        />
        <div
          role="tabpanel"
          id="panel-passport"
          aria-labelledby="tab-passport"
          hidden={tab !== 0}
        >
          {" "}
          <div className="work">
            <section
              className={"card left " + (hover ? "hover" : "")}
              onDragOver={(e) => {
                e.preventDefault();
                highlight(true);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget))
                  highlight(false);
              }}
              onDrop={(e) => {
                e.preventDefault();
                highlight(false);
                load(e.dataTransfer.files[0]);
              }}
            >
              {!img ? (
                <>
                  <div className="drop" onClick={pick}>
                    <Art />
                    <h2>Drop your photo here</h2>
                    <p>JPG, PNG or WebP up to 20 MB</p>
                    <button className="primary upload">
                      <Upload />
                      Upload photo
                    </button>
                    <div className="paste">
                      or paste with <kbd>Ctrl</kbd> + <kbd>V</kbd>
                    </div>
                    {message && (
                      <div className="status" role="status">
                        {message.endsWith("…") && (
                          <LoaderCircle className="spinJob" />
                        )}
                        {message}
                      </div>
                    )}
                  </div>
                  <div className="sample flex items-center justify-center">
                    No photo handy?{" "}
                    <button onClick={sample}>
                      Try a sample <ArrowRight size={15} />
                    </button>
                  </div>
                </>
              ) : (
                <div className="editor">
                  <div className="flex items-center justify-between">
                    <h2>
                      <ScanFace />
                      Edit photo
                    </h2>
                    <div className="undo">
                      <button
                        title="Undo"
                        aria-label="Undo"
                        onClick={() => step(-1)}
                      >
                        <Undo2 />
                      </button>
                      <button
                        title="Redo"
                        aria-label="Redo"
                        onClick={() => step(1)}
                      >
                        <Redo2 />
                      </button>
                    </div>
                    <button className="link" onClick={clear}>
                      <X />
                      Start over
                    </button>
                  </div>
                  <div className="editBody">
                    <div className="crop">
                      <div
                        className="frame"
                        ref={frame}
                        tabIndex={0}
                        role="group"
                        aria-label="Adjust crop with arrow keys"
                        onKeyDown={(e) => {
                          const d = {
                            ArrowLeft: [1, 0],
                            ArrowRight: [-1, 0],
                            ArrowUp: [0, 1],
                            ArrowDown: [0, -1],
                          }[e.key];
                          if (d) {
                            e.preventDefault();
                            move({ x: pos.x + d[0] * 5, y: pos.y + d[1] * 5 });
                          }
                        }}
                        onPointerDown={(e) => {
                          e.currentTarget.setPointerCapture(e.pointerId);
                          const b = cropBox(img, pos);
                          drag.current = {
                            x: e.clientX,
                            y: e.clientY,
                            cx: b.x + b.w / 2,
                            cy: b.y + b.h / 2,
                            s: b.w / e.currentTarget.clientWidth,
                          };
                        }}
                        onPointerMove={(e) => {
                          const d = drag.current;
                          if (
                            !d ||
                            !e.currentTarget.hasPointerCapture(e.pointerId)
                          )
                            return;
                          const b = cropBox(img, pos);
                          move({
                            x: Math.max(
                              b.w / 2,
                              Math.min(
                                img.width - b.w / 2,
                                d.cx + (d.x - e.clientX) * d.s,
                              ),
                            ),
                            y: Math.max(
                              b.h / 2,
                              Math.min(
                                img.height - b.h / 2,
                                d.cy + (d.y - e.clientY) * d.s,
                              ),
                            ),
                          });
                        }}
                        onLostPointerCapture={() => (drag.current = null)}
                      >
                        <Display image={photo} />
                        {guides && <CropGuide />}
                      </div>
                      <span>
                        <Move size={14} />
                        Drag to move{" "}
                        <i className="wheelHint">· Scroll to zoom</i>
                      </span>
                    </div>
                    <div className="controls">
                      <div className="quickActions">
                        <button
                          aria-pressed={pos.auto}
                          onClick={() => setPos({ ...pos, auto: !pos.auto })}
                        >
                          <WandSparkles />
                          Auto enhance
                        </button>
                        <button
                          disabled={!pos.face}
                          title={
                            pos.face
                              ? "Level the eyes and crop edges"
                              : "Needs one detected face"
                          }
                          aria-pressed={pos.level}
                          onClick={() => move({ level: !pos.level })}
                        >
                          <ScanFace />
                          Auto straighten
                        </button>
                      </div>
                      <button
                        className="guideSwitch"
                        role="switch"
                        aria-label="Crop guides"
                        aria-checked={guides}
                        onClick={toggleGuides}
                      >
                        <ScanFace />
                        Crop guides <b>{guides ? "On" : "Off"}</b>
                        <i />
                      </button>
                      {[
                        [ZoomIn, "zoom", "Zoom"],
                        [Sun, "brightness", "Brightness"],
                        [Contrast, "contrast", "Contrast"],
                        [SlidersHorizontal, "sharp", "Sharpen"],
                      ].map(([Icon, k, label]) => (
                        <label key={k}>
                          <span>
                            <Icon />
                            {label}
                            <b>
                              {k === "zoom"
                                ? Math.round(pos[k] * 100) + "%"
                                : pos[k]}
                            </b>
                          </span>
                          <input
                            type="range"
                            min={k === "zoom" ? 1 : k === "sharp" ? 0 : -80}
                            max={k === "zoom" ? 8 : k === "sharp" ? 100 : 80}
                            step={k === "zoom" ? 0.01 : 1}
                            value={pos[k]}
                            onChange={(e) =>
                              k === "zoom"
                                ? move({ zoom: +e.target.value })
                                : setPos({ ...pos, [k]: +e.target.value })
                            }
                          />
                        </label>
                      ))}
                      <button
                        className="touchButton"
                        aria-pressed={pos.touchup > 0}
                        disabled={!pos.face}
                        onClick={() =>
                          setPos({ ...pos, touchup: pos.touchup ? 0 : 45 })
                        }
                      >
                        <Sparkles />
                        Face touch-up <b>{pos.touchup ? "On" : "Off"}</b>
                      </button>
                      {!pos.face && <p>Touch-up needs one detected face.</p>}
                      {pos.touchup > 0 && (
                        <div className="smooth">
                          <label>
                            <span>
                              Wrinkle smoothing<b>{pos.touchup}%</b>
                            </span>
                            <input
                              type="range"
                              min="1"
                              max="100"
                              value={pos.touchup}
                              onChange={(e) =>
                                setPos({ ...pos, touchup: +e.target.value })
                              }
                            />
                          </label>
                          <p>
                            For personal prints. Turn off for official passport
                            photos.
                          </p>
                        </div>
                      )}
                      <button
                        className="outline bgBtn"
                        disabled={busy}
                        onClick={background}
                      >
                        {busy ? (
                          <LoaderCircle className="spinJob" />
                        ) : (
                          <WandSparkles />
                        )}
                        {busy
                          ? "Removing background…"
                          : cut
                            ? "Restore background"
                            : "Remove background"}
                      </button>
                      <p>
                        {cut
                          ? "Changing the crop restores the original background."
                          : "Removal sends your cropped photo to Cloudflare."}
                      </p>
                    </div>
                  </div>
                  <div className="status" role="status">
                    {(saving || message.endsWith("…")) && (
                      <LoaderCircle className="spinJob" />
                    )}
                    {saving || message}
                  </div>
                  <details className="exportSettings fileTools">
                    <summary>
                      Single photo size ·{" "}
                      {exportSize.mode === "auto"
                        ? "Automatic"
                        : (exportSize.mode === "exact" ? "Exact " : "Max ") +
                          exportSize.amount +
                          (exportSize.unit === 1000 ? " KB" : " KiB")}
                    </summary>
                    <SizeSettings
                      value={exportSize}
                      onChange={setExportSize}
                      optional
                    />
                  </details>
                  <div className="tools flex items-center justify-between">
                    <button onClick={pick}>
                      <Replace />
                      Replace
                    </button>
                    <button
                      onClick={() => {
                        move(base.current);
                        say("Adjustments reset");
                      }}
                    >
                      <RotateCcw />
                      Reset
                    </button>
                    <button
                      className="link"
                      disabled={busy}
                      onClick={() => save("single")}
                    >
                      <Download />
                      Single photo
                    </button>
                  </div>
                </div>
              )}
            </section>
            <section className="card right">
              <h2>
                <Layers />
                Print layout
              </h2>
              <div className="options grid grid-cols-2 gap-3">
                {[4, 8].map((n) => (
                  <Layout
                    key={n}
                    n={n}
                    select={setCount}
                    current={count}
                    src={thumb}
                  />
                ))}
              </div>
              <div className="sizes">
                <div>
                  <ScanFace />
                  Photo size<strong>35 × 45 mm</strong>
                </div>
                <div>
                  <Images />
                  Paper size<strong>4 × 6 in</strong>
                </div>
              </div>
              {photo && (
                <button
                  className="link preview"
                  onClick={() => show("Sheet preview")}
                >
                  <Expand />
                  Preview sheet
                </button>
              )}
              <button
                className="primary wide"
                disabled={!photo || busy}
                onClick={print}
              >
                <Printer />
                Print sheet
              </button>

              <button
                className="outline wide"
                disabled={!photo || busy || !!saving}
                onClick={() => save("JPG")}
              >
                {saving ? (
                  <>
                    <LoaderCircle className="spinJob" />
                    {saving}
                  </>
                ) : (
                  <>
                    <Download />
                    Download sheet
                  </>
                )}
              </button>
              <p className="sheetQuality">
                JPG · 3048 × 2032 px · Maximum quality
              </p>
              <button
                className="link sheetPDF"
                disabled={!photo || busy || !!saving}
                onClick={() => save("PDF")}
              >
                <FileText />
                Sheet as PDF
              </button>
            </section>
          </div>
        </div>
        {tabs.slice(1).map(([id, label], i) => (
          <div
            key={id}
            role="tabpanel"
            id={"panel-" + id}
            aria-labelledby={"tab-" + id}
            hidden={tab !== i + 1}
          >
            <FileTools active={tab === i + 1} tool={label} photo={photo} />
          </div>
        ))}
        <footer>
          <ShieldCheck />
          {tab
            ? "Files are processed on your device."
            : "Photos stay on your device unless you remove the background."}
        </footer>
      </main>
      <dialog ref={dialog} onCancel={() => show("")} aria-label={modal}>
        <div className="flex items-center justify-between">
          <h2>{modal}</h2>
          <button aria-label="Close" onClick={() => show("")}>
            <X />
          </button>
        </div>
        {modal === "Keyboard shortcuts" ? (
          <Shortcuts />
        ) : modal === "How it works" ? (
          <ol>
            <li>
              <b>Choose a photo.</b> Upload, drop or paste a clear portrait with
              one face.
            </li>
            <li>
              <b>Check the crop.</b> Switch Crop guides on to center the face
              and check the head, eyes and chin. The marks are approximate and
              never print. Check your application’s photo rules. Scroll over the
              portrait to zoom. Drag and zoom as needed. Remove the background
              last. Changing the crop restores the original background.
            </li>
            <li>
              <b>Pick 4 or 8 copies.</b> Four copies fill the left half of the
              sheet. Download sheet saves a full-quality JPG. For one digital
              photo, choose Single photo.
            </li>
            <li>
              <b>Print at actual size.</b> Use 4 × 6 inch landscape paper, 100%
              scale, no margins or headers. Turn off borderless enlargement.
              Check a test print with a ruler.
            </li>
          </ol>
        ) : (
          printSheet && (
            <>
              <Display image={printSheet} />
              <p>4 × 6 in · Landscape · 100% scale · No margins</p>
              <button className="primary wide" onClick={print}>
                <Printer />
                Print sheet
              </button>
            </>
          )
        )}
      </dialog>
      {!tab && photo && (
        <div id="print">
          <canvas ref={paper} />
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
