"use client";

import { LockKeyhole, X } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getConversationSummary, toErrorMessage } from "@/lib/api";
import type { SessionSummaryResponse } from "@/lib/types";

export function BaselineSummary({
  onClose,
  sessionId,
}: {
  onClose: () => void;
  sessionId: string | null;
}) {
  const [summary, setSummary] = useState<SessionSummaryResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    if (!sessionId) {
      setSummary(null);
      setErrorMessage("Start a conversation before generating a summary.");
      return;
    }

    setIsLoading(true);
    setErrorMessage("");
    getConversationSummary(sessionId)
      .then(setSummary)
      .catch((error) => setErrorMessage(toErrorMessage(error)))
      .finally(() => setIsLoading(false));
  }, [sessionId]);

  return (
    <section className="summary-panel baseline-summary-panel" aria-label="Conversation summary">
      <div className="summary-toolbar">
        <Button onClick={onClose} size="sm" type="button" variant="ghost">
          Collapse summary
          <X size={12} />
        </Button>
      </div>

      <div className="summary-hero">
        <h2>Conversation summary</h2>
      </div>

      <Card className="summary-card">
        {errorMessage ? (
          <p className="summary-error" role="alert">{errorMessage}</p>
        ) : isLoading ? (
          <p className="summary-empty">Reading the conversation log...</p>
        ) : (
          <p className="baseline-summary-text">
            {summary?.overall_summary ?? "No summary is available yet."}
          </p>
        )}
      </Card>

      <p className="summary-disclaimer">
        <LockKeyhole size={14} />
        This summary is AI-generated from the saved conversation log.
      </p>
    </section>
  );
}
