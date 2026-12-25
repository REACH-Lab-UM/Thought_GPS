import type { Highlight, ProgressSignal, ProgressSignalsResponse } from "@/lib/types";

type ProgressTheme = {
  planetFolder: string;
  planetMaxFrame: number;
  color: Highlight["color"];
};

const progressThemes: Record<string, ProgressTheme> = {
  awareness: {
    planetFolder: "blue",
    planetMaxFrame: 5,
    color: {
      background: "rgb(148 203 236 / 22%)",
      hover: "rgb(148 203 236 / 32%)",
      active: "rgb(148 203 236 / 40%)",
      border: "rgb(70 137 180 / 36%)",
      underline: "rgb(42 105 150 / 46%)",
    },
  },
  bias_recognition: {
    planetFolder: "purple",
    planetMaxFrame: 5,
    color: {
      background: "rgb(46 37 133 / 14%)",
      hover: "rgb(46 37 133 / 22%)",
      active: "rgb(46 37 133 / 28%)",
      border: "rgb(46 37 133 / 34%)",
      underline: "rgb(46 37 133 / 46%)",
    },
  },
  evidence_integration: {
    planetFolder: "yellow",
    planetMaxFrame: 5,
    color: {
      background: "rgb(230 159 0 / 20%)",
      hover: "rgb(230 159 0 / 30%)",
      active: "rgb(230 159 0 / 38%)",
      border: "rgb(170 105 0 / 34%)",
      underline: "rgb(126 78 0 / 42%)",
    },
  },
  reframing: {
    planetFolder: "rose",
    planetMaxFrame: 6,
    color: {
      background: "rgb(194 106 119 / 16%)",
      hover: "rgb(194 106 119 / 24%)",
      active: "rgb(194 106 119 / 30%)",
      border: "rgb(194 106 119 / 36%)",
      underline: "rgb(194 106 119 / 48%)",
    },
  },
  agency: {
    planetFolder: "green",
    planetMaxFrame: 6,
    color: {
      background: "rgb(51 117 56 / 14%)",
      hover: "rgb(51 117 56 / 22%)",
      active: "rgb(51 117 56 / 28%)",
      border: "rgb(51 117 56 / 34%)",
      underline: "rgb(51 117 56 / 46%)",
    },
  },
};

function themeForSignal(signal: ProgressSignal) {
  return progressThemes[signal.indicator ?? signal.cardId] ?? progressThemes.awareness;
}

function planetForSignal(signal: ProgressSignal, theme: ProgressTheme) {
  const frame = Math.min(signal.highlights.length + 1, theme.planetMaxFrame);
  return `/planet-pictures/${theme.planetFolder}/${frame}.png`;
}

function planetForHighlight(index: number, theme: ProgressTheme) {
  const frame = Math.min(index + 2, theme.planetMaxFrame);
  return `/planet-pictures/${theme.planetFolder}/${frame}.png`;
}

export function applyProgressTheme(signal: ProgressSignal): ProgressSignal {
  const theme = themeForSignal(signal);
  const indicator = signal.indicator ?? signal.cardId;
  const planet = planetForSignal(signal, theme);
  return {
    ...signal,
    planet,
    highlights: signal.highlights.map((highlight, index) => ({
      ...highlight,
      color: theme.color,
      indicator,
      planet: planetForHighlight(index, theme),
    })),
  };
}

export function applyProgressThemes(signals: ProgressSignal[]): ProgressSignal[] {
  return signals.map(applyProgressTheme);
}

export const emptyProgressSignals = toProgressSignals({
  signals: [
    {
      indicator: "awareness",
      title: "Notice the Thought",
      therapy_term: "Awareness",
      stage: "Thought noticed",
      description: "You name the thought or worry that is showing up for you.",
      present: false,
      highlights: [],
    },
    {
      indicator: "bias_recognition",
      title: "See a Pattern",
      therapy_term: "Bias Recognition",
      stage: "Thought examined",
      description: "You start to notice that a thought may be a pattern, not a fact.",
      present: false,
      highlights: [],
    },
    {
      indicator: "evidence_integration",
      title: "Check the Facts",
      therapy_term: "Evidence Integration",
      stage: "Evidence weighed",
      description: "You look at what supports the thought and what might not fully fit.",
      present: false,
      highlights: [],
    },
    {
      indicator: "reframing",
      title: "Find a Balanced View",
      therapy_term: "Reframing",
      stage: "New thought formed",
      description: "You try a more balanced thought that feels believable, not forced.",
      present: false,
      highlights: [],
    },
    {
      indicator: "agency",
      title: "Choose My Next Step",
      therapy_term: "Agency",
      stage: "Mastery noticed",
      description: "You show that you can work with the thought in your own way.",
      present: false,
      highlights: [],
    },
  ],
});

export function toProgressSignals(response: ProgressSignalsResponse): ProgressSignal[] {
  return response.signals.map((signal, index) => {
    return applyProgressTheme({
      id: index + 1,
      cardId: signal.indicator,
      indicator: signal.indicator,
      title: signal.title,
      therapyTerm: signal.therapy_term,
      stage: signal.stage,
      description: signal.description,
      badge: undefined,
      planet: "/planet-pictures/blue/1.png",
      excerpt: signal.highlights[0]?.excerpt ?? "You’re still working on this!",
      reason: signal.highlights[0]?.rationale ?? signal.description,
      status: "new",
      present: signal.present,
      confidence: signal.highlights[0]?.confidence,
      messageId: signal.highlights[0]?.message_id,
      highlights: signal.highlights.map((highlight) => ({
        id: highlight.id,
        messageId: highlight.message_id ?? "",
        excerpt: highlight.excerpt,
        color: progressThemes.awareness.color,
        confidence: highlight.confidence,
        rationale: highlight.rationale,
        createdAt: highlight.created_at,
        feedback: highlight.feedback,
      })),
    });
  });
}

export function isSignalFullyReviewed(
  signal: ProgressSignal,
  reviewedHighlightIds: string[],
) {
  if (!signal.highlights.length) {
    return false;
  }

  return signal.highlights.every((highlight) => reviewedHighlightIds.includes(highlight.id));
}

export function getUnreadHighlightCount(
  signal: ProgressSignal,
  reviewedHighlightIds: string[],
) {
  return signal.highlights.filter((highlight) => !reviewedHighlightIds.includes(highlight.id))
    .length;
}
