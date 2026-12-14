import { useLayoutEffect, useRef, useState, type ReactNode, type Ref } from "react";
import { animateMini as animate, usePresence } from "motion/react";
import { EASE_EXIT, EASE_OUT } from "./motion";

type Props = {
  children: ReactNode;
  ref?: Ref<HTMLDivElement>;
  comment?: boolean;
  reduced: boolean;
  initial: boolean;
  duration?: number;
};

// Separate the positioning element used by popLayout from the animated content.
export default function Swap({ children, ref, comment, reduced, initial, duration }: Props) {
  const [enter] = useState(initial);
  const content = useRef<HTMLDivElement>(null);
  const [present, remove] = usePresence();
  useLayoutEffect(() => {
    if (!content.current || (present && !enter)) return;
    const transform = present ? ["translateY(6px) scale(.98)", "none"] : ["none", "translateY(-4px)"];
    const animation = animate(content.current, {
      opacity: present ? [0, 1] : [1, 0],
      ...(comment && !reduced ? { transform } : {}),
    }, {
      duration: reduced ? 0 : duration ?? (!comment ? 0.16 : present ? 0.2 : 0.14),
      ease: present ? EASE_OUT : EASE_EXIT,
    });
    if (!present) animation.finished.then(() => remove?.());
    return () => animation.cancel();
  }, [present, remove, reduced, comment, enter, duration]);
  return <div ref={ref}><div ref={content}>{children}</div></div>;
}
