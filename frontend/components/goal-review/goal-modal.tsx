"use client";

import { FormEvent, useEffect, useState } from "react";
import { X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

// Modal used for both first-time goal creation and later edits.
export function GoalModal({
  errorMessage,
  initialValue = "",
  isSaving,
  mode,
  onClose,
  onSubmit,
}: {
  errorMessage?: string;
  initialValue?: string;
  isSaving: boolean;
  mode: "create" | "edit";
  onClose: () => void;
  onSubmit: (goalText: string) => Promise<void>;
}) {
  const [goalText, setGoalText] = useState(initialValue);

  useEffect(() => {
    setGoalText(initialValue);
  }, [initialValue]);

  async function submitGoal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextGoalText = goalText.trim();
    if (!nextGoalText || isSaving) return;
    await onSubmit(nextGoalText);
  }

  return (
    <div className="modal-backdrop" role="presentation">
      <form
        aria-label={mode === "create" ? "Add goal" : "Edit goal"}
        className="goal-modal"
        onSubmit={submitGoal}
      >
        <div className="goal-modal-header">
          <h2>{mode === "create" ? "Add goal" : "Edit goal"}</h2>
          <Button
            aria-label="Close goal modal"
            disabled={isSaving}
            onClick={onClose}
            size="icon"
            type="button"
            variant="ghost"
          >
            <X size={16} />
          </Button>
        </div>

        <label className="goal-modal-field">
          <span>Goal</span>
          <Textarea
            autoFocus
            maxLength={500}
            onChange={(event) => setGoalText(event.target.value)}
            placeholder="Write the goal you want to reflect on..."
            value={goalText}
          />
          <small>{goalText.length} / 500</small>
        </label>

        {errorMessage && (
          <p className="goal-modal-error" role="alert">
            {errorMessage}
          </p>
        )}

        <div className="goal-modal-actions">
          <Button disabled={isSaving} onClick={onClose} type="button" variant="outline">
            Cancel
          </Button>
          <Button disabled={isSaving || !goalText.trim()} type="submit">
            {isSaving ? "Saving..." : "Save goal"}
          </Button>
        </div>
      </form>
    </div>
  );
}
