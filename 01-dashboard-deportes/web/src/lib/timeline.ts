type Raw = Record<string, unknown>;
export type MatchEvent = {
  minute: string;
  kind: "goal" | "yellow" | "second-yellow" | "red" | "change";
  /** Null when the provider does not say which side it belongs to. */
  home: boolean | null;
  player: string;
  playerId: number | null;
  detail: string | null;
  /** Score once a goal goes in. */
  score: string | null;
};

const CARDS: Record<string, MatchEvent["kind"]> = { red: "red", yellowRed: "second-yellow" };

/** Goals, cards and changes in the order they happened. */
export function matchEvents(incidents: Raw[], nameOf: (id: unknown) => string): MatchEvent[] {
  const clock = (i: Raw) => [Number(i.minute) || 0, Number(i.added_time) || 0];
  const goals = [0, 0];
  let counting = true;
  return incidents
    .filter((i) => ["goal", "card", "substitution"].includes(String(i.type)))
    .sort((a, b) => clock(a)[0] - clock(b)[0] || clock(a)[1] - clock(b)[1])
    .map((i) => {
      const home = typeof i.is_home === "boolean" ? i.is_home : null;
      const change = i.type === "substitution", goal = i.type === "goal";
      if (goal) {
        if (home === null) counting = false;
        else goals[home ? 0 : 1]++;
      }
      const id = change ? i.player_in_id : i.player_id;
      return {
        minute: `${i.minute ?? "—"}${i.added_time ? `+${i.added_time}` : ""}′`,
        kind: change ? "change" : goal ? "goal" : CARDS[String(i.card_type)] ?? "yellow",
        home,
        player: String((change ? i.player_in : i.player) ?? nameOf(id)),
        playerId: id == null ? null : Number(id),
        detail: change
          ? `Sale ${i.player_out ?? nameOf(i.player_out_id)}`
          : goal && i.assist ? `Asistencia de ${i.assist}` : null,
        score: goal && counting ? goals.join("-") : null,
      };
    });
}
