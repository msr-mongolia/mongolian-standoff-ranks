import React, { useEffect, useState } from "react";
import {
  AbsoluteFill,
  Audio,
  Composition,
  Easing,
  Img,
  continueRender,
  delayRender,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

const FPS = 30;
const VIOLET = "#9b5cff";
const BEAT = 15; // 120 BPM at 30 fps
const TILE_HIT = 30; // tile lights on the beat at 1.0 s
const CARD_IN = 60; // 2 s
const CARD_SETTLED = 150; // 5 s
const TITLE_1 = 150; // STANDOFF 2
const TITLE_2 = 175; // SCL CHAMPIONSHIP
const OUTRO = 270; // 9 s
const OUTRO_2 = 290;

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

const useAnton = () => {
  const [handle] = useState(() => delayRender("Loading Anton"));
  useEffect(() => {
    const face = new FontFace("Anton", `url(${staticFile("Anton-Regular.ttf")})`);
    face
      .load()
      .then((f) => {
        document.fonts.add(f);
        continueRender(handle);
      })
      .catch(() => continueRender(handle));
  }, [handle]);
};

const Floor: React.FC = () => {
  const frame = useCurrentFrame();
  // camera tilts up: floor drops away and flattens out of view
  const tilt = interpolate(frame, [CARD_IN, CARD_SETTLED], [0, 1], {
    ...clamp,
    easing: Easing.inOut(Easing.cubic),
  });
  const rotX = interpolate(tilt, [0, 1], [62, 80]);
  const y = interpolate(tilt, [0, 1], [0, 620]);
  const opacity = interpolate(frame, [0, 12, 150, 200], [0, 1, 1, 0.35], clamp);
  const hit = interpolate(frame, [TILE_HIT - 1, TILE_HIT, TILE_HIT + 22], [0, 1, 0.55], clamp);
  const pulse = 1 - ((frame % BEAT) / BEAT) * 0.35;
  const cells = [];
  const N = 13;
  const S = 180;
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      const lit = r === 1 && c === 6;
      cells.push(
        <div
          key={`${r}-${c}`}
          style={{
            position: "absolute",
            left: c * S,
            top: r * S,
            width: S,
            height: S,
            border: "2px solid rgba(155,92,255,0.22)",
            boxSizing: "border-box",
            background: lit ? `rgba(155,92,255,${0.9 * hit * pulse})` : "transparent",
            boxShadow: lit ? `0 0 ${120 * hit}px ${40 * hit}px rgba(155,92,255,${0.6 * hit})` : "none",
          }}
        />,
      );
    }
  }
  return (
    <AbsoluteFill style={{ perspective: 1100, perspectiveOrigin: "50% 30%", opacity }}>
      <div
        style={{
          position: "absolute",
          left: 540 - (N * S) / 2,
          top: 980 + y,
          width: N * S,
          height: N * S,
          transformOrigin: "50% 0%",
          transform: `rotateX(${rotX}deg)`,
        }}
      >
        {cells}
      </div>
      <AbsoluteFill
        style={{
          background:
            "linear-gradient(180deg, #07050c 0%, rgba(7,5,12,0.92) 38%, rgba(7,5,12,0) 62%, rgba(7,5,12,0.6) 100%)",
        }}
      />
    </AbsoluteFill>
  );
};

const CARD_W = 860;
const CARD_H = Math.round((860 * 832) / 800);

const Card: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({ frame: frame - CARD_IN, fps, config: { damping: 18, stiffness: 60, mass: 1.1 }, durationInFrames: CARD_SETTLED - CARD_IN });
  const y = interpolate(p, [0, 1], [1500, 0]);
  const rotX = interpolate(p, [0, 1], [58, 0]);
  const rotY = interpolate(p, [0, 1], [-28, 0]);
  const rotZ = interpolate(p, [0, 1], [-6, 0]);
  const float = frame > CARD_SETTLED ? Math.sin((frame - CARD_SETTLED) / 22) * 8 : 0;
  const shine = interpolate(frame, [CARD_SETTLED - 10, CARD_SETTLED + 25], [-40, 140], clamp);
  if (frame < CARD_IN) return null;
  return (
    <AbsoluteFill style={{ perspective: 1600 }}>
      <div
        style={{
          position: "absolute",
          left: (1080 - CARD_W) / 2,
          top: 150,
          width: CARD_W,
          height: CARD_H,
          transform: `translateY(${y + float}px) rotateX(${rotX}deg) rotateY(${rotY}deg) rotateZ(${rotZ}deg)`,
          borderRadius: 36,
          overflow: "hidden",
          border: `3px solid rgba(190,150,255,0.85)`,
          boxShadow: `0 40px 120px rgba(0,0,0,0.7), 0 0 80px rgba(155,92,255,0.45)`,
        }}
      >
        <Img src={staticFile("scl-card.png")} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: `linear-gradient(115deg, transparent ${shine - 20}%, rgba(255,255,255,0.28) ${shine}%, transparent ${shine + 20}%)`,
          }}
        />
      </div>
    </AbsoluteFill>
  );
};

