import React, { useEffect, useLayoutEffect, useRef } from "react";
export function Shortcuts() {
  return (
    <div className="keys">
      {[
        ["Open photo", "Ctrl + O"],
        ["Paste photo", "Ctrl + V"],
        ["Save sheet JPG", "Ctrl + S"],
        ["Save sheet PDF", "Ctrl + Shift + S"],
        ["Print sheet", "Ctrl + P"],
        ["Undo / redo", "Ctrl + Z / Ctrl + Y"],
        ["Toggle guides", "G"],
        ["Select copies", "4 / 8"],
        ["Show shortcuts", "?"],
      ].map(([label, key]) => (
        <div key={key}>
          {label}
          <kbd>{key}</kbd>
        </div>
      ))}
      <p>On Mac, use ⌘ instead of Ctrl. Shift + ⌘ + Z also redoes an edit.</p>
    </div>
  );
}
export function useShortcuts({
  img,
  pos,
  cut,
  busy,
  modal,
  show,
  pick,
  save,
  print,
  restore,
  toggleGuides,
  setCount,
}) {
  const history = useRef({ items: [], index: -1 });
  function step(dir) {
    const h = history.current,
      next = h.items[h.index + dir];
    if (!next || busy) return;
    h.index += dir;
    h.stamp = 0;
    restore(next, dir);
  }
  useLayoutEffect(() => {
    const h = history.current;
    if (h.img !== img) {
      history.current = {
        img,
        items: img ? [{ pos, cut }] : [],
        index: img ? 0 : -1,
      };
      return;
    }
    if (!img) return;
    const prev = h.items[h.index];
    if (prev.pos === pos && prev.cut === cut) return;
    const changed = Object.keys(pos).filter((k) => pos[k] !== prev.pos[k]);
    const key = changed.every((k) => ["x", "y", "zoom"].includes(k))
      ? "crop"
      : changed.length === 1
        ? changed[0]
        : "other";
    const time = performance.now();
    if (prev.pos.face !== pos.face) {
      h.items = [{ pos, cut }];
      h.index = 0;
      h.stamp = 0;
      return;
    }
    const group =
      prev.cut === cut &&
      ["crop", "brightness", "contrast", "sharp", "touchup"].includes(key) &&
      h.key === key &&
      time - h.stamp < 450 &&
      h.index > 0 &&
      h.index === h.items.length - 1 &&
      !(key === "touchup" && (!prev.pos.touchup || !pos.touchup));
    h.items.length = h.index + 1;
    if (group) h.items[h.index] = { pos, cut };
    else {
      h.items.push({ pos, cut });
      if (h.items.length > 25) h.items.shift();
      h.index = h.items.length - 1;
    }
    h.key = key;
    h.stamp = time;
  }, [img, pos, cut]);
  useEffect(() => {
    function shortcut(e) {
      if (
        modal ||
        e.altKey ||
        e.repeat ||
        e.target.closest?.(
          "input:not([type=range]),textarea,select,[contenteditable]",
        )
      )
        return;
      const k = e.key.toLowerCase(),
        mod = e.ctrlKey || e.metaKey;
      if (!mod && k === "?") {
        e.preventDefault();
        show("Keyboard shortcuts");
        return;
      }
      if (mod && k === "o") {
        e.preventDefault();
        pick();
        return;
      }
      if (!img || busy) return;
      if (mod && ["s", "p", "z", "y"].includes(k)) {
        e.preventDefault();
        if (k === "s") save(e.shiftKey ? "PDF" : "JPG");
        else if (k === "p") print();
        else step(k === "y" || e.shiftKey ? 1 : -1);
      } else if (!mod) {
        if (k === "g") toggleGuides();
        if (k === "4" || k === "8") setCount(+k);
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  });
  return step;
}
