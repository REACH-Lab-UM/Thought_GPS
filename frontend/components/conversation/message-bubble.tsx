import { Sparkles, UserRound } from "lucide-react";
import Image from "next/image";
import type { CSSProperties } from "react";

import type { Highlight, Message } from "@/lib/types";

// Renders one chat turn and keeps selectable progress-signal text local to messages.
export function MessageBubble({
  activeHighlightId,
  highlights,
  highlightsVisible,
  message,
  onSelectHighlight,
  onSelectSignal,
  selectedSignalId,
}: {
  activeHighlightId: string | null;
  highlights: Highlight[];
  highlightsVisible: boolean;
  message: Message;
  onSelectHighlight: (highlightId: string) => void;
  onSelectSignal: (id: number) => void;
  selectedSignalId: number | null;
}) {
  const isUser = message.role === "user";
  const messageHighlights = highlights.filter(
    (highlight) => String(message.id) === highlight.messageId,
  );
  const messagePlanets =
    isUser && highlightsVisible ? getMessagePlanets(messageHighlights) : [];

  return (
    <article
      className={
        isUser
          ? `message-row user${messagePlanets.length ? " has-message-planets" : ""}`
          : "message-row assistant"
      }
    >
      {!isUser && <Avatar role={message.role} />}
      <div className="message-stack">
        <div
          className={
            messagePlanets.length ? "message-bubble has-message-planets" : "message-bubble"
          }
        >
          {message.segments.map((segment, index) => (
            <p key={`${message.id}-${index}`}>
              {renderSegment({
                activeHighlightId,
                highlights: isUser && highlightsVisible ? messageHighlights : [],
                messageId: String(message.id),
                onSelectHighlight,
                onSelectSignal,
                selectedSignalId,
                segment,
              })}
            </p>
          ))}
          {messagePlanets.length > 0 && (
            <MessagePlanets
              messagePlanets={messagePlanets}
              onSelectHighlight={onSelectHighlight}
            />
          )}
        </div>
      </div>
      {isUser && <Avatar role={message.role} />}
    </article>
  );
}

function getMessagePlanets(highlights: Highlight[]) {
  const planets = new Map<string, { highlightId: string; indicator: string; src: string }>();
  for (const highlight of highlights) {
    if (!highlight.indicator || !highlight.planet) continue;
    if (planets.has(highlight.indicator)) continue;
    planets.set(highlight.indicator, {
      highlightId: highlight.id,
      indicator: highlight.indicator,
      src: highlight.planet,
    });
  }
  return Array.from(planets.values());
}

