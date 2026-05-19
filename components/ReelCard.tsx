"use client";

import { Heart, MessageCircle, Play, Video } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { Reel } from "@/lib/types";
import { compactNumber, proxiedImageUrl } from "@/lib/format";

type ReelCardProps = {
  username: string;
  reel: Reel;
};

export function ReelCard({ username, reel }: ReelCardProps) {
  return (
    <Link
      href={`/${encodeURIComponent(username)}/${encodeURIComponent(reel.shortcode)}`}
      className="group overflow-hidden rounded-[2rem] border border-white/10 bg-white/[0.04] shadow-2xl shadow-black/20 transition duration-300 hover:-translate-y-1 hover:border-pink-400/50 hover:bg-white/[0.07]"
    >
      <div className="relative aspect-[9/14] overflow-hidden bg-neutral-900">
        <Image
          src={proxiedImageUrl(reel.thumbnailUrl)}
          alt={reel.caption || `Instagram reel ${reel.shortcode}`}
          fill
          sizes="(min-width: 1280px) 25vw, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
          className="object-cover transition duration-500 group-hover:scale-105"
          loading="lazy"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
        <div className="absolute left-4 top-4 rounded-full bg-black/50 p-2 text-white backdrop-blur">
          <Video className="h-4 w-4" />
        </div>
        <div className="absolute bottom-4 left-4 right-4">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-pink-500 px-3 py-1 text-sm font-semibold text-white">
            <Play className="h-3.5 w-3.5 fill-white" />
            {compactNumber.format(reel.playCount)} views
          </div>
          <p className="line-clamp-2 text-sm leading-5 text-white/85">
            {reel.caption || "No caption available"}
          </p>
        </div>
      </div>
      <div className="flex items-center justify-between px-5 py-4 text-sm text-neutral-400">
        <span className="inline-flex items-center gap-1.5">
          <Heart className="h-4 w-4 text-pink-300" />
          {reel.likeCount === null ? "Unavailable" : compactNumber.format(reel.likeCount)}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <MessageCircle className="h-4 w-4 text-purple-300" />
          {compactNumber.format(reel.commentCount)}
        </span>
      </div>
    </Link>
  );
}
