import { FormEvent, useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { ErrorBanner } from "../../../shared/components/ErrorBanner";
import { Button } from "../../../shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../../../shared/components/ui/dialog";

type OwnProblemDialogProps = {
  kind: "system-design" | "low-level-design";
  interviewerName: string;
  /** Kept by the page, so it's still there after going back from the next step. */
  text: string;
  onText: (text: string) => void;
  onCancel: () => void;
  /** Goes on with the problem; rejects with a message to show. `signal` says they cancelled. */
  onSubmit: (statement: string, signal: AbortSignal) => Promise<void> | void;
  /** System design can start with nothing on the board. */
  onSkip?: () => void;
};

/** Where you type or paste a problem of your own. */
export function OwnProblemDialog({ kind, interviewerName, text, onText, onCancel, onSubmit, onSkip }: OwnProblemDialogProps) {
  const design = kind === "system-design";
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string>();
  const stopRef = useRef<AbortController>();
  useEffect(() => () => stopRef.current?.abort(), []);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!text.trim() || working) return;
    const stop = new AbortController();
    stopRef.current = stop;
    setWorking(true);
    setError(undefined);
    try {
      await onSubmit(text.trim(), stop.signal);
    } catch (err) {
      if (stop.signal.aborted) return;
      setError(err instanceof Error ? err.message : "Couldn't set the problem up.");
      setWorking(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onCancel())}>
      <DialogContent className="own-problem">
        <form onSubmit={(e) => void handleSubmit(e)}>
          <DialogHeader>
            <DialogTitle>{design ? "What do you want to design?" : "What do you want to build?"}</DialogTitle>
            <DialogDescription>
              One line is enough, or paste the whole problem.{" "}
              {design
                ? `${interviewerName} builds on it and asks you about it.`
                : "Your AI tool adds the rules, starter code and tests. Your wording stays as it is."}
            </DialogDescription>
            {error && <ErrorBanner message={error} />}
          </DialogHeader>
          <label className="field-label">
            Your problem
            <textarea
              className="ui-textarea"
              rows={6}
              placeholder={design ? "Design a food delivery app for small towns with patchy internet" : "A locker system for parcel pickup"}
              value={text}
              onChange={(e) => onText(e.target.value)}
              disabled={working}
              autoFocus
            />
          </label>
          <DialogFooter>
            {onSkip ? (
              <Button type="button" variant="ghost" className="own-problem-skip" onClick={onSkip}>
                Start without a problem
              </Button>
            ) : null}
            <Button type="button" variant="outline" onClick={onCancel}>
              Cancel
            </Button>
            <Button type="submit" disabled={working || !text.trim()}>
              {working ? (
                <>
                  <Loader2 size={14} className="spin" /> Writing the rules and tests...
                </>
              ) : design ? (
                "Next"
              ) : (
                "Set it up"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
