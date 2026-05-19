import { PageTransition } from "@/components/PageTransition";
import { SearchBar } from "@/components/SearchBar";

export default function Home() {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-6 py-16">
      <div className="absolute left-1/2 top-20 h-72 w-72 -translate-x-1/2 rounded-full bg-pink-500/25 blur-3xl" />
      <div className="absolute bottom-12 right-12 h-80 w-80 rounded-full bg-purple-500/10 blur-3xl" />

      <section className="relative z-10 w-full max-w-4xl text-center">
        <PageTransition>
          <p className="mb-5 text-sm font-medium uppercase tracking-[0.35em] text-pink-300">
            Reel pulse
          </p>
          <h1 className="mx-auto max-w-3xl text-5xl font-semibold tracking-tight text-white sm:text-7xl">
            Watch Instagram reel views move in real time.
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-8 text-neutral-400">
            Enter any public Instagram username, choose a reel, and follow a smooth live counter as
            the latest public view count refreshes.
          </p>

          <div className="mt-10">
            <SearchBar />
          </div>

          <p className="mt-5 text-sm text-neutral-500">
            Public accounts only. For reliable scraping, configure <code>IG_SESSION_ID</code>.
          </p>
        </PageTransition>
      </section>
    </main>
  );
}
