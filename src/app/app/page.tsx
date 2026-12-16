import { Suspense } from "react";
import { viewKey, viewMeta } from "./_views/meta";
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
  qa: QueueView, payouts: PayoutsView, clients: ClientsView, roster: Roster,
  connections: ConnectionsView, spark: PostsView, watch: PostsView,
};

export default async function AppPage({ searchParams }: {
  searchParams: Promise<{ view?: string | string[] }>;
}) {
  const active = viewKey((await searchParams).view);
  const View = views[active];
  return (
    <>
      {viewMeta[active].group === "qa" && (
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
