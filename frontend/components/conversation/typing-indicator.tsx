import { Sparkles } from "lucide-react";

// Assistant-side loading bubble shown while the backend is preparing a response.
export function TypingIndicator() {
  return (
    <article
      aria-label="Assistant is thinking"
      aria-live="polite"
      className="message-row assistant typing-row"
    >
      <span className="avatar assistant">
        <Sparkles size={20} />
      </span>
      <div className="message-bubble typing-bubble">
        <span className="typing-dots" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
      </div>
    </article>
  );
}
