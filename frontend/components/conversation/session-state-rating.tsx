"use client";

import { useState } from "react";

type RatingValue = 1 | 2 | 3 | 4 | 5;

export type SessionStateRatingValues = {
  mood: RatingValue | null;
  anxiety: RatingValue | null;
  stress: RatingValue | null;
};

const EMPTY_VALUES: SessionStateRatingValues = {
  mood: null,
  anxiety: null,
  stress: null,
};

const QUESTIONS = [
  {
    key: "mood",
    label: "How is your mood right now?",
    lowLabel: "Worst",
    highLabel: "Best",
  },
  {
    key: "anxiety",
    label: "How is your anxiety right now?",
    lowLabel: "Low anxiety",
    highLabel: "High anxiety",
  },
  {
    key: "stress",
    label: "How is your stress right now?",
    lowLabel: "Low stress",
    highLabel: "High stress",
  },
] as const;

export function SessionStateRatingForm({
  errorMessage,
  isSaving,
  onSubmit,
  phase,
}: {
  errorMessage: string;
  isSaving: boolean;
  onSubmit: (values: { mood: number; anxiety: number; stress: number }) => void;
  phase: "pre" | "post";
}) {
  const values = useRatingValues();
  const canSubmit = values.mood !== null && values.anxiety !== null && values.stress !== null;

  function submit() {
    if (!canSubmit || isSaving) return;
    onSubmit({
      mood: values.mood ?? 1,
      anxiety: values.anxiety ?? 1,
      stress: values.stress ?? 1,
    });
  }

  return (
    <div className="session-rating-card">
      <div>
        <p className="session-rating-eyebrow">
          {phase === "pre" ? "Before the conversation" : "Before you finish"}
        </p>
        <h2>
          {phase === "pre"
            ? "How are you feeling right now, before we start the session?"
            : "How are you feeling right now, after the session?"}
        </h2>
        <p>
          {phase === "pre"
            ? "Please answer these quick questions before starting the conversation."
            : "Please answer the same quick questions before viewing your summary."}
        </p>
      </div>

      <div className="session-rating-questions">
        {QUESTIONS.map((question) => (
          <RatingQuestion
            key={question.key}
            highLabel={question.highLabel}
            label={question.label}
            lowLabel={question.lowLabel}
            value={values[question.key]}
            onChange={(value) => values.setValue(question.key, value)}
          />
        ))}
      </div>

      {errorMessage && (
        <p className="session-rating-error" role="alert">
          {errorMessage}
        </p>
      )}

      <button
        className="session-rating-submit"
        disabled={!canSubmit || isSaving}
        onClick={submit}
        type="button"
      >
        {isSaving ? "Saving..." : phase === "pre" ? "Start conversation" : "Continue to summary"}
      </button>
    </div>
  );
}

function RatingQuestion({
  highLabel,
  label,
  lowLabel,
  onChange,
  value,
}: {
  highLabel: string;
  label: string;
  lowLabel: string;
  onChange: (value: RatingValue) => void;
  value: RatingValue | null;
}) {
  return (
    <fieldset className="session-rating-question">
      <legend>{label}</legend>
      <div className="session-rating-scale-labels" aria-hidden="true">
        <span>
          <strong>1</strong> {lowLabel}
        </span>
        <span>
          <strong>5</strong> {highLabel}
        </span>
      </div>
      <div className="session-rating-options">
        {[1, 2, 3, 4, 5].map((option) => (
          <button
            aria-pressed={value === option}
            className={value === option ? "selected" : ""}
            key={option}
            onClick={() => onChange(option as RatingValue)}
            type="button"
          >
            {option}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function useRatingValues() {
  const [values, setValues] = useState<SessionStateRatingValues>(EMPTY_VALUES);

  function setValue(key: keyof SessionStateRatingValues, value: RatingValue) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  return {
    ...values,
    setValue,
  };
}
