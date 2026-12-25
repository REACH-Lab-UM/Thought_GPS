"use client";

import Image from "next/image";
import { LockKeyhole, X } from "lucide-react";

import { SummaryItem } from "@/components/progress-summary/summary-item";
import { useProgressSummary } from "@/components/progress-summary/useProgressSummary";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { ProgressSignal } from "@/lib/types";

// Summary panel presents the generated overall reflection summary and accomplishments.
export function ProgressSummary({
  onClose,
  progressSignals,
  sessionId,
}: {
  onClose: () => void;
  progressSignals: ProgressSignal[];
  sessionId: string | null;
}) {
  const { errorMessage, isLoading, summary, summaryItems } = useProgressSummary(
    sessionId,
    progressSignals,
  );

  return (
    <section className="summary-panel" aria-label="Overall progress summary">
      <div className="summary-toolbar">
        <Button onClick={onClose} size="sm" type="button" variant="ghost">
          Collapse summary
          <X size={12} />
        </Button>
      </div>

      <div className="summary-hero">
        <SummaryGalaxy progressSignals={progressSignals} />
        <h2>Overall progress summary</h2>
        <p>{summary?.overall_summary ?? (isLoading ? "Generating your summary..." : "No summary is available yet.")}</p>
      </div>

      <Card className="summary-card">
        <h3>What you accomplished</h3>
        {errorMessage ? (
          <p className="summary-error" role="alert">{errorMessage}</p>
        ) : isLoading ? (
          <p className="summary-empty">Reading the conversation log...</p>
        ) : summaryItems.length ? (
          <div className="summary-list">
            {summaryItems.map((item) => (
              <SummaryItem item={item} key={item.indicator ?? item.title} />
            ))}
          </div>
        ) : (
          <p className="summary-empty">There is not enough conversation yet to summarize.</p>
        )}
      </Card>

      <p className="summary-next-step">
        Now, maybe take some time to review the progress insights that you have accomplished.
      </p>

      <p className="summary-disclaimer">
        <LockKeyhole size={14} />
        This summary is AI-generated from the saved conversation log.
      </p>
    </section>
  );
}

function SummaryGalaxy({ progressSignals }: { progressSignals: ProgressSignal[] }) {
  return (
    <div className="summary-galaxy" aria-label="Current progress planets">
      {progressSignals.map((signal, index) => (
        <Image
          alt=""
          className={`summary-galaxy-planet planet-${index + 1}`}
          height={72}
          key={signal.indicator ?? signal.cardId}
          src={signal.planet}
          title={signal.title}
          width={72}
        />
      ))}
    </div>
  );
}
