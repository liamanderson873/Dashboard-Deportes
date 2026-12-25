"use client";

import NextLink from "next/link";
import { useState, type ComponentProps } from "react";

/** next/link asks for every link on the screen, 40 or 50 a page. This one waits for the pointer. */
export default function Link({ prefetch = null, onMouseEnter, ...props }: ComponentProps<typeof NextLink>) {
  const [near, setNear] = useState(false);
  return <NextLink {...props} prefetch={near ? prefetch : false} onMouseEnter={(event) => { setNear(true); onMouseEnter?.(event); }} />;
}