// Thin violet fog: sits above the card (in front of the characters) and below the type.
const Fog: React.FC = () => {
  const frame = useCurrentFrame();
  const show = interpolate(frame, [CARD_SETTLED - 5, CARD_SETTLED + 25], [0, 1], clamp);
  const bands = [
    { top: 700, h: 300, speed: 4.2, delay: 0, a: 0.55 },
    { top: 860, h: 240, speed: -3.4, delay: 60, a: 0.5 },
    { top: 470, h: 220, speed: 3.0, delay: 150, a: 0.38 },
  ];
  return (
    <AbsoluteFill style={{ opacity: show, pointerEvents: "none" }}>
      {bands.map((b, i) => {
        const x = ((frame - CARD_SETTLED + b.delay) * b.speed) % 1800;
        const left = b.speed > 0 ? -1300 + x : 1080 + x;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              top: b.top,
              left,
              width: 1500,
              height: b.h,
              borderRadius: "50%",
              background: `radial-gradient(ellipse at center, rgba(170,110,255,${b.a}) 0%, rgba(120,60,220,${b.a * 0.5}) 40%, rgba(80,30,160,0) 72%)`,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

const Word: React.FC<{ text: string; at: number; size: number; color?: string; top: number; spacing?: number }> = ({ text, at, size, color = "#ffffff", top, spacing = 2 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({ frame: frame - at, fps, config: { damping: 200 }, durationInFrames: 14 });
  if (frame < at) return null;
  return (
    <div
      style={{
        position: "absolute",
        top,
        width: "100%",
        textAlign: "center",
        fontFamily: "Anton, Impact, sans-serif",
        fontSize: size,
        lineHeight: 1,
        letterSpacing: spacing,
        color,
        opacity: p,
        transform: `translateY(${(1 - p) * 40}px)`,
        textShadow: "0 4px 24px rgba(0,0,0,0.75)",
      }}
    >
      {text}
    </div>
  );
};

const Type: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pill = spring({ frame: frame - OUTRO_2, fps, config: { damping: 14 }, durationInFrames: 18 });
  const scrim = interpolate(frame, [TITLE_1 - 5, TITLE_1 + 20], [0, 1], clamp);
  return (
    <AbsoluteFill>
      <AbsoluteFill
        style={{
          opacity: scrim,
          background: "linear-gradient(180deg, rgba(7,5,12,0) 52%, rgba(7,5,12,0.85) 66%, rgba(7,5,12,0.95) 100%)",
        }}
      />
      <Word text="STANDOFF 2" at={TITLE_1} size={96} top={1150} spacing={6} color="#d9c6ff" />
      <Word text="SCL CHAMPIONSHIP" at={TITLE_2} size={128} top={1265} spacing={1} />
      <Word text="COMING SOON" at={OUTRO} size={104} top={1470} spacing={4} />
      {frame >= OUTRO_2 ? (
        <div
          style={{
            position: "absolute",
            top: 1630,
            left: "50%",
            transform: `translateX(-50%) scale(${0.85 + pill * 0.15})`,
            opacity: pill,
            padding: "18px 44px",
            borderRadius: 14,
            background: "#f2b632",
            color: "#160d00",
            fontFamily: "Anton, Impact, sans-serif",
            fontSize: 58,
            letterSpacing: 3,
            whiteSpace: "nowrap",
            boxShadow: "0 10px 40px rgba(242,182,50,0.35)",
          }}
        >
          REGISTRATION OPEN
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

export const SclTeaser: React.FC = () => {
  useAnton();
  return (
    <AbsoluteFill style={{ backgroundColor: "#07050c" }}>
      <Floor />
      <Card />
      <Fog />
      <Type />
      <Audio src={staticFile("sfx.wav")} />
    </AbsoluteFill>
  );
};

export const MyComposition = () => {
  return (
    <Composition
      id="SclTeaser"
      component={SclTeaser}
      durationInFrames={12 * FPS}
      fps={FPS}
      width={1080}
      height={1920}
    />
  );
};

export const VIOLET_COLOR = VIOLET;
