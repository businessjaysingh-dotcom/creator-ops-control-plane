import { signOut } from "@/app/app/actions";
import Link from "next/link";

export function money(cents: number) {
  return (cents / 100).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
  });
}

export default function WorkspaceHeader({ name }: { name: string }) {
  return (
    <header>
      <div>
        <Link className="font-semibold text-lg" href="/">
          Cadence Ops
        </Link>
        <span className="mr-auto">{name}</span>
        <Link href="/app">Workspace</Link>
        <Link href="/portal">Creator portal</Link>
        <form action={signOut}>
          <button className="secondary">Sign out</button>
        </form>
      </div>
    </header>
  );
}
