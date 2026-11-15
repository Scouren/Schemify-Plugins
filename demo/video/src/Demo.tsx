import React from "react";
import { AbsoluteFill, Audio, interpolate, Sequence, staticFile, useCurrentFrame } from "remotion";
import { EndCard, TitleCard } from "./cards";
import clicks from "./clicks.json";
import lines from "./lines.json";
import { Callout, Caption, Cam, Chapter, Fade, Footage, Fonts, Speed } from "./parts";
import { C, FPS, MONO } from "./theme";

// ---- The edit, as data. Every time is in seconds; footage coordinates are recording pixels
// (2880x1620 content; logical UI coordinates x2). Recordings live in public/rec/ (git-ignored;
// demo/capture/README.md says how they were made).

type Seg = { src: string; from: number; to: number; dur: number; cams?: Cam[] };
type Vo = { id: string; at: number };
type Note = { at: number; dur: number; x: number; y: number; text: string; w?: number; tone?: "accent" | "green" };
type Shot = {
  captionTop?: boolean; // the footage's bottom lines matter (the deck's last line)
  chapter?: [string, string];
  card?: "title" | "end";
  dur?: number; // cards only
  segs?: Seg[];
  vo?: Vo[];
  notes?: Note[];
  overlay?: (t: number) => React.ReactNode;
};

const full: Cam = { t: 0, x: 1440, y: 810, z: 1 };
const at = (t: number, x: number, y: number, z: number): Cam => ({ t, x, y, z });

