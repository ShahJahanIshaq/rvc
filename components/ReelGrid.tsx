"use client";

import { useQuery } from "@tanstack/react-query";
import { AlertCircle, RefreshCw } from "lucide-react";
import { ReelCard } from "@/components/ReelCard";
import type { ReelsResponse } from "@/lib/types";

type ReelGridProps = {
  username: string;
};

type ApiError = {
  error: string;
  code?: string;
};

async function getReels(username: string): Promise<ReelsResponse> {
  const response = await fetch(`/api/reels?username=${encodeURIComponent(username)}`);
  const body = await response.json();

  if (!response.ok) {
    throw new Error((body as ApiError).error ?? "Unable to load reels.");
  }

  return body as ReelsResponse;
}

function SkeletonGrid() {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: 8 }).map((_, index) => (
        <div
          key={index}
          className="aspect-[9/14] animate-pulse rounded-[2rem] border border-white/10 bg-white/[0.05]"
        />
      ))}
    </div>
  );
}

export function ReelGrid({ username }: ReelGridProps) {
  const query = useQuery({
    queryKey: ["reels", username],
    queryFn: () => getReels(username),
  });

  if (query.isLoading) {
    return <SkeletonGrid />;
  }

  if (query.isError) {
    return (
      <div className="rounded-[2rem] border border-red-400/20 bg-red-500/10 p-8 text-center">
        <AlertCircle className="mx-auto h-10 w-10 text-red-300" />
        <h2 className="mt-4 text-xl font-semibold text-white">Could not load reels</h2>
        <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-red-100/80">
          {query.error.message}
        </p>
        <button
          type="button"
          onClick={() => query.refetch()}
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-neutral-950 transition hover:bg-neutral-200"
        >
          <RefreshCw className="h-4 w-4" />
          Try again
        </button>
      </div>
    );
  }

  if (!query.data) {
    return null;
  }

  const data = query.data;

  if (!data.reels.length) {
    return (
      <div className="rounded-[2rem] border border-white/10 bg-white/[0.04] p-10 text-center">
        <h2 className="text-xl font-semibold text-white">No public reels found</h2>
        <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-neutral-400">
          Instagram did not return any public reels for @{data.user.username}. Try another account,
          or set <code>IG_SESSION_ID</code> if Instagram is hiding results.
        </p>
      </div>
    );
  }

  return (
    <section>
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm uppercase tracking-[0.25em] text-pink-300">Public reels</p>
          <h1 className="mt-2 text-3xl font-semibold text-white sm:text-4xl">
            @{data.user.username}
          </h1>
          <p className="mt-2 text-neutral-400">
            {data.reels.length} reel{data.reels.length === 1 ? "" : "s"} ready to track.
          </p>
        </div>
        <button
          type="button"
          onClick={() => query.refetch()}
          className="inline-flex items-center justify-center gap-2 rounded-full border border-white/10 px-4 py-2 text-sm font-medium text-neutral-200 transition hover:border-pink-300/60 hover:text-white"
        >
          <RefreshCw className="h-4 w-4" />
          Refresh grid
        </button>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {data.reels.map((reel) => (
          <ReelCard key={reel.shortcode} username={data.user.username} reel={reel} />
        ))}
      </div>
    </section>
  );
}
