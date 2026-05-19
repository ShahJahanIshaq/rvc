import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageTransition } from "@/components/PageTransition";
import { ReelGrid } from "@/components/ReelGrid";
import { SearchBar } from "@/components/SearchBar";

type UsernamePageProps = {
  params: Promise<{
    username: string;
  }>;
};

export default async function UsernamePage({ params }: UsernamePageProps) {
  const { username } = await params;
  const decodedUsername = decodeURIComponent(username);

  return (
    <main className="relative min-h-screen overflow-hidden px-5 py-8 sm:px-8 lg:px-12">
      <div className="absolute -left-20 top-16 h-72 w-72 rounded-full bg-pink-500/15 blur-3xl" />
      <div className="absolute right-0 top-1/3 h-96 w-96 rounded-full bg-purple-500/10 blur-3xl" />

      <div className="relative z-10 mx-auto max-w-7xl">
        <PageTransition>
          <header className="mb-10 flex flex-col gap-6">
            <Link
              href="/"
              className="inline-flex w-fit items-center gap-2 rounded-full border border-white/10 px-4 py-2 text-sm text-neutral-300 transition hover:border-pink-300/60 hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" />
              New search
            </Link>
            <SearchBar initialUsername={decodedUsername} />
          </header>

          <ReelGrid username={decodedUsername} />
        </PageTransition>
      </div>
    </main>
  );
}