const SHOTS: Shot[] = [
  { card: "title", dur: 3.6 },
  {
    chapter: ["01", "A new op-amp project"],
    segs: [{ src: "t1", from: 0.5, to: 4.5, dur: 3.2, cams: [full, at(3.2, 1300, 700, 1.1)] }],
    vo: [{ id: "open", at: 0.3 }],
  },
  {
    chapter: ["02", "PDK: an open 45 nm kit"],
    segs: [
      { src: "t1", from: 5.0, to: 12.0, dur: 5.4, cams: [full, at(2.4, 1440, 810, 1), at(4.4, 900, 700, 1.45), at(5.4, 960, 720, 1.5)] },
      { src: "t1", from: 12.0, to: 46.8, dur: 6.4, cams: [at(0, 960, 720, 1.5), at(6.4, 1200, 640, 1.35)] },
      { src: "t1", from: 46.8, to: 51.9, dur: 4.4, cams: [at(0, 1200, 640, 1.35), at(1.0, 1100, 380, 1.7), at(4.4, 1100, 380, 1.7)] },
    ],
    vo: [
      { id: "pdk1", at: 0.3 },
      { id: "pdk2", at: 5.3 },
      { id: "pdk3", at: 12.3 },
    ],
    notes: [{ at: 6.0, dur: 5.6, x: 1260, y: 760, text: "download · sha256 · generated cells", w: 560 }],
  },
  {
    chapter: ["03", "Simulators: Spectre and HSPICE over SSH"],
    segs: [
      { src: "t2", from: 1.5, to: 23.9, dur: 15.5, cams: [full, at(1.6, 1000, 600, 1.3), at(3.6, 1500, 860, 1.75), at(9.0, 1500, 860, 1.75), at(10.5, 1640, 720, 1.6), at(15.5, 1500, 760, 1.35)] },
      { src: "t2b", from: 0.0, to: 8.1, dur: 6.0, cams: [at(0, 1500, 760, 1.35), at(2.0, 1640, 760, 1.6), at(6.0, 1640, 760, 1.6)] },
      // OpenVAF: framed on the page only (the list beside it is never in frame)
      { src: "t3c", from: 0.8, to: 9.5, dur: 7.8, cams: [at(0, 1830, 700, 1.45), at(7.8, 1830, 700, 1.45)] },
    ],
    vo: [
      { id: "sim1", at: 0.3 },
      { id: "sim2", at: 6.6 },
      { id: "sim3", at: 14.2 },
      { id: "vaf", at: 21.4 },
    ],
  },
  {
    chapter: ["04", "Layout: Magic and netgen"],
    segs: [
      { src: "t3", from: 2.5, to: 14.0, dur: 6.0, cams: [full, at(6.0, 1300, 700, 1.25)] },
      { src: "t3", from: 22.8, to: 27.9, dur: 4.4, cams: [full, at(1.6, 1440, 810, 1), at(3.2, 800, 1180, 1.6), at(4.4, 800, 1180, 1.6)] },
      { src: "t3b", from: 2.5, to: 7.2, dur: 4.0, cams: [at(0, 700, 1200, 1.9), at(4.0, 700, 1200, 1.9)] },
    ],
    vo: [
      { id: "lay1", at: 0.3 },
      { id: "lay2", at: 10.6 },
    ],
  },
  {
    chapter: ["05", "Specifications in, topology out"],
    segs: [
      // the prompt typed (the input box only: the dev route's usage note sits at the chat top until 256 s)
      { src: "bt5", from: 3.0, to: 14.5, dur: 5.5, cams: [at(0, 2440, 1420, 1.9), at(5.5, 2440, 1420, 1.9)] },
      // the lookups, sped up, framed on the lower chat
      { src: "bt5", from: 60.0, to: 250.0, dur: 4.5, cams: [at(0, 2440, 1150, 1.6), at(4.5, 2440, 1150, 1.6)] },
      // the recommendation and its reasons, as written
      { src: "bt5", from: 261.0, to: 269.0, dur: 9.0, cams: [at(0, 2440, 700, 1.75), at(9.0, 2440, 900, 1.75)] },
      // our approval, typed
      { src: "bt5", from: 270.0, to: 278.0, dur: 3.5, cams: [at(0, 2440, 1420, 1.9), at(3.5, 2440, 1420, 1.9)] },
    ],
    vo: [
      { id: "ag1", at: 0.3 },
      { id: "ag2", at: 10.4 },
    ],
  },
  {
    chapter: ["06", "Top-down: models first, then transistors"],
    segs: [
      // the block diagram: three Verilog-A blocks wired in the top cell
      { src: "bt5", from: 770.0, to: 790.0, dur: 8.0, cams: [at(0, 1000, 800, 1.3), at(8.0, 1000, 800, 1.5)] },
      // OpenVAF would not start; the agent will not fake the models
      { src: "bt5", from: 1744.0, to: 1760.0, dur: 8.0, cams: [at(0, 2440, 600, 1.7), at(8.0, 2440, 700, 1.7)] },
      // golden model: AC bench passes, then the power bench
      { src: "bt5", from: 2456.0, to: 2464.0, dur: 5.5, cams: [at(0, 1000, 1250, 1.6), at(5.5, 1000, 1250, 1.6)] },
      { src: "bt5", from: 2466.0, to: 2474.0, dur: 5.5, cams: [at(0, 1000, 1250, 1.6), at(5.5, 1000, 1250, 1.6)] },
      // tail burned down: same bench, still passing
      { src: "bt5", from: 4238.0, to: 4250.0, dur: 4.0, cams: [at(0, 1000, 1250, 1.6), at(4.0, 1000, 1250, 1.6)] },
      // the tail's own bench fails; the agent's diagnosis
      { src: "bt5", from: 4760.0, to: 4772.0, dur: 8.0, cams: [at(0, 2440, 620, 1.75), at(8.0, 2440, 760, 1.75)] },
      { src: "bt5", from: 5140.0, to: 5156.0, dur: 4.0, cams: [at(0, 1000, 1250, 1.6), at(4.0, 1000, 1250, 1.6)] },
      // pair, then load, burned down
      { src: "bt5", from: 5270.0, to: 5300.0, dur: 3.5, cams: [at(0, 1000, 1250, 1.6), at(3.5, 1000, 1250, 1.6)] },
      { src: "bt5", from: 5650.0, to: 5700.0, dur: 4.0, cams: [at(0, 1000, 1250, 1.6), at(4.0, 1000, 1250, 1.6)] },
      // all transistors: the Bode plot
      { src: "bt6", from: 13.0, to: 18.5, dur: 7.0, cams: [at(0, 1400, 1300, 1.3), at(7.0, 1400, 1300, 1.45)] },
    ],
    vo: [
      { id: "bd1", at: 0.3 },
      { id: "bd2", at: 8.2 },
      { id: "bd3", at: 16.2 },
      { id: "bd4", at: 27.1 },
      { id: "bd5", at: 35.2 },
      { id: "bd6", at: 43.8 },
    ],
    notes: [
      { at: 31.0, dur: 8.0, x: 60, y: 140, text: "our replies and nudges are typed in the chat, on camera", w: 520 },
      { at: 47.0, dur: 7.0, x: 1180, y: 140, text: "no Verilog-A left: count_va = 0 (schemify tree, run after the take)", w: 600, tone: "green" },
    ],
  },
  {
    chapter: ["07", "Any simulator, from Simulate"],
    captionTop: true,
    segs: [
      // Xyce: the store page only (the list beside it is never in frame), Simulate, deck's last line
      { src: "bt9", from: 6.8, to: 10.5, dur: 3.4, cams: [at(0, 1830, 700, 1.45), at(3.4, 1830, 700, 1.45)] },
      { src: "bt9", from: 11.0, to: 21.0, dur: 3.6, cams: [at(0, 960, 1250, 1.5), at(3.6, 960, 1250, 1.5)] },
      { src: "bt9", from: 54.0, to: 57.5, dur: 4.4, cams: [at(0, 1000, 650, 1.7), at(4.4, 1000, 650, 1.7)] },
      // Spectre on the lab server
      { src: "bt9", from: 60.5, to: 63.5, dur: 2.6, cams: [at(0, 1830, 700, 1.45), at(2.6, 1830, 700, 1.45)] },
      { src: "bt9", from: 64.0, to: 92.0, dur: 5.6, cams: [at(0, 1000, 650, 1.7), at(5.6, 1000, 650, 1.7)] },
      // HSPICE on the lab server
      { src: "bt9", from: 101.0, to: 126.7, dur: 11.0, cams: [at(0, 1000, 650, 1.7), at(11.0, 1000, 650, 1.7)] },
    ],
    vo: [
      { id: "py1", at: 0.3 },
      { id: "py2", at: 7.2 },
      { id: "py3", at: 13.5 },
      { id: "res", at: 22.0 },
    ],
    overlay: (t) => <RunTable t={t - 22.4} />,
  },
  { card: "end", dur: 6.8, vo: [{ id: "end", at: 0.3 }] },
];

