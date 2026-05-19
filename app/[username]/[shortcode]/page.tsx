import { LiveCounter } from "@/components/LiveCounter";

type CounterPageProps = {
  params: Promise<{
    username: string;
    shortcode: string;
  }>;
};

export default async function CounterPage({ params }: CounterPageProps) {
  const { username, shortcode } = await params;

  return (
    <LiveCounter
      username={decodeURIComponent(username)}
      shortcode={decodeURIComponent(shortcode)}
    />
  );
}
