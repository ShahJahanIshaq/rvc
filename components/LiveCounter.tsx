"use client";

import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  Heart,
  MessageCircle,
  RefreshCw,
  Target,
  Volume2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import { PageTransition } from "@/components/PageTransition";
import { compactNumber, timeAgo, wholeNumber } from "@/lib/format";
import type { ReelStatsResponse } from "@/lib/types";

type LiveCounterProps = {
  username: string;
  shortcode: string;
};

type ApiError = {
  error: string;
};

const DEFAULT_TARGET = 10_000;
let sharedAudioContext: AudioContext | null = null;

async function getReelStats(username: string, shortcode: string): Promise<ReelStatsResponse> {
  const response = await fetch(
    `/api/reel?username=${encodeURIComponent(username)}&shortcode=${encodeURIComponent(shortcode)}`,
  );
  const body = await response.json();

  if (!response.ok) {
    throw new Error((body as ApiError).error ?? "Unable to load reel stats.");
  }

  return body as ReelStatsResponse;
}

function targetStorageKey(username: string, shortcode: string) {
  return `reel-target:${username}:${shortcode}`;
}

async function getAudioContext() {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  sharedAudioContext ??= new AudioContext();

  if (sharedAudioContext.state === "suspended") {
    await sharedAudioContext.resume();
  }

  return sharedAudioContext;
}

async function playCelebrationSound() {
  const audio = await getAudioContext();
  const master = audio.createGain();
  const compressor = audio.createDynamicsCompressor();

  master.gain.setValueAtTime(0.0001, audio.currentTime);
  master.gain.exponentialRampToValueAtTime(0.55, audio.currentTime + 0.03);
  master.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 1.7);
  master.connect(compressor);
  compressor.connect(audio.destination);

  [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((frequency, index) => {
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    const start = audio.currentTime + index * 0.1;

    oscillator.type = "square";
    oscillator.frequency.setValueAtTime(frequency, start);
    oscillator.frequency.exponentialRampToValueAtTime(frequency * 1.12, start + 0.18);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.42, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.42);
    oscillator.connect(gain);
    gain.connect(master);
    oscillator.start(start);
    oscillator.stop(start + 0.45);
  });

  const bufferSize = audio.sampleRate * 0.28;
  const noiseBuffer = audio.createBuffer(1, bufferSize, audio.sampleRate);
  const noiseData = noiseBuffer.getChannelData(0);

  for (let index = 0; index < bufferSize; index += 1) {
    noiseData[index] = (Math.random() * 2 - 1) * (1 - index / bufferSize);
  }

  const noise = audio.createBufferSource();
  const noiseGain = audio.createGain();

  noise.buffer = noiseBuffer;
  noiseGain.gain.setValueAtTime(0.18, audio.currentTime + 0.05);
  noiseGain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.35);
  noise.connect(noiseGain);
  noiseGain.connect(master);
  noise.start(audio.currentTime + 0.05);
}

function CelebrationOverlay({
  target,
  onDismiss,
}: {
  target: number;
  onDismiss: () => void;
}) {
  const confetti = useMemo(
    () =>
      Array.from({ length: 30 }, (_, index) => ({
        id: index,
        left: `${8 + ((index * 29) % 84)}%`,
        delay: (index % 10) * 0.04,
        rotation: (index * 47) % 180,
      })),
    [],
  );

  return (
    <motion.div
      className="fixed inset-0 z-50 grid place-items-center overflow-hidden bg-black/35 backdrop-blur-[2px]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      {confetti.map((piece) => (
        <motion.span
          key={piece.id}
          className="absolute top-[-10%] h-3 w-8 rounded-full bg-pink-300 shadow-lg shadow-pink-500/30"
          style={{ left: piece.left, rotate: piece.rotation }}
          initial={{ y: "-10vh", opacity: 0 }}
          animate={{ y: "115vh", opacity: [0, 1, 1, 0] }}
          transition={{ duration: 1.8, delay: piece.delay, ease: "easeOut" }}
        />
      ))}

      <motion.div
        className="relative mx-6 rounded-[2rem] border border-white/15 bg-neutral-950/85 px-8 py-10 text-center shadow-2xl shadow-pink-500/30"
        initial={{ scale: 0.78, rotate: -4 }}
        animate={{ scale: 1, rotate: 0 }}
        exit={{ scale: 0.92, opacity: 0 }}
        transition={{ type: "spring", stiffness: 220, damping: 16 }}
      >
        <button
          type="button"
          onClick={onDismiss}
          className="absolute right-4 top-4 rounded-full border border-white/10 bg-white/10 p-2 text-white transition hover:bg-white/20"
          aria-label="Dismiss celebration"
        >
          <X className="h-4 w-4" />
        </button>
        <p className="text-sm font-semibold uppercase tracking-[0.45em] text-pink-200">
          Target hit
        </p>
        <h2
          className="mt-4 text-6xl font-black uppercase tracking-tight text-white sm:text-8xl"
          style={{
            textShadow:
              "4px 4px 0 #ff3a8c, -4px -3px 0 #8b5cf6, 0 0 34px rgba(255,58,140,0.55)",
          }}
        >
          Goal Reached
        </h2>
        <p className="mt-5 text-lg text-neutral-300">
          You crossed {wholeNumber.format(target)} views.
        </p>
        <p className="mt-3 text-xs text-neutral-500">This will close automatically.</p>
      </motion.div>
    </motion.div>
  );
}