// ---- Timeline arithmetic.

const DUR: Record<string, number> = Object.fromEntries(lines.map((l) => [l.id, l.dur]));
const TEXT: Record<string, string> = Object.fromEntries(lines.map((l) => [l.id, l.text]));
const shotDur = (s: Shot) => s.dur ?? (s.segs ?? []).reduce((a, g) => a + g.dur, 0);
const STARTS = SHOTS.reduce<number[]>((a, s, k) => [...a, k === 0 ? 0 : a[k - 1] + shotDur(SHOTS[k - 1])], []);
const f = (s: number) => Math.round(s * FPS);
export const TOTAL = f(STARTS[STARTS.length - 1] + shotDur(SHOTS[SHOTS.length - 1]));

/** Every narration cue on the absolute timeline (also written to the .srt by tools/srt.mjs). */
export const CUES = SHOTS.flatMap((s, k) =>
  (s.vo ?? []).map((v) => ({
    id: v.id,
    start: STARTS[k] + v.at,
    end: STARTS[k] + v.at + DUR[v.id],
    text: TEXT[v.id],
    top: !!s.captionTop,
  })),
);

// ---- The deck scene's overlay: the last line's simulator word, cycling.

const DeckSwap: React.FC<{ t: number }> = ({ t }) => {
  // shown while the deck is on screen, from the highlight of line 26 to the clear
  if (t < 7.2 || t > 11.3) return null;
  const words = ["ngspice", "xyce", "hspice", "spectre"];
  const k = Math.min(3, Math.floor((t - 7.6) / 0.9) + 1);
  const w = t < 7.6 ? "ngspice" : words[k];
  const o = interpolate(t, [7.2, 7.5, 11.0, 11.3], [0, 1, 1, 0]);
  return (
    <div
      style={{
        position: "absolute",
        left: 1010,
        top: 610,
        opacity: o,
        padding: "18px 28px",
        borderRadius: 14,
        background: "rgba(15,17,21,0.94)",
        border: `2px solid ${C.accent2}`,
        fontFamily: MONO,
        fontSize: 44,
        color: C.text,
        boxShadow: "0 10px 40px rgba(0,0,0,.5)",
      }}
    >
      c.write(&quot;netlist.cir&quot;, &quot;<span style={{ color: C.amber }}>{w}</span>&quot;)
    </div>
  );
};


// ---- The four runs side by side (numbers from the anysim runs recorded in this scene; the
// ngspice row's output printed after the recorder's last frame, so the table carries it).

// Each row is a Simulate run of the same bench, as recorded in this chapter's takes.
// Each row is a Simulate run of the same all-transistor bench (results files of this take).
const RUNS: [string, string, string, string, string][] = [
  ["ngspice", "here", "36.30 dB", "152.2 MHz", "89.34°"],
  ["Xyce", "here", "36.30 dB", "152.2 MHz", "89.34°"],
  ["Spectre", "lab-server", "36.30 dB", "152.3 MHz", "89.34°"],
  ["HSPICE", "lab-server", "36.30 dB", "152.2 MHz", "89.34°"],
];

