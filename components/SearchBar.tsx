"use client";

import { ArrowRight, Camera } from "lucide-react";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";

type SearchBarProps = {
  initialUsername?: string;
};

export function SearchBar({ initialUsername = "" }: SearchBarProps) {
  const router = useRouter();
  const [username, setUsername] = useState(initialUsername);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const normalized = username.trim().replace(/^@/, "");

    if (!normalized) {
      return;
    }

    router.push(`/${encodeURIComponent(normalized)}`);
  }

  return (
    <form
      onSubmit={onSubmit}
      className="mx-auto flex w-full max-w-xl items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] p-2 shadow-2xl shadow-pink-500/10 backdrop-blur"
    >
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-pink-300">
        <Camera className="h-5 w-5" />
      </div>
      <input
        value={username}
        onChange={(event) => setUsername(event.target.value)}
        placeholder="Enter an Instagram username"
        aria-label="Instagram username"
        autoComplete="off"
        className="min-w-0 flex-1 bg-transparent px-2 text-base text-white outline-none placeholder:text-neutral-500"
      />
      <button
        type="submit"
        className="inline-flex h-11 items-center gap-2 rounded-full bg-pink-500 px-5 text-sm font-semibold text-white transition hover:bg-pink-400 focus:outline-none focus:ring-2 focus:ring-pink-300"
      >
        Track
        <ArrowRight className="h-4 w-4" />
      </button>
    </form>
  );
}
