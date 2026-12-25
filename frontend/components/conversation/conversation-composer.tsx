import type { FormEvent, KeyboardEvent } from "react";
import { useEffect, useRef } from "react";
import { Loader2, Send } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { FlowState } from "@/lib/types";

const statePlaceholder: Record<FlowState, string> = {
  starting: "Starting",
  thought: "Thought",
  situation: "Situation",
  emotion: "Emotion",
  thinking_trap: "Thinking trap",
  reframing: "Reframing",
  completed: "Completed",
};

// Input row for the reflection conversation.
export function ConversationComposer({
  disabled,
  draftMessage,
  flowState,
  isLoading,
  showStagePrompt,
  onChange,
  onSubmit,
}: {
  disabled: boolean;
  draftMessage: string;
  flowState: FlowState;
  isLoading: boolean;
  showStagePrompt: boolean;
  onChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const shouldRestoreFocusRef = useRef(false);
  const didFocusWhenReadyRef = useRef(false);

  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = "auto";
    textarea.style.height = `${textarea.scrollHeight}px`;
  }, [draftMessage]);

  useEffect(() => {
    if (disabled) return;
    if (!shouldRestoreFocusRef.current && didFocusWhenReadyRef.current) return;

    window.requestAnimationFrame(() => {
      textareaRef.current?.focus();
      shouldRestoreFocusRef.current = false;
      didFocusWhenReadyRef.current = true;
    });
  }, [disabled]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    shouldRestoreFocusRef.current = true;
    onSubmit(event);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) {
      return;
    }

    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  }

  return (
    <form className="composer" onSubmit={handleSubmit}>
      <textarea
        aria-label="Type your message"
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={showStagePrompt ? statePlaceholder[flowState] : ""}
        ref={textareaRef}
        rows={1}
        value={draftMessage}
      />
      <Button
        aria-label="Send message"
        className="composer-send"
        disabled={disabled}
        size="icon"
        type="submit"
      >
        {isLoading ? <Loader2 className="conversation-spin" size={18} /> : <Send size={20} />}
      </Button>
    </form>
  );
}
