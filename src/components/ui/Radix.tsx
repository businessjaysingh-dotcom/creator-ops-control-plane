"use client";

import { DropdownMenu as Menu, Popover as Pop, Tabs as Tab, Tooltip as Tip } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "./cn";

// Portals must inherit the signed-in workspace's theme instead of the public body palette.
function container() {
  return typeof document === "undefined" ? null : document.querySelector<HTMLElement>(".cr[data-theme]");
}

const panel = "cr-card z-50 max-w-[calc(100vw-2rem)] text-sm text-[var(--text)]";

export const Tabs = {
  Root: Tab.Root,
  List({ className, ...props }: ComponentProps<typeof Tab.List>) {
    return <Tab.List className={cn("flex gap-1 overflow-x-auto border-b border-[var(--border)]", className)} {...props} />;
  },
  Trigger({ className, ...props }: ComponentProps<typeof Tab.Trigger>) {
    return <Tab.Trigger className={cn("shrink-0 border-b-2 border-transparent px-3 text-sm font-medium text-[var(--text-2)] focus-visible:-outline-offset-2 data-[state=active]:border-[var(--focus)] data-[state=active]:text-[var(--text)]", className)} {...props} />;
  },
  Content: Tab.Content,
};

export const Tooltip = {
  Provider: Tip.Provider,
  Root: Tip.Root,
  Trigger: Tip.Trigger,
  Content({ className, ...props }: ComponentProps<typeof Tip.Content>) {
    return (
      <Tip.Portal container={container()}>
        <Tip.Content sideOffset={6} collisionPadding={12} className={cn(panel, "max-w-64 px-3 py-2 text-xs", className)} {...props} />
      </Tip.Portal>
    );
  },
};

export const DropdownMenu = {
  Root: Menu.Root,
  Trigger: Menu.Trigger,
  Content({ className, ...props }: ComponentProps<typeof Menu.Content>) {
    return (
      <Menu.Portal container={container()}>
        <Menu.Content sideOffset={6} collisionPadding={12} className={cn(panel, "min-w-40 p-1", className)} {...props} />
      </Menu.Portal>
    );
  },
  Item({ className, ...props }: ComponentProps<typeof Menu.Item>) {
    return <Menu.Item className={cn("flex min-h-11 items-center gap-2 rounded-lg px-3 data-[disabled]:text-[var(--text-muted)] data-[highlighted]:bg-[var(--surface-2)]", className)} {...props} />;
  },
};

export const Popover = {
  Root: Pop.Root,
  Trigger: Pop.Trigger,
  Close: Pop.Close,
  Content({ className, ...props }: ComponentProps<typeof Pop.Content>) {
    return (
      <Pop.Portal container={container()}>
        <Pop.Content sideOffset={6} collisionPadding={12} className={cn(panel, "p-4", className)} {...props} />
      </Pop.Portal>
    );
  },
};
