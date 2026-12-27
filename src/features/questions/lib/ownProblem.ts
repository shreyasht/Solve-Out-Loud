const MAX_TITLE = 60;

/** A name for a problem you typed: its first line, without "Design a", cut between words. */
export function ownTitle(statement: string): string {
  const [line] = statement.trim().split("\n");
  const [sentence] = line.replace(/^[#*\s-]+/, "").split(/[.?!:](?=\s|$)/);
  const about = sentence.replace(/^(?:please\s+)?(?:design|build|create)\s+(?:(?:an?|the)\s+)?(?=\S)/i, "").replace(/[*_`]/g, "").trim();
  if (!about) return "My own problem";
  const cut = about.length <= MAX_TITLE ? about : `${about.slice(0, MAX_TITLE).replace(/\s+\S*$/, "")}…`;
  return cut[0].toUpperCase() + cut.slice(1);
}
