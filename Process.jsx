import React from "react";
import { CircleCheck, LoaderCircle, TriangleAlert } from "lucide-react";

// Give the browser a chance to show feedback before synchronous canvas work.
export function paintStatus() {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, 100);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        clearTimeout(timer);
        resolve();
      }),
    );
  });
}
export function Process({ busy, done, label, detail }) {
  const Icon = busy ? LoaderCircle : done ? CircleCheck : TriangleAlert;
  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className={"process " + (busy ? "working" : done ? "ready" : "problem")}
    >
      {label && (
        <>
          <Icon aria-hidden="true" className={busy ? "spinJob" : ""} />
          <div>
            <strong>{label}</strong>
            {detail && <small>{detail}</small>}
          </div>
        </>
      )}
    </div>
  );
}
