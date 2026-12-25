"use client";

import { useEffect, useMemo, useState } from "react";

export type GuidedTourStep = {
  targetId: string;
  title: string;
  description: string;
};

type TargetRect = {
  height: number;
  left: number;
  top: number;
  width: number;
};

export function GuidedTour({
  onClose,
  onSkip,
  onStepChange,
  stepIndex,
  steps,
}: {
  onClose: () => void;
  onSkip: () => void;
  onStepChange: (index: number) => void;
  stepIndex: number;
  steps: GuidedTourStep[];
}) {
  const [targetRect, setTargetRect] = useState<TargetRect | null>(null);
  const step = steps[stepIndex];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === steps.length - 1;

  useEffect(() => {
    if (!step) return;
    let retryTimeout: number | undefined;

    function updateTargetRect(attempt = 0) {
      const target = document.querySelector<HTMLElement>(
        `[data-tour-id="${step.targetId}"]`,
      );
      if (!target) {
        if (attempt < 8) {
          retryTimeout = window.setTimeout(() => updateTargetRect(attempt + 1), 60);
        } else {
          setTargetRect((current) => current);
        }
        return;
      }

      target.scrollIntoView({ behavior: "smooth", block: "center", inline: "center" });
      window.requestAnimationFrame(() => {
        const rect = target.getBoundingClientRect();
        setTargetRect({
          height: rect.height,
          left: rect.left,
          top: rect.top,
          width: rect.width,
        });
      });
    }

    updateTargetRect();
    const delayedUpdate = window.setTimeout(() => updateTargetRect(), 180);
    const handleResize = () => updateTargetRect();
    const handleScroll = () => updateTargetRect();
    window.addEventListener("resize", handleResize);
    window.addEventListener("scroll", handleScroll, true);

    return () => {
      if (retryTimeout) {
        window.clearTimeout(retryTimeout);
      }
      window.clearTimeout(delayedUpdate);
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("scroll", handleScroll, true);
    };
  }, [step]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onSkip();
      }
      if (event.key === "ArrowRight") {
        onStepChange(isLast ? stepIndex : stepIndex + 1);
      }
      if (event.key === "ArrowLeft" && !isFirst) {
        onStepChange(stepIndex - 1);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isFirst, isLast, onSkip, onStepChange, stepIndex]);

  const spotlightStyle = useMemo(() => {
    if (!targetRect) {
      return undefined;
    }

    const padding = 10;
    return {
      height: targetRect.height + padding * 2,
      left: targetRect.left - padding,
      top: targetRect.top - padding,
      width: targetRect.width + padding * 2,
    };
  }, [targetRect]);

  const scrimPieces = useMemo(() => {
    if (!spotlightStyle) {
      return null;
    }

    const left = Number(spotlightStyle.left);
    const top = Number(spotlightStyle.top);
    const width = Number(spotlightStyle.width);
    const height = Number(spotlightStyle.height);
    const right = Math.max(0, window.innerWidth - left - width);
    const bottom = Math.max(0, window.innerHeight - top - height);

    return {
      bottom: { height: bottom, left: 0, top: top + height, width: "100%" },
      left: { height, left: 0, top, width: left },
      right: { height, right: 0, top, width: right },
      top: { height: top, left: 0, top: 0, width: "100%" },
    };
  }, [spotlightStyle]);

  const tooltipStyle = useMemo(() => {
    if (!targetRect) {
      return undefined;
    }

    const tooltipWidth = 320;
    const tooltipHeight = 178;
    const gap = 16;
    const fitsRight = targetRect.left + targetRect.width + tooltipWidth + gap < window.innerWidth;
    const fitsLeft = targetRect.left - tooltipWidth - gap > 18;
    const verticalTop = Math.min(
      Math.max(18, targetRect.top + 8),
      window.innerHeight - tooltipHeight - 18,
    );

    if (fitsRight) {
      return {
        left: targetRect.left + targetRect.width + gap,
        top: verticalTop,
        width: tooltipWidth,
      };
    }

    if (fitsLeft) {
      return {
        left: targetRect.left - tooltipWidth - gap,
        top: verticalTop,
        width: tooltipWidth,
      };
    }

    const fitsBelow = targetRect.top + targetRect.height + tooltipHeight + gap < window.innerHeight;
    const top = fitsBelow
      ? targetRect.top + targetRect.height + gap
      : Math.max(18, targetRect.top - tooltipHeight - gap);
    const left = Math.min(
      Math.max(18, targetRect.left),
      window.innerWidth - tooltipWidth - 18,
    );

    return {
      left,
      top,
      width: tooltipWidth,
    };
  }, [targetRect]);

  if (!step) {
    return null;
  }

  return (
    <div className="tour-layer" role="presentation">
      {scrimPieces ? (
        <>
          <div className="tour-scrim-piece" style={scrimPieces.top} />
          <div className="tour-scrim-piece" style={scrimPieces.right} />
          <div className="tour-scrim-piece" style={scrimPieces.bottom} />
          <div className="tour-scrim-piece" style={scrimPieces.left} />
        </>
      ) : (
        <div className="tour-scrim-piece tour-scrim-full" />
      )}
      {spotlightStyle && <div className="tour-spotlight" style={spotlightStyle} />}
      <section
        aria-label="Application tour"
        aria-modal="true"
        className="tour-card"
        role="dialog"
        style={tooltipStyle}
      >
        <div className="tour-step-count">
          {stepIndex + 1} of {steps.length}
        </div>
        <h2>{step.title}</h2>
        <p>{step.description}</p>
        <div className="tour-actions">
          <button className="tour-skip" onClick={onSkip} type="button">
            Skip
          </button>
          <div>
            <button disabled={isFirst} onClick={() => onStepChange(stepIndex - 1)} type="button">
              Back
            </button>
            <button
              onClick={() => {
                if (isLast) {
                  onClose();
                } else {
                  onStepChange(stepIndex + 1);
                }
              }}
              type="button"
            >
              {isLast ? "Done" : "Next"}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