declare global {
  interface Window {
    webkitAudioContext?: typeof AudioContext;
  }
}

function ViewsChart({ values }: { values: number[] }) {
  const chart = useMemo(() => {
    const width = 760;
    const height = 320;
    const padding = { top: 24, right: 28, bottom: 54, left: 86 };

    if (values.length < 2) {
      return { width, height, padding, points: "", yTicks: [] as number[] };
    }

    const min = Math.min(...values);
    const max = Math.max(...values);
    const range = Math.max(1, max - min);
    const plotWidth = width - padding.left - padding.right;
    const plotHeight = height - padding.top - padding.bottom;
    const yTicks = Array.from(new Set([max, Math.round(min + range / 2), min]));

    const points = values
      .map((value, index) => {
        const x = padding.left + (index / (values.length - 1)) * plotWidth;
        const y = padding.top + (1 - (value - min) / range) * plotHeight;
        return `${x},${y}`;
      })
      .join(" ");

    return { width, height, padding, points, yTicks };
  }, [values]);

  if (!chart.points) {
    return (
      <div className="grid h-80 place-items-center rounded-[2rem] border border-white/10 bg-black/20 text-sm text-neutral-500">
        Waiting for another poll to draw the chart.
      </div>
    );
  }

  return (
    <svg
      viewBox={`0 0 ${chart.width} ${chart.height}`}
      className="h-[22rem] w-full overflow-visible"
      role="img"
      aria-label="View count history chart"
    >
      <defs>
        <linearGradient id="viewsGradient" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0%" stopColor="#f472b6" />
          <stop offset="100%" stopColor="#c084fc" />
        </linearGradient>
      </defs>

      {chart.yTicks.map((tick, index) => {
        const y =
          chart.padding.top +
          (1 - (tick - Math.min(...values)) / Math.max(1, Math.max(...values) - Math.min(...values))) *
            (chart.height - chart.padding.top - chart.padding.bottom);

        return (
          <g key={`${tick}-${index}`}>
            <line
              x1={chart.padding.left}
              x2={chart.width - chart.padding.right}
              y1={y}
              y2={y}
              className="stroke-white/10"
            />
            <text x={chart.padding.left - 14} y={y + 4} textAnchor="end" className="fill-neutral-400 text-xs">
              {compactNumber.format(tick)}
            </text>
          </g>
        );
      })}

      <line
        x1={chart.padding.left}
        x2={chart.padding.left}
        y1={chart.padding.top}
        y2={chart.height - chart.padding.bottom}
        className="stroke-white/20"
      />
      <line
        x1={chart.padding.left}
        x2={chart.width - chart.padding.right}
        y1={chart.height - chart.padding.bottom}
        y2={chart.height - chart.padding.bottom}
        className="stroke-white/20"
      />

      <text
        x={26}
        y={chart.height / 2}
        textAnchor="middle"
        transform={`rotate(-90 26 ${chart.height / 2})`}
        className="fill-neutral-400 text-xs font-medium uppercase tracking-[0.2em]"
      >
        Views
      </text>
      <text
        x={chart.width / 2}
        y={chart.height - 10}
        textAnchor="middle"
        className="fill-neutral-400 text-xs font-medium uppercase tracking-[0.2em]"
      >
        Time
      </text>
      <text x={chart.padding.left} y={chart.height - 30} className="fill-neutral-500 text-xs">
        Older
      </text>
      <text
        x={chart.width - chart.padding.right}
        y={chart.height - 30}
        textAnchor="end"
        className="fill-neutral-500 text-xs"
      >
        Now
      </text>

      <polyline
        points={chart.points}
        fill="none"
        stroke="url(#viewsGradient)"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="5"
      />
      {chart.points.split(" ").map((point, index) => {
        const [x, y] = point.split(",");
        return <circle key={index} cx={x} cy={y} r="4" className="fill-pink-200" />;
      })}
    </svg>
  );
}

