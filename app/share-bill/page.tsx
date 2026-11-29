import type { Metadata } from "next";
import { getNetworkCityNames } from "@/lib/data";
import ShareBillView from "@/components/ShareBillView";

export const metadata: Metadata = {
  title: "Share your bill",
  description:
    "Anonymously share what a hospital quoted and what you finally paid, so the next family knows what to expect. No login, no upload.",
};

export default function ShareBillPage() {
  // Server component: only the six network city names cross to the client
  // (the question lists them, plus "another city"). The procedure list and
  // the hospital index are fetched from
  // public/data/search when the screen that needs them is shown, which keeps
  // out/share-bill.html small.
  return <ShareBillView cities={getNetworkCityNames()} />;
}
