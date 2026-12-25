"use client";

import type { FormEvent } from "react";
import { useState } from "react";

export function InlineGoalForm({
  errorMessage,
  isSaving,
  onSubmit,
}: {
  errorMessage: string;
  isSaving: boolean;
  onSubmit: (goalText: string) => Promise<void>;
}) {
  const [activeStep, setActiveStep] = useState(0);
  const [problemText, setProblemText] = useState("");
  const [desiredChangeText, setDesiredChangeText] = useState("");
  const [goalText, setGoalText] = useState("");
  const isFinalStep = activeStep === 2;

  async function submitGoal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isFinalStep) {
      setActiveStep((current) => Math.min(current + 1, 2));
      return;
    }

    const nextGoalText = goalText.trim();
    if (!nextGoalText || isSaving) return;
    await onSubmit(nextGoalText);
  }

  const activeValue =
    activeStep === 0 ? problemText : activeStep === 1 ? desiredChangeText : goalText;
  const activeMaxLength = activeStep === 2 ? 500 : 700;

  function updateActiveValue(value: string) {
    if (activeStep === 0) {
      setProblemText(value);
      return;
    }
    if (activeStep === 1) {
      setDesiredChangeText(value);
      return;
    }
    setGoalText(value);
  }

  return (
    <form className="goal-onboarding-form" onSubmit={submitGoal}>
      <div className="goal-step-progress" aria-label="Goal setup progress">
        {[0, 1, 2].map((step) => (
          <span
            className={step === activeStep ? "active" : step < activeStep ? "complete" : ""}
            key={step}
          >
            {step + 1}
          </span>
        ))}
      </div>

      <label className="goal-onboarding-field">
        <span>Step {activeStep + 1}. {goalStepTitles[activeStep]}</span>
        <strong>{goalStepQuestions[activeStep]}</strong>
        <p>{goalStepPrompts[activeStep]}</p>
        <textarea
          autoFocus
          key={activeStep}
          maxLength={activeMaxLength}
          onChange={(event) => updateActiveValue(event.target.value)}
          placeholder={goalStepPlaceholders[activeStep]}
          value={activeValue}
        />
        <small>{activeValue.length} / {activeMaxLength}</small>
      </label>

      {activeStep > 0 && (
        <GoalPreviousAnswers
          desiredChangeText={desiredChangeText}
          problemText={problemText}
          visibleSteps={activeStep}
        />
      )}

      {isFinalStep && <GoalExamples />}

      {errorMessage && (
        <p className="goal-empty-error" role="alert">
          {errorMessage}
        </p>
      )}

      <div className="goal-step-actions">
        <button
          className="goal-step-secondary"
          disabled={activeStep === 0 || isSaving}
          onClick={() => setActiveStep((current) => Math.max(current - 1, 0))}
          type="button"
        >
          Back
        </button>
        <button
          className="add-goal-button"
          disabled={isSaving || (isFinalStep && !goalText.trim())}
          type="submit"
        >
          {isFinalStep ? (isSaving ? "Saving..." : "Submit goal") : "Next"}
        </button>
      </div>
    </form>
  );
}

function GoalPreviousAnswers({
  desiredChangeText,
  problemText,
  visibleSteps,
}: {
  desiredChangeText: string;
  problemText: string;
  visibleSteps: number;
}) {
  return (
    <section className="goal-previous-answers" aria-label="Your earlier answers">
      <h3>Your earlier answers</h3>
      <div>
        <strong>Problem</strong>
        <p>{problemText.trim() || "No answer yet."}</p>
      </div>
      {visibleSteps > 1 && (
        <div>
          <strong>Desired change</strong>
          <p>{desiredChangeText.trim() || "No answer yet."}</p>
        </div>
      )}
    </section>
  );
}

const goalStepTitles = ["Describe the problem", "Desired change", "Write your goal"];

const goalStepQuestions = [
  "What has been most stressful or difficult for you recently?",
  "If this problem improved, what would be different?",
  "What feeling or reaction do you want to work on in this situation?",
];

const goalStepPrompts = [
  "Tell us a little about what brought you here today.",
  "Imagine things were going a little better. What would you notice?",
  "Use your earlier answers to write one clear goal for today's conversation. Try to include the situation, the feeling or reaction you want to address, and what you want to feel or do differently.",
];

const goalStepPlaceholders = [
  "For example: I feel anxious when I start work and see how much I have to do.",
  "For example: I would feel calmer and start with one task instead of avoiding everything.",
  "For example: I want to feel less anxious when starting work.",
];

function GoalExamples() {
  return (
    <div className="goal-example-grid">
      <div className="goal-example-block">
        <h3>Good examples</h3>
        <ul>
          <li>I want to feel less anxious when starting work.</li>
          <li>I want to feel less judged when speaking up in meetings.</li>
          <li>I want to feel less guilty after making mistakes.</li>
          <li>I want to feel less rejected when friends do not invite me.</li>
        </ul>
      </div>

      <div className="goal-example-block muted">
        <h3>Less helpful examples</h3>
        <ul>
          <li>Feel better</li>
          <li>Be happy</li>
          <li>Stop feeling bad</li>
          <li>Fix everything</li>
        </ul>
      </div>
    </div>
  );
}
