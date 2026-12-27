import type { ChatbotMessage } from "../../../shared/types";

export type { ChatbotMessage };

export type ChatbotState = {
  isOpen: boolean;
  interviewQuestion: string;
  interviewQuestionFull: string;
  /** System design: they typed the problem themselves, so Hobbs builds on it. */
  ownQuestion?: boolean;
  messages: ChatbotMessage[];
  isThinking: boolean;
  isListening: boolean;
  isTranscribing: boolean;
  error?: string;
  /** Hands-free conversation mode: the mic stays open and turns are detected automatically. */
  conversationOn?: boolean;
  conversationMuted?: boolean;
  conversationPhase?: ConversationPhase;
};

export type ConversationPhase =
  | "listening"
  | "hearing"
  | "transcribing"
  | "thinking"
  | "speaking"
  | "muted"
  | "paused";
