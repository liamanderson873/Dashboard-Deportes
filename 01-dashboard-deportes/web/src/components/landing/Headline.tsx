"use client";
import { RisingTitle, useMotionOn } from "../immersive/kit";
/** Lets a server component use the rising heading. */
export const Headline = ({ text }: { text: string }) => <RisingTitle text={text} motion={useMotionOn()} />;
