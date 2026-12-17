import type { RosterQuery } from "@/lib/roster";
import { Suspense } from "react";
import { viewKey } from "./_views/meta";
import QaSummary from "./_views/QaSummary";
import QueueView from "./_views/QueueView";
import PayoutsView from "./_views/PayoutsView";
import ClientsView from "./_views/ClientsView";
import PostsView from "./_views/PostsView";
import Roster from "./_views/Roster";
import ConnectionsView from "./_views/ConnectionsView";
import Loading from "./loading";

export const metadata = {
  title: "Workspace",
  robots: { index: false },
};

const views = {
  payouts: PayoutsView, clients: ClientsView,
  connections: ConnectionsView, spark: PostsView, watch: PostsView,
};

export default async function AppPage({ searchParams }: {
  searchParams: Promise<RosterQuery & { view?: string | string[]; status?: string }>;
}) {
  const { view, status, filter, q } = await searchParams;
  const active = viewKey(view);
  if (active === "qa") return (
    <Suspense key="qa" fallback={<Loading />}>
      <QueueView status={status} />
    </Suspense>
  );
  if (active === "roster") return (
    <Suspense key="roster" fallback={<Loading />}>
      <Roster filter={filter} q={q} />
    </Suspense>
  );
  const View = views[active];
  return (
    <>
      {(active === "spark" || active === "watch") && (
        <Suspense fallback={<div className="cr-card mb-5 h-40 motion-safe:animate-pulse" />}>
          <QaSummary />
        </Suspense>
      )}
      <Suspense key={active} fallback={<Loading />}>
        <View spark={active === "spark"} />
      </Suspense>
    </>
  );
}
