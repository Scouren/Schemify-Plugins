import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from "remotion";
import { C, FONT, MONO } from "./theme";

const ease = Easing.bezier(0.45, 0, 0.2, 1);

/** The schematic glyph used on the cards: an amplifier triangle. */
const Amp: React.FC<{ size: number; draw: number }> = ({ size, draw }) => (
  <svg width={size} height={size} viewBox="0 0 120 120">
    <path
      d="M30 18 L30 102 L102 60 Z M8 42 H30 M8 78 H30 M102 60 H118"
      fill="none"
      stroke={C.accent2}
      strokeWidth={5}
      strokeLinejoin="round"
      strokeLinecap="round"
      strokeDasharray={420}
      strokeDashoffset={420 * (1 - draw)}
    />
    <text x={38} y={49} fill={C.dim} fontSize={18} fontFamily={MONO} opacity={draw}>
      +
    </text>
    <text x={39} y={84} fill={C.dim} fontSize={18} fontFamily={MONO} opacity={draw}>
      −
    </text>
  </svg>
);

const Backdrop: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(1200px 700px at ${50 + Math.sin(f / 90) * 4}% 40%, #1a2333 0%, ${C.bg} 70%)`,
      }}
    >
      <svg width="100%" height="100%" style={{ position: "absolute", opacity: 0.18 }}>
        <defs>
          <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
            <circle cx="1" cy="1" r="1.4" fill={C.dim} />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#grid)" />
      </svg>
    </AbsoluteFill>
  );
};

export const TitleCard: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const draw = interpolate(f, [0, 30], [0, 1], { extrapolateRight: "clamp", easing: ease });
  const t1 = interpolate(f, [10, 30], [0, 1], { extrapolateRight: "clamp" });
  const t2 = interpolate(f, [24, 44], [0, 1], { extrapolateRight: "clamp" });
  const out = interpolate(f, [dur - 12, dur], [1, 0], { extrapolateLeft: "clamp" });
  return (
    <AbsoluteFill style={{ opacity: out }}>
      <Backdrop />
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 28 }}>
        <Amp size={170} draw={draw} />
        <div
          style={{
            fontFamily: FONT,
            fontSize: 112,
            fontWeight: 700,
            color: C.text,
            letterSpacing: -2,
            opacity: t1,
            transform: `translateY(${(1 - t1) * 16}px)`,
          }}
        >
          Schemify
        </div>
        <div
          style={{
            fontFamily: FONT,
            fontSize: 40,
            color: C.dim,
            opacity: t2,
            transform: `translateY(${(1 - t2) * 12}px)`,
          }}
        >
          Designing an op-amp with the agent harness
        </div>
        <div style={{ fontFamily: MONO, fontSize: 24, color: C.accent2, opacity: t2, marginTop: 10 }}>
          real app footage · real simulator runs
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export const EndCard: React.FC<{ dur: number; lines: string[] }> = ({ dur, lines }) => {
  const f = useCurrentFrame();
  const draw = interpolate(f, [0, 30], [0, 1], { extrapolateRight: "clamp", easing: ease });
  const t = interpolate(f, [8, 26], [0, 1], { extrapolateRight: "clamp" });
  const out = interpolate(f, [dur - 15, dur], [1, 0], { extrapolateLeft: "clamp" });
  return (
    <AbsoluteFill style={{ opacity: out }}>
      <Backdrop />
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 24 }}>
        <Amp size={130} draw={draw} />
        <div style={{ fontFamily: FONT, fontSize: 96, fontWeight: 700, color: C.text, letterSpacing: -2, opacity: t }}>
          Schemify
        </div>
        {lines.map((l, k) => (
          <div
            key={k}
            style={{
              fontFamily: k === lines.length - 1 ? MONO : FONT,
              fontSize: k === lines.length - 1 ? 30 : 36,
              color: k === lines.length - 1 ? C.accent2 : C.dim,
              opacity: interpolate(f, [16 + k * 8, 34 + k * 8], [0, 1], { extrapolateRight: "clamp" }),
            }}
          >
            {l}
          </div>
        ))}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
