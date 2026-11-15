import React from "react";
import {
  AbsoluteFill,
  Easing,
  interpolate,
  OffthreadVideo,
  Sequence,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { C, FONT, MONO } from "./theme";

export const Fonts: React.FC = () => (
  <style>{`
    @font-face { font-family: Inter; src: url(${staticFile("fonts/InterVariable.woff2")}) format("woff2"); font-weight: 100 900; }
    @font-face { font-family: 'JetBrains Mono'; src: url(${staticFile("fonts/JetBrainsMono-Regular.ttf")}); font-weight: 400; }
    @font-face { font-family: 'JetBrains Mono'; src: url(${staticFile("fonts/JetBrainsMono-Bold.ttf")}); font-weight: 700; }
  `}</style>
);

const ease = Easing.bezier(0.45, 0, 0.2, 1);

/** A camera keyframe in footage pixels (2880x1620): the view's centre and its zoom. */
export type Cam = { t: number; x: number; y: number; z: number };

/** Interpolates the camera at clip time `t` (seconds) between keyframes. */
export function camAt(cams: Cam[], t: number): Cam {
  if (cams.length === 0) return { t, x: 1440, y: 810, z: 1 };
  if (t <= cams[0].t) return cams[0];
  for (let k = 1; k < cams.length; k++) {
    const a = cams[k - 1];
    const b = cams[k];
    if (t <= b.t) {
      const u = ease((t - a.t) / Math.max(1e-6, b.t - a.t));
      return { t, x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, z: a.z + (b.z - a.z) * u };
    }
  }
  return cams[cams.length - 1];
}

/** Pointer path from the capture's event log, in footage pixels, at recording time `t` (s). */
export type Ptr = { t: number; x: number; y: number; click?: boolean };

export function ptrAt(path: Ptr[], t: number): { x: number; y: number } {
  if (path.length === 0) return { x: -100, y: -100 };
  if (t <= path[0].t) return path[0];
  for (let k = 1; k < path.length; k++) {
    if (t <= path[k].t) {
      const a = path[k - 1];
      const b = path[k];
      const u = (t - a.t) / Math.max(1e-6, b.t - a.t);
      return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u };
    }
  }
  return path[path.length - 1];
}

/**
 * One recording: plays footage from `start` (seconds into the file) at `rate`, framed by a
 * moving camera, with the pointer and click ripples drawn from the capture's event log.
 */
export const Footage: React.FC<{
  src: string;
  start: number;
  rate?: number;
  cams?: Cam[];
  path?: Ptr[];
  crop?: { w: number; h: number };
}> = ({ src, start, rate = 1, cams = [], path = [], crop = { w: 2880, h: 1620 } }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = start + (frame / fps) * rate; // seconds into the recording
  const cam = { ...camAt(cams, frame / fps) }; // keyframes are in output seconds
  // never show past the footage's edge: clamp the centre so the view stays inside it
  const hw = crop.w / 2 / Math.max(1, cam.z);
  const hh = crop.h / 2 / Math.max(1, cam.z);
  cam.x = Math.min(Math.max(cam.x, hw), crop.w - hw);
  cam.y = Math.min(Math.max(cam.y, hh), crop.h - hh);
  const s = (width / crop.w) * cam.z; // footage px -> output px
  const tx = width / 2 - cam.x * s;
  const ty = height / 2 - cam.y * s;
  const p = ptrAt(path, t);
  const clicks = path.filter((q) => q.click && t >= q.t && t - q.t < 0.6);
  return (
    <AbsoluteFill style={{ backgroundColor: C.bg, overflow: "hidden" }}>
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: crop.w,
          height: crop.h,
          transformOrigin: "0 0",
          transform: `translate(${tx}px, ${ty}px) scale(${s})`,
          overflow: "hidden",
        }}
      >
        <OffthreadVideo
          src={staticFile(src)}
          startFrom={Math.round(start * fps)}
          playbackRate={rate}
          muted
          style={{ width: 2892, height: 1680, position: "absolute", left: 0, top: 0 }}
        />
        {clicks.map((q, k) => {
          const u = (t - q.t) / 0.6;
          return (
            <div
              key={k}
              style={{
                position: "absolute",
                left: q.x - 40 * (0.4 + u),
                top: q.y - 40 * (0.4 + u),
                width: 80 * (0.4 + u),
                height: 80 * (0.4 + u),
                borderRadius: "50%",
                border: `5px solid rgba(91,156,255,${1 - u})`,
                background: `rgba(91,156,255,${0.25 * (1 - u)})`,
              }}
            />
          );
        })}
        {/* the recordings carry the app's own pointer; this one is for footage without it */}
        {false && path.length > 0 && (
          <svg
            width={44}
            height={44}
            viewBox="0 0 24 24"
            style={{ position: "absolute", left: p.x - 6, top: p.y - 4, filter: "drop-shadow(0 2px 3px rgba(0,0,0,.5))" }}
          >
            <path d="M5 3l14 8-6 1.6L10 19z" fill="#fff" stroke="#111" strokeWidth={1.3} strokeLinejoin="round" />
          </svg>
        )}
      </div>
    </AbsoluteFill>
  );
};

