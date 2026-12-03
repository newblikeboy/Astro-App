import type { MouseEvent } from "react";

/** keepLocationInputFocus cancels suggestion mousedown focus changes so Safari cannot dismiss the list before click; native touch scrolling remains available. */
export function keepLocationInputFocus(event: MouseEvent<HTMLElement>) {
  if (event.button === 0) event.preventDefault();
}