function formatIndicatorLabel(indicator: string) {
  const labels: Record<string, string> = {
    awareness: "Notice the Thought - Awareness",
    bias_recognition: "See a Pattern - Bias Recognition",
    evidence_integration: "Check the Facts - Evidence Integration",
    reframing: "Find a Balanced View - Reframing",
    agency: "Choose My Next Step - Agency",
  };
  return labels[indicator] ?? indicator
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function MessagePlanets({
  messagePlanets,
  onSelectHighlight,
}: {
  messagePlanets: ReturnType<typeof getMessagePlanets>;
  onSelectHighlight: (highlightId: string) => void;
}) {
  return (
    <div
      aria-label="Progress categories detected in this message"
      className="message-progress-icons"
    >
      {messagePlanets.map((planet) => (
        <button
          aria-label={`View ${formatIndicatorLabel(planet.indicator)} highlight`}
          className="message-progress-planet-button"
          key={planet.indicator}
          onClick={() => onSelectHighlight(planet.highlightId)}
          title={formatIndicatorLabel(planet.indicator)}
          type="button"
        >
          <Image
            alt=""
            className="message-progress-planet"
            height={24}
            src={planet.src}
            width={24}
          />
        </button>
      ))}
    </div>
  );
}

function renderSegment({
  activeHighlightId,
  highlights,
  messageId,
  onSelectHighlight,
  onSelectSignal,
  selectedSignalId,
  segment,
}: {
  activeHighlightId: string | null;
  highlights: Highlight[];
  messageId: string;
  onSelectHighlight: (highlightId: string) => void;
  onSelectSignal: (id: number) => void;
  selectedSignalId: number | null;
  segment: Message["segments"][number];
}) {
  if (segment.signalId) {
    return (
      <button
        className={segment.signalId === selectedSignalId ? "text-signal active" : "text-signal"}
        onClick={() => onSelectSignal(segment.signalId as number)}
        type="button"
      >
        {segment.text}
      </button>
    );
  }

  const ranges = findHighlightRanges(segment.text, highlights, activeHighlightId);
  if (!ranges.length) return segment.text;

  const nodes = [];
  let cursor = 0;
  for (const range of ranges) {
    if (range.start > cursor) {
      nodes.push(segment.text.slice(cursor, range.start));
    }
    const isActive = range.highlight.id === activeHighlightId;
    nodes.push(
      <span
        className={isActive ? "chat-highlight active" : "chat-highlight"}
        data-highlight-id={range.highlight.id}
        data-message-id={messageId}
        data-tour-id={range.highlight.id === highlights[0]?.id ? "conversation-highlight" : undefined}
        key={range.highlight.id}
        onClick={() => onSelectHighlight(range.highlight.id)}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onSelectHighlight(range.highlight.id);
          }
        }}
        role="button"
        style={
          {
            "--chat-highlight-active": range.highlight.color.active,
            "--chat-highlight-bg": range.highlight.color.background,
            "--chat-highlight-border": range.highlight.color.border,
            "--chat-highlight-hover": range.highlight.color.hover,
            "--chat-highlight-underline": range.highlight.color.underline,
          } as CSSProperties
        }
        tabIndex={0}
      >
        {segment.text.slice(range.start, range.end)}
      </span>,
    );
    cursor = range.end;
  }
  if (cursor < segment.text.length) {
    nodes.push(segment.text.slice(cursor));
  }
  return nodes;
}

function findHighlightRanges(
  text: string,
  highlights: Highlight[],
  activeHighlightId: string | null,
) {
  const ranges = highlights
    .map((highlight) => {
      const excerpt = highlight.excerpt.trim();
      if (!excerpt) return null;
      const match = findExcerptRange(text, excerpt);
      if (!match) return null;
      return {
        start: match.start,
        end: match.end,
        highlight,
      };
    })
    .filter((range): range is NonNullable<typeof range> => Boolean(range));

  const nonOverlapping: typeof ranges = [];
  const prioritizedRanges = ranges.sort((a, b) => {
    const aActive = a.highlight.id === activeHighlightId;
    const bActive = b.highlight.id === activeHighlightId;
    if (aActive !== bActive) return aActive ? -1 : 1;
    return a.start - b.start || b.end - b.start - (a.end - a.start);
  });

  for (const range of prioritizedRanges) {
    const overlapsExisting = nonOverlapping.some(
      (selected) => range.start < selected.end && range.end > selected.start,
    );
    if (overlapsExisting) continue;
    nonOverlapping.push(range);
  }
  return nonOverlapping.sort((a, b) => a.start - b.start);
}

function findExcerptRange(text: string, excerpt: string) {
  const exactStart = text.toLowerCase().indexOf(excerpt.toLowerCase());
  if (exactStart >= 0) {
    return { start: exactStart, end: exactStart + excerpt.length };
  }

  const textIndex = buildSearchIndex(text);
  const excerptIndex = buildSearchIndex(excerpt);
  if (!excerptIndex.value) return null;

  const normalizedStart = textIndex.value.indexOf(excerptIndex.value);
  if (normalizedStart < 0) {
    return findApproximateExcerptRange(text, excerpt);
  }

  const normalizedEnd = normalizedStart + excerptIndex.value.length - 1;
  const start = expandRangeStart(text, textIndex.positions[normalizedStart]);
  const end = expandRangeEnd(text, textIndex.positions[normalizedEnd] + 1);
  return {
    start,
    end,
  };
}