const RunTable: React.FC<{ t: number }> = ({ t }) => {
  if (t < 0) return null;
  const o = interpolate(t, [0, 0.4], [0, 1], { extrapolateRight: "clamp" });
  const cell: React.CSSProperties = { padding: "14px 34px", borderBottom: `1px solid ${C.line}` };
  return (
    <AbsoluteFill style={{ background: `rgba(15,17,21,${0.92 * o})`, alignItems: "center", justifyContent: "center" }}>
      <div style={{ opacity: o, transform: `translateY(${(1 - o) * 14}px)`, fontFamily: MONO, color: C.text }}>
        <div style={{ fontSize: 30, color: C.dim, marginBottom: 18, textAlign: "center" }}>
          one bench, Simulate on each · power 78 µW (ngspice) · every spec passes
        </div>
        <table style={{ borderCollapse: "collapse", fontSize: 40, background: C.panel, borderRadius: 16 }}>
          <thead>
            <tr style={{ color: C.dim, fontSize: 28 }}>
              {["simulator", "runs", "DC gain", "GBW", "phase margin"].map((h) => (
                <th key={h} style={{ ...cell, textAlign: "left", fontWeight: 400 }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {RUNS.map((r, k) => (
              <tr key={r[0]} style={{ opacity: interpolate(t, [0.2 + k * 0.25, 0.5 + k * 0.25], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) }}>
                <td style={{ ...cell, color: C.amber }}>{r[0]}</td>
                <td style={{ ...cell, color: C.dim }}>{r[1]}</td>
                <td style={{ ...cell, color: C.green }}>{r[2]}</td>
                <td style={{ ...cell, color: C.green }}>{r[3]}</td>
                <td style={{ ...cell, color: C.green }}>{r[4]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AbsoluteFill>
  );
};

// ---- Rendering.

const Segments: React.FC<{ segs: Seg[] }> = ({ segs }) => {
  let t0 = 0;
  return (
    <>
      {segs.map((g, k) => {
        const from = f(t0);
        t0 += g.dur;
        const rate = (g.to - g.from) / g.dur;
        const cl = (clicks as Record<string, { t: number; x: number; y: number }[]>)[g.src] ?? [];
        return (
          <Sequence key={k} from={from} durationInFrames={f(g.dur)} layout="none">
            <Footage
              src={`rec/${g.src}.mp4`}
              start={g.from}
              rate={rate}
              cams={g.cams}
              path={cl.map((c) => ({ ...c, click: true }))}
            />
            {rate >= 2.5 && <Speed rate={Math.round(rate)} />}
          </Sequence>
        );
      })}
    </>
  );
};

const Overlay: React.FC<{ fn: (t: number) => React.ReactNode }> = ({ fn }) => {
  const frame = useCurrentFrame();
  return <>{fn(frame / FPS)}</>;
};

export const Demo: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: C.bg }}>
    <Fonts />
    {SHOTS.map((s, k) => {
      const d = shotDur(s);
      return (
        <Sequence key={k} from={f(STARTS[k])} durationInFrames={f(d)}>
          <Fade dur={f(d)} fade={k === 0 ? 1 : 8}>
            {s.card === "title" && <TitleCard dur={f(d)} />}
            {s.card === "end" && (
              <EndCard
                dur={f(d)}
                lines={[
                  "PDKs, simulators and layout tools in a click",
                  "An agent that sizes, stages and simulates",
                  "Netlists as Python, for any simulator",
                ]}
              />
            )}
            {s.segs && <Segments segs={s.segs} />}
            {s.overlay && <Overlay fn={s.overlay} />}
            {(s.notes ?? []).map((n, j) => (
              <Sequence key={j} from={f(n.at)} durationInFrames={f(n.dur)} layout="none">
                <Callout x={n.x} y={n.y} text={n.text} dur={f(n.dur)} w={n.w} tone={n.tone} />
              </Sequence>
            ))}
            {s.chapter && (
              <Sequence from={0} durationInFrames={f(Math.min(d, 4.5))} layout="none">
                <Chapter n={s.chapter[0]} text={s.chapter[1]} dur={f(Math.min(d, 4.5))} />
              </Sequence>
            )}
          </Fade>
        </Sequence>
      );
    })}
    {CUES.map((c) => (
      <Sequence key={c.id} from={f(c.start)} durationInFrames={f(c.end - c.start) + 4}>
        <Audio src={staticFile(`vo/${c.id}.wav`)} />
        <Caption text={c.text} top={c.top} />
      </Sequence>
    ))}
  </AbsoluteFill>
);