/** Fades its children in and out over `fade` frames at both ends of its sequence. */
export const Fade: React.FC<{ dur: number; fade?: number; children: React.ReactNode }> = ({
  dur,
  fade = 8,
  children,
}) => {
  const f = useCurrentFrame();
  const o = Math.min(
    interpolate(f, [0, fade], [0, 1], { extrapolateRight: "clamp" }),
    interpolate(f, [dur - fade, dur], [1, 0], { extrapolateLeft: "clamp" }),
  );
  return <AbsoluteFill style={{ opacity: o }}>{children}</AbsoluteFill>;
};

/** A chapter label in the top-left corner. */
export const Chapter: React.FC<{ n: string; text: string; dur: number }> = ({ n, text, dur }) => {
  const f = useCurrentFrame();
  const x = interpolate(f, [0, 12], [-30, 0], { extrapolateRight: "clamp", easing: ease });
  const o = Math.min(
    interpolate(f, [0, 12], [0, 1], { extrapolateRight: "clamp" }),
    interpolate(f, [dur - 10, dur], [1, 0], { extrapolateLeft: "clamp" }),
  );
  return (
    <div
      style={{
        position: "absolute",
        left: 48 + x,
        top: 40,
        opacity: o,
        display: "flex",
        alignItems: "center",
        gap: 14,
        padding: "12px 22px",
        borderRadius: 14,
        background: "rgba(15,17,21,0.88)",
        border: `1px solid ${C.line}`,
        fontFamily: FONT,
        color: C.text,
        fontSize: 30,
        fontWeight: 600,
        boxShadow: "0 8px 30px rgba(0,0,0,.35)",
      }}
    >
      <span style={{ color: C.accent2, fontFamily: MONO, fontSize: 24 }}>{n}</span>
      {text}
    </div>
  );
};

/** A callout box with an optional pointer line to a spot on screen (output pixels). */
export const Callout: React.FC<{
  x: number;
  y: number;
  text: string;
  dur: number;
  w?: number;
  tone?: "accent" | "green";
}> = ({ x, y, text, dur, w = 520, tone = "accent" }) => {
  const f = useCurrentFrame();
  const o = Math.min(
    interpolate(f, [0, 10], [0, 1], { extrapolateRight: "clamp" }),
    interpolate(f, [dur - 10, dur], [1, 0], { extrapolateLeft: "clamp" }),
  );
  const s = interpolate(f, [0, 10], [0.94, 1], { extrapolateRight: "clamp", easing: ease });
  const col = tone === "green" ? C.green : C.accent2;
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: w,
        opacity: o,
        transform: `scale(${s})`,
        transformOrigin: "0 0",
        padding: "16px 22px",
        borderRadius: 14,
        background: "rgba(15,17,21,0.92)",
        borderLeft: `6px solid ${col}`,
        fontFamily: FONT,
        color: C.text,
        fontSize: 28,
        lineHeight: 1.35,
        boxShadow: "0 10px 40px rgba(0,0,0,.45)",
      }}
    >
      {text}
    </div>
  );
};

/** A small "×N" badge for sped-up footage. */
export const Speed: React.FC<{ rate: number }> = ({ rate }) => (
  <div
    style={{
      position: "absolute",
      right: 40,
      top: 40,
      padding: "8px 16px",
      borderRadius: 10,
      background: "rgba(15,17,21,0.88)",
      border: `1px solid ${C.line}`,
      color: C.amber,
      fontFamily: MONO,
      fontSize: 24,
    }}
  >
    {rate}× speed
  </div>
);

/** Burned-in caption at the bottom. */
export const Caption: React.FC<{ text: string; top?: boolean }> = ({ text, top }) => (
  <div
    style={{
      position: "absolute",
      left: 0,
      right: 0,
      ...(top ? { top: 112 } : { bottom: 46 }),
      display: "flex",
      justifyContent: "center",
    }}
  >
    <div
      style={{
        maxWidth: 1500,
        padding: "10px 22px",
        borderRadius: 10,
        background: "rgba(0,0,0,0.72)",
        color: "#fff",
        fontFamily: FONT,
        fontSize: 34,
        fontWeight: 500,
        lineHeight: 1.3,
        textAlign: "center",
      }}
    >
      {text}
    </div>
  </div>
);

export const Seq: React.FC<{ from: number; dur: number; children: React.ReactNode }> = ({
  from,
  dur,
  children,
}) => (
  <Sequence from={from} durationInFrames={dur} layout="none">
    {children}
  </Sequence>
);
