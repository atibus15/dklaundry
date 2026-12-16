import { PageHero } from "@/components/site/sections";
import { TrackOrder } from "@/components/site/track-order";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata() {
  return pageMetadata({
    title: "Track Your Laundry Order",
    description: "Track your DoubleK Laundry Shop order using your booking reference number and mobile number.",
    path: "/track",
  });
}

export default async function TrackPage({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  const { ref } = await searchParams;
  return (
    <>
      <PageHero eyebrow="Order tracking" title="Track your laundry" lead="Enter your booking reference number and the mobile number you used when booking." />
      <section className="pb-20">
        <div className="container-page max-w-3xl">
          <TrackOrder initialReference={ref?.slice(0, 20) ?? ""} />
        </div>
      </section>
    </>
  );
}
