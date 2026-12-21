import React from "react";
import { describe } from "./target";
export const initialSize = (enabled = false, pdf = false) => ({
  mode: enabled ? "exact" : "auto",
  amount: pdf ? 200 : 100,
  unit: 1000,
});
export default function SizeSettings({
  value,
  onChange,
  pdf = false,
  optional = false,
}) {
  const update = (change) => onChange({ ...value, ...change });
  const bytes = Math.round(value.amount * value.unit);
  return (
    <div className="sizeSettings">
      <label>
        File size
        <select
          value={value.mode}
          onChange={(e) => update({ mode: e.target.value })}
        >
          {optional && <option value="auto">Automatic</option>}
          <option value="exact">Exact size</option>
          <option value="max">Maximum size</option>
        </select>
      </label>
      {value.mode !== "auto" && (
        <>
          <div className="fields">
            <label>
              Target size
              <input
                type="number"
                min="1"
                step="any"
                inputMode="decimal"
                value={value.amount}
                onChange={(e) => update({ amount: e.target.value })}
              />
            </label>
            <label>
              Unit
              <select
                value={value.unit}
                onChange={(e) => update({ unit: +e.target.value })}
              >
                <option value="1000">KB · 1,000 bytes</option>
                <option value="1024">KiB · 1,024 bytes</option>
              </select>
            </label>
          </div>
          <div className="presets">
            {(pdf ? [100, 200, 500, 1000] : [20, 50, 100, 200]).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => update({ amount: k })}
              >
                {k} {value.unit === 1000 ? "KB" : "KiB"}
              </button>
            ))}
          </div>
          <p>
            {value.mode === "exact" ? "Exact" : "Up to"} · {describe(bytes)}.{" "}
            {value.mode === "exact"
              ? "Padding fills any gap after compression."
              : "Smaller files stay below the limit."}
          </p>
        </>
      )}
    </div>
  );
}