function findApproximateExcerptRange(text: string, excerpt: string) {
  const textTokens = buildTokenIndex(text);
  const excerptTokens = buildTokenIndex(excerpt);
  if (excerptTokens.length < 4 || textTokens.length < excerptTokens.length) {
    return null;
  }

  let bestMatch: { start: number; end: number; score: number } | null = null;
  const excerptLength = excerptTokens.length;

  for (let startIndex = 0; startIndex <= textTokens.length - excerptLength; startIndex += 1) {
    const window = textTokens.slice(startIndex, startIndex + excerptLength);
    const matches = window.filter((token, index) =>
      areSimilarTokens(token.value, excerptTokens[index].value),
    ).length;
    const score = matches / excerptLength;
    if (score < 0.78) continue;

    if (!bestMatch || score > bestMatch.score) {
      bestMatch = {
        start: expandRangeStart(text, window[0].start),
        end: expandRangeEnd(text, window[window.length - 1].end),
        score,
      };
    }
  }

  return bestMatch ? { start: bestMatch.start, end: bestMatch.end } : null;
}

function buildTokenIndex(input: string) {
  const tokens: Array<{ value: string; start: number; end: number }> = [];
  const matcher = /[a-z0-9]+/gi;
  let match: RegExpExecArray | null;

  while ((match = matcher.exec(input)) !== null) {
    tokens.push({
      value: match[0].normalize("NFKD").toLowerCase(),
      start: match.index,
      end: match.index + match[0].length,
    });
  }

  return tokens;
}

function areSimilarTokens(a: string, b: string) {
  if (a === b) return true;
  if (a.length <= 3 || b.length <= 3) return false;
  const distance = levenshteinDistance(a, b);
  return distance <= Math.max(1, Math.floor(Math.max(a.length, b.length) * 0.34));
}

function levenshteinDistance(a: string, b: string) {
  const previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  const current = Array.from({ length: b.length + 1 }, () => 0);

  for (let aIndex = 1; aIndex <= a.length; aIndex += 1) {
    current[0] = aIndex;
    for (let bIndex = 1; bIndex <= b.length; bIndex += 1) {
      const cost = a[aIndex - 1] === b[bIndex - 1] ? 0 : 1;
      current[bIndex] = Math.min(
        current[bIndex - 1] + 1,
        previous[bIndex] + 1,
        previous[bIndex - 1] + cost,
      );
    }
    for (let index = 0; index < previous.length; index += 1) {
      previous[index] = current[index];
    }
  }

  return previous[b.length];
}

function expandRangeStart(text: string, start: number) {
  let expandedStart = start;
  while (expandedStart > 0 && isAttachedQuoteOrPunctuation(text[expandedStart - 1])) {
    expandedStart -= 1;
  }
  return expandedStart;
}

function expandRangeEnd(text: string, end: number) {
  let expandedEnd = end;
  while (expandedEnd < text.length && isAttachedQuoteOrPunctuation(text[expandedEnd])) {
    expandedEnd += 1;
  }
  return expandedEnd;
}

function isAttachedQuoteOrPunctuation(character: string) {
  return /["'“”‘’.,!?;:)]/.test(character);
}

function buildSearchIndex(input: string) {
  let value = "";
  const positions: number[] = [];
  let pendingSpaceIndex: number | null = null;

  for (let index = 0; index < input.length; index += 1) {
    const character = input[index];
    const normalized = character.normalize("NFKD").toLowerCase();

    if (/[a-z0-9]/.test(normalized)) {
      if (pendingSpaceIndex !== null && value) {
        value += " ";
        positions.push(pendingSpaceIndex);
      }
      value += normalized;
      positions.push(index);
      pendingSpaceIndex = null;
      continue;
    }

    if (value) {
      pendingSpaceIndex ??= index;
    }
  }

  return { value, positions };
}

function Avatar({ role }: { role: Message["role"] }) {
  const isAssistant = role === "assistant";

  return (
    <span
      aria-label={isAssistant ? "Assistant" : "You"}
      className={isAssistant ? "avatar assistant" : "avatar user"}
    >
      {isAssistant ? <Sparkles size={20} /> : <UserRound size={21} />}
    </span>
  );
}