export function LiveCounter({ username, shortcode }: LiveCounterProps) {
  const [history, setHistory] = useState<number[]>([]);
  const [baseline, setBaseline] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [target, setTarget] = useState(DEFAULT_TARGET);
  const [targetDraft, setTargetDraft] = useState(String(DEFAULT_TARGET));
  const [hasCelebrated, setHasCelebrated] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);

  const query = useQuery({
    queryKey: ["reel", username, shortcode],
    queryFn: () => getReelStats(username, shortcode),
    refetchInterval: 10_000,
  });

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    const saved = window.localStorage.getItem(targetStorageKey(username, shortcode));
    const savedTarget = saved ? Number(saved) : DEFAULT_TARGET;

    const nextTarget = Number.isFinite(savedTarget) && savedTarget > 0 ? savedTarget : DEFAULT_TARGET;

    setTarget(nextTarget);
    setTargetDraft(String(nextTarget));
  }, [shortcode, username]);

  useEffect(() => {
    if (!query.data) {
      return;
    }

    setBaseline((current) => current ?? query.data.playCount);
    setHistory((current) => [...current, query.data.playCount].slice(-30));
  }, [query.data?.fetchedAt, query.data]);

  useEffect(() => {
    if (!query.data || hasCelebrated || query.data.playCount < target) {
      return;
    }

    setHasCelebrated(true);
    setShowCelebration(true);

    if (soundEnabled) {
      void playCelebrationSound().catch(() => setSoundEnabled(false));
    }
  }, [hasCelebrated, query.data, soundEnabled, target]);

  useEffect(() => {
    if (!showCelebration) {
      return;
    }

    const timeout = window.setTimeout(() => setShowCelebration(false), 2_500);
    return () => window.clearTimeout(timeout);
  }, [showCelebration]);

  function commitTarget() {
    const parsed = Number(targetDraft);
    const normalized = Math.max(1, Math.round(parsed || DEFAULT_TARGET));

    setTarget(normalized);
    setTargetDraft(String(normalized));
    setHasCelebrated(false);
    window.localStorage.setItem(targetStorageKey(username, shortcode), String(normalized));
  }

  function enableSound() {
    void playCelebrationSound()
      .then(() => {
      setSoundEnabled(true);
      })
      .catch(() => setSoundEnabled(false));
  }

  if (query.isLoading) {
    return (
      <div className="mx-auto grid min-h-screen max-w-7xl place-items-center px-6">
        <div className="w-full max-w-3xl animate-pulse rounded-[2rem] border border-white/10 bg-white/[0.05] p-10">
          <div className="h-6 w-32 rounded-full bg-white/10" />
          <div className="mt-8 h-24 w-full rounded-3xl bg-white/10" />
          <div className="mt-8 h-64 rounded-3xl bg-white/10" />
        </div>
      </div>
    );
  }

  if (query.isError) {
    return (
      <main className="grid min-h-screen place-items-center px-6">
        <div className="max-w-xl rounded-[2rem] border border-red-400/20 bg-red-500/10 p-8 text-center">
          <AlertCircle className="mx-auto h-10 w-10 text-red-300" />
          <h1 className="mt-4 text-2xl font-semibold text-white">Counter unavailable</h1>
          <p className="mt-3 text-sm leading-6 text-red-100/80">{query.error.message}</p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              href={`/${encodeURIComponent(username)}`}
              className="inline-flex items-center justify-center gap-2 rounded-full border border-white/10 px-5 py-2.5 text-sm font-semibold text-white"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to grid
            </Link>
            <button
              type="button"
              onClick={() => query.refetch()}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-neutral-950"
            >
              <RefreshCw className="h-4 w-4" />
              Try again
            </button>
          </div>
        </div>
      </main>
    );
  }

  if (!query.data) {
    return null;
  }

  const data = query.data;
  const delta = baseline === null ? 0 : Math.max(0, data.playCount - baseline);

  return (
    <main className="relative min-h-screen overflow-hidden px-5 py-8 sm:px-8 lg:px-12">
      <AnimatePresence>
        {showCelebration ? (
          <CelebrationOverlay target={target} onDismiss={() => setShowCelebration(false)} />
        ) : null}
      </AnimatePresence>

      <div className="absolute left-1/2 top-1/4 h-96 w-96 -translate-x-1/2 rounded-full bg-pink-500/20 blur-3xl" />
      <div className="absolute bottom-0 right-0 h-96 w-96 rounded-full bg-purple-500/10 blur-3xl" />

      <div className="relative z-10 mx-auto max-w-7xl">
        <PageTransition>
          <Link
            href={`/${encodeURIComponent(username)}`}
            className="inline-flex items-center gap-2 rounded-full border border-white/10 px-4 py-2 text-sm text-neutral-300 transition hover:border-pink-300/60 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to @{username}
          </Link>

          <section className="mt-8">
            <div className="rounded-[2.5rem] border border-white/10 bg-white/[0.055] p-6 shadow-2xl shadow-pink-500/10 backdrop-blur sm:p-10">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="inline-flex items-center gap-2 rounded-full bg-emerald-400/10 px-3 py-1.5 text-sm font-medium text-emerald-200">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-300" />
                  Live polling every 10s
                </div>
                <p className="text-sm text-neutral-500" suppressHydrationWarning>
                  Updated {timeAgo(data.fetchedAt, now)}
                </p>
              </div>

              <div className="mt-10 text-center">
                <p className="text-sm uppercase tracking-[0.35em] text-pink-300">Views</p>
                <h1 className="mt-4 text-7xl font-semibold leading-none sm:text-8xl lg:text-[11rem]">
                  <AnimatedNumber value={data.playCount} />
                </h1>
              </div>

              <div className="mx-auto mt-8 flex max-w-2xl flex-col gap-3 rounded-[2rem] border border-pink-300/20 bg-pink-500/10 p-4 lg:flex-row lg:items-center lg:justify-between">
                <label className="flex items-center gap-3 text-sm font-medium text-pink-100">
                  <span className="grid h-10 w-10 place-items-center rounded-full bg-pink-400/15 text-pink-200">
                    <Target className="h-5 w-5" />
                  </span>
                  Celebration target
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    step={100}
                    value={targetDraft}
                    onBlur={commitTarget}
                    onChange={(event) => setTargetDraft(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.currentTarget.blur();
                      }
                    }}
                    disabled={showCelebration}
                    className="h-11 w-36 rounded-full border border-white/10 bg-black/30 px-4 text-right text-sm font-semibold text-white outline-none transition focus:border-pink-300"
                    aria-label="Celebration target view count"
                  />
                  <span className="text-sm text-neutral-400">views</span>
                  <button
                    type="button"
                    onClick={enableSound}
                    disabled={showCelebration}
                    className="ml-2 inline-flex h-11 items-center gap-2 rounded-full border border-white/10 bg-black/30 px-4 text-sm font-semibold text-white transition hover:border-pink-300/60 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Volume2 className="h-4 w-4" />
                    {soundEnabled ? "Sound on" : "Enable sound"}
                  </button>
                </div>
              </div>

              <div className="mt-10 grid gap-4 md:grid-cols-3">
                <div className="rounded-3xl border border-white/10 bg-black/20 p-5">
                  <p className="flex items-center gap-2 text-sm text-neutral-400">
                    <Eye className="h-4 w-4 text-pink-300" />
                    Since opened
                  </p>
                  <p className="mt-2 text-2xl font-semibold text-white">
                    +{wholeNumber.format(delta)}
                  </p>
                </div>
                <div className="rounded-3xl border border-white/10 bg-black/20 p-5">
                  <p className="flex items-center gap-2 text-sm text-neutral-400">
                    <Heart className="h-4 w-4 text-pink-300" />
                    Likes
                  </p>
                  <p className="mt-2 text-2xl font-semibold text-white">
                    {data.likeCount === null ? "Unavailable" : compactNumber.format(data.likeCount)}
                  </p>
                </div>
                <div className="rounded-3xl border border-white/10 bg-black/20 p-5">
                  <p className="flex items-center gap-2 text-sm text-neutral-400">
                    <MessageCircle className="h-4 w-4 text-purple-300" />
                    Comments
                  </p>
                  <p className="mt-2 text-2xl font-semibold text-white">
                    {compactNumber.format(data.commentCount)}
                  </p>
                </div>
              </div>

              <div className="mt-10 rounded-[2rem] border border-white/10 bg-black/20 p-5 sm:p-7">
                <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className="text-sm uppercase tracking-[0.25em] text-pink-300">
                      View count history
                    </p>
                    <h2 className="mt-2 text-2xl font-semibold text-white">Live trend</h2>
                  </div>
                  <div className="text-sm text-neutral-400">
                    <span>Last {history.length || 1} polls</span>
                    <span className="mx-2 text-neutral-600">/</span>
                  {query.isFetching ? <span>Refreshing...</span> : <span>Stable</span>}
                  </div>
                </div>
                <ViewsChart values={history} />
              </div>
            </div>
          </section>
        </PageTransition>
      </div>
    </main>
  );
}
