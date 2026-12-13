"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { browserClient } from "@/lib/browser";

export default function EarningsRefresh({ userId }: { userId: string }) {
  const router = useRouter();
  useEffect(() => {
    const client = browserClient();
    let active = true;
    const refresh = () => {
      if (active) router.refresh();
    };
    const channel = client
      .channel("cadence:earnings:" + userId, { config: { private: true } })
      .on("broadcast", { event: "posted" }, refresh);
    // Refresh after connecting, too, in case approval raced the initial page load.
    void client.realtime
      .setAuth()
      .then(() => {
        if (active)
          channel.subscribe((status) => {
            if (status === "SUBSCRIBED") refresh();
          });
      })
      .catch(() => {
        /* The focus handler also covers offline sessions. */
      });
    window.addEventListener("focus", refresh);
    return () => {
      active = false;
      window.removeEventListener("focus", refresh);
      void client.removeChannel(channel);
    };
  }, [router, userId]);
  return null;
}
