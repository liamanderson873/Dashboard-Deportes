import { vars } from "@/lib/css-vars";
import { RollingFlaps } from "./kit";

export type HeroCount = { value: string; label: string };

/** The title rises word by word; without motion it is plain text. */
export function HeroTitle({ text }: { text: string }) {
  return text.split(" ").map((word, i) => (
    <span key={i}>
      {i > 0 && " "}
      <span className="mk-word"><span style={vars({ "--i": i })}>{word}</span></span>
    </span>
  ));
}

export function HeroFigure({ count }: { count: HeroCount }) {
  return (
    <p className="mk-hero-count">
      <RollingFlaps text={count.value} />
      <small>{count.label}</small>
    </p>
  );
}
