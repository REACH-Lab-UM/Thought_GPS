import type { Message, ProgressSignal } from "@/lib/types";

import { applyProgressThemes } from "./progressSignals";

export const demoTourMessages: Message[] = [
  {
    id: "tour-demo-assistant-1",
    role: "assistant",
    time: "Example",
    segments: [
      {
        text: "When the wait feels stressful, what does your mind start saying about it?",
      },
    ],
  },
  {
    id: "tour-demo-user-1",
    role: "user",
    time: "Example",
    segments: [
      {
        text: "I keep thinking my friend is ignoring me.",
      },
    ],
  },
  {
    id: "tour-demo-assistant-2",
    role: "assistant",
    time: "Example",
    segments: [
      {
        text: "That worry sounds painful. What do you know for sure, and what might still be unclear?",
      },
    ],
  },
  {
    id: "tour-demo-user-2",
    role: "user",
    time: "Example",
    segments: [
      {
        text: "I know she has not replied yet, but I do not know why. She might just be busy.",
      },
    ],
  },
  {
    id: "tour-demo-assistant-3",
    role: "assistant",
    time: "Example",
    segments: [
      {
        text: "That gives you a little more room. What would you like to do next?",
      },
    ],
  },
  {
    id: "tour-demo-user-3",
    role: "user",
    time: "Example",
    segments: [
      {
        text: "I want to wait before sending another text.",
      },
    ],
  },
];

const baseDemoSignals: ProgressSignal[] = [
  {
    id: 1,
    cardId: "awareness",
    indicator: "awareness",
    title: "Notice the Thought",
    therapyTerm: "Awareness",
    stage: "Thought noticed",
    description: "You name the thought or worry that is showing up for you.",
    badge: "+2",
    planet: "/planet-pictures/blue/1.png",
    excerpt: "I keep thinking my friend is ignoring me",
    reason: "You name the worry that is showing up, so it becomes easier to look at.",
    status: "new",
    present: true,
    highlights: [
      {
        id: "tour-demo-awareness-1",
        messageId: "tour-demo-user-1",
        excerpt: "I keep thinking my friend is ignoring me",
        color: {
          background: "rgb(148 203 236 / 22%)",
          hover: "rgb(148 203 236 / 32%)",
          active: "rgb(148 203 236 / 40%)",
          border: "rgb(70 137 180 / 36%)",
          underline: "rgb(42 105 150 / 46%)",
        },
        confidence: 0.91,
        rationale: "You name the main worry clearly.",
        createdAt: new Date(0).toISOString(),
      },
      {
        id: "tour-demo-awareness-2",
        messageId: "tour-demo-user-2",
        excerpt: "I do not know why",
        color: {
          background: "rgb(148 203 236 / 22%)",
          hover: "rgb(148 203 236 / 32%)",
          active: "rgb(148 203 236 / 40%)",
          border: "rgb(70 137 180 / 36%)",
          underline: "rgb(42 105 150 / 46%)",
        },
        confidence: 0.88,
        rationale: "You notice there is still uncertainty in the situation.",
        createdAt: new Date(0).toISOString(),
      },
    ],
  },
  {
    id: 2,
    cardId: "bias_recognition",
    indicator: "bias_recognition",
    title: "See a Pattern",
    therapyTerm: "Bias Recognition",
    stage: "Thought examined",
    description: "You start to notice that a thought may be a pattern, not a fact.",
    badge: undefined,
    planet: "/planet-pictures/purple/1.png",
    excerpt: "You're still working on this!",
    reason: "This category will light up when you notice a thought may be a pattern, not the full truth.",
    status: "new",
    present: false,
    highlights: [],
  },
  {
    id: 3,
    cardId: "evidence_integration",
    indicator: "evidence_integration",
    title: "Check the Facts",
    therapyTerm: "Evidence Integration",
    stage: "Evidence weighed",
    description: "You look at what supports the thought and what might not fully fit.",
    badge: "+1",
    planet: "/planet-pictures/yellow/1.png",
    excerpt: "She might just be busy",
    reason: "You add another possible explanation that fits the situation.",
    status: "new",
    present: true,
    highlights: [
      {
        id: "tour-demo-evidence-1",
        messageId: "tour-demo-user-2",
        excerpt: "She might just be busy",
        color: {
          background: "rgb(230 159 0 / 20%)",
          hover: "rgb(230 159 0 / 30%)",
          active: "rgb(230 159 0 / 38%)",
          border: "rgb(170 105 0 / 34%)",
          underline: "rgb(126 78 0 / 42%)",
        },
        confidence: 0.86,
        rationale: "You bring in a fact-friendly alternative to the first worry.",
        createdAt: new Date(0).toISOString(),
      },
    ],
  },
  {
    id: 4,
    cardId: "reframing",
    indicator: "reframing",
    title: "Find a Balanced View",
    therapyTerm: "Reframing",
    stage: "New thought formed",
    description: "You try a more balanced thought that feels believable, not forced.",
    badge: undefined,
    planet: "/planet-pictures/rose/1.png",
    excerpt: "You're still working on this!",
    reason: "This category will light up when you try a more balanced thought.",
    status: "new",
    present: false,
    highlights: [],
  },
  {
    id: 5,
    cardId: "agency",
    indicator: "agency",
    title: "Choose My Next Step",
    therapyTerm: "Agency",
    stage: "Mastery noticed",
    description: "You show that you can work with the thought in your own way.",
    badge: "+1",
    planet: "/planet-pictures/green/1.png",
    excerpt: "I want to wait before sending another text",
    reason: "You name a next step you can choose instead of reacting right away.",
    status: "new",
    present: true,
    highlights: [
      {
        id: "tour-demo-agency-1",
        messageId: "tour-demo-user-3",
        excerpt: "I want to wait before sending another text",
        color: {
          background: "rgb(51 117 56 / 14%)",
          hover: "rgb(51 117 56 / 22%)",
          active: "rgb(51 117 56 / 28%)",
          border: "rgb(51 117 56 / 34%)",
          underline: "rgb(51 117 56 / 46%)",
        },
        confidence: 0.89,
        rationale: "You describe a response that gives you more room to choose.",
        createdAt: new Date(0).toISOString(),
      },
    ],
  },
];

export const demoTourSignals = applyProgressThemes(baseDemoSignals);
