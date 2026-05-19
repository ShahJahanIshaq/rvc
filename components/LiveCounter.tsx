"use client";

import { useQuery } from "@tanstack/react-query";
import { AlertCircle, ArrowLeft, Eye, Heart, MessageCircle, RefreshCw } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import { PageTransition } from "@/components/PageTransition";
import { compactNumber, proxiedImageUrl, timeAgo, wholeNumber } from "@/lib/format";
import type { ReelStatsResponse } from "@/lib/types";

type LiveCounterProps = {
  username: string;
  shortcode: string;
};

type ApiError = {
  error: string;
};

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

function Sparkline({ values }: { values: number[] }) {
  const points = useMemo(() => {
    if (values.length < 2) {
      return "";
    }

    const min = Math.min(...values);
    const max = Math.max(...values);
    const range = Math.max(1, max - min);

    return values
      .map((value, index) => {
        const x = (index / (values.length - 1)) * 100;
        const y = 36 - ((value - min) / range) * 32;
        return `${x},${y}`;
      })
      .join(" ");
  }, [values]);

  if (!points) {
    return <div className="h-12 rounded-2xl bg-white/[0.04]" />;
  }

  return (
    <svg viewBox="0 0 100 40" className="h-12 w-full overflow-visible">
      <polyline
        points={points}
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="3"
        className="text-pink-300"
      />
    </svg>
  );
}

export function LiveCounter({ username, shortcode }: LiveCounterProps) {
  const [history, setHistory] = useState<number[]>([]);
  const [baseline, setBaseline] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());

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
    if (!query.data) {
      return;
    }

    setBaseline((current) => current ?? query.data.playCount);
    setHistory((current) => [...current, query.data.playCount].slice(-30));
  }, [query.data?.fetchedAt, query.data]);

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
  const { reel } = data;
  const delta = baseline === null ? 0 : Math.max(0, data.playCount - baseline);

  return (
    <main className="relative min-h-screen overflow-hidden px-5 py-8 sm:px-8 lg:px-12">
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

          <section className="mt-8 grid gap-8 lg:grid-cols-[0.85fr_1.15fr] lg:items-center">
            <div className="overflow-hidden rounded-[2.5rem] border border-white/10 bg-white/[0.04] p-3 shadow-2xl shadow-black/30">
              <div className="relative aspect-[9/14] overflow-hidden rounded-[2rem] bg-neutral-900">
                <Image
                  src={proxiedImageUrl(reel.thumbnailUrl)}
                  alt={reel.caption || `Instagram reel ${reel.shortcode}`}
                  fill
                  sizes="(min-width: 1024px) 40vw, 100vw"
                  className="object-cover"
                  priority
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                <p className="absolute bottom-5 left-5 right-5 line-clamp-3 text-sm leading-6 text-white/85">
                  {reel.caption || "No caption available"}
                </p>
              </div>
            </div>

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

              <p className="mt-10 text-sm uppercase tracking-[0.35em] text-pink-300">Views</p>
              <h1 className="mt-4 text-6xl font-semibold leading-none sm:text-8xl lg:text-9xl">
                <AnimatedNumber value={data.playCount} />
              </h1>

              <div className="mt-8 grid gap-3 sm:grid-cols-3">
                <div className="rounded-3xl bg-black/20 p-4">
                  <p className="flex items-center gap-2 text-sm text-neutral-400">
                    <Eye className="h-4 w-4 text-pink-300" />
                    Since opened
                  </p>
                  <p className="mt-2 text-2xl font-semibold text-white">
                    +{wholeNumber.format(delta)}
                  </p>
                </div>
                <div className="rounded-3xl bg-black/20 p-4">
                  <p className="flex items-center gap-2 text-sm text-neutral-400">
                    <Heart className="h-4 w-4 text-pink-300" />
                    Likes
                  </p>
                  <p className="mt-2 text-2xl font-semibold text-white">
                    {compactNumber.format(data.likeCount)}
                  </p>
                </div>
                <div className="rounded-3xl bg-black/20 p-4">
                  <p className="flex items-center gap-2 text-sm text-neutral-400">
                    <MessageCircle className="h-4 w-4 text-purple-300" />
                    Comments
                  </p>
                  <p className="mt-2 text-2xl font-semibold text-white">
                    {compactNumber.format(data.commentCount)}
                  </p>
                </div>
              </div>

              <div className="mt-8 rounded-3xl border border-white/10 bg-black/20 p-5">
                <div className="mb-3 flex items-center justify-between text-sm text-neutral-400">
                  <span>Last {history.length || 1} polls</span>
                  {query.isFetching ? <span>Refreshing...</span> : <span>Stable</span>}
                </div>
                <Sparkline values={history} />
              </div>
            </div>
          </section>
        </PageTransition>
      </div>
    </main>
  );
}
