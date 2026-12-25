import type { Goal, ProgressSignal, SummaryItem } from "@/lib/types";

export const mockGoal: Goal = {
  id: "mock-goal",
  text: "I want to feel less anxious while preparing for my CPT status check.",
  version_number: 2,
  is_current: true,
  created_at: "2026-05-15T00:00:00.000Z",
  last_updated_at: "2026-05-15T00:00:00.000Z",
};

export const progressSignals: ProgressSignal[] = [
  {
    id: 1,
    cardId: "awareness",
    title: "Notice the Thought",
    therapyTerm: "Awareness",
    stage: "New",
    description: "You name the thought or worry that is showing up for you.",
    badge: "New",
    planet: "/planet-pictures/blue/1.png",
    excerpt:
      "I'd probably tell them it's normal to feel nervous and that people are there to listen, not to judge.",
    reason:
      "You began to adopt a more balanced and realistic perspective about others' intentions, reducing self-judgment.",
    status: "new",
    highlights: [],
  },
  {
    id: 2,
    cardId: "bias_recognition",
    title: "See a Pattern",
    therapyTerm: "Bias Recognition",
    stage: "Reframe identified",
    description: "You start to notice that a thought may be a pattern, not a fact.",
    planet: "/planet-pictures/purple/1.png",
    excerpt:
      "It means I'll look stupid or that people will think I'm not good enough.",
    reason:
      "The concern moves from a broad feeling into a specific belief that can be examined.",
    status: "new",
    highlights: [],
  },
  {
    id: 3,
    cardId: "evidence_integration",
    title: "Check the Facts",
    therapyTerm: "Evidence Integration",
    stage: "Belief clarified",
    description: "You look at what supports the thought and what might not fully fit.",
    planet: "/planet-pictures/yellow/1.png",
    excerpt:
      "People are there to listen, not to judge.",
    reason:
      "The response adds a more balanced interpretation of other people's intentions.",
    status: "new",
    highlights: [],
  },
  {
    id: 4,
    cardId: "reframing",
    title: "Find a Balanced View",
    therapyTerm: "Reframing",
    stage: "Next step named",
    description: "You try a more balanced thought that feels believable, not forced.",
    planet: "/planet-pictures/rose/1.png",
    excerpt:
      "I'd probably tell them it's normal to feel nervous.",
    reason:
      "The user can offer a compassionate response, which is a useful basis for self-talk.",
    status: "new",
    highlights: [],
  },
];

export const summaryItems: SummaryItem[] = [
  {
    id: 1,
    title: "Notice the Thought",
    therapyTerm: "Awareness",
    stage: "Thought noticed",
    planet: "/planet-pictures/blue/1.png",
    description:
      "You identified the anxious thought pattern that shows up around speaking in groups.",
  },
  {
    id: 2,
    title: "See a Pattern",
    therapyTerm: "Bias Recognition",
    stage: "Belief clarified",
    planet: "/planet-pictures/purple/1.png",
    description:
      "You made the concern more specific by naming the belief underneath the nervousness.",
  },
  {
    id: 3,
    title: "Check the Facts",
    therapyTerm: "Evidence Integration",
    stage: "Perspective expanded",
    planet: "/planet-pictures/yellow/1.png",
    description:
      "You brought in a more balanced interpretation of what other people may be thinking.",
  },
  {
    id: 4,
    title: "Find a Balanced View",
    therapyTerm: "Reframing",
    stage: "Supportive response formed",
    planet: "/planet-pictures/rose/1.png",
    description:
      "You generated language that was more compassionate and realistic than the original thought.",
  },
  {
    id: 5,
    title: "Choose My Next Step",
    therapyTerm: "Agency",
    stage: "Next step named",
    planet: "/planet-pictures/green/1.png",
    description:
      "You connected the reflection back to a goal you can continue reviewing over time.",
  },
];
