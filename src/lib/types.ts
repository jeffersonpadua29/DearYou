export type Memory = {
  caption: string;
  date?: string;
  detail?: string;
  imagePath?: string;
  imageUrl?: string;
};

export type Appreciation = {
  title: string;
  message: string;
};

export type Wish = {
  title: string;
  message: string;
};

export type ExperienceContent = {
  recipientName: string;
  nickname: string;
  openingMessage: string;
  introduction: string;
  memoriesNote: string;
  memories: Memory[];
  appreciations: Appreciation[];
  letter: string;
  letterImagePath: string;
  letterImageUrl?: string;
  musicPath: string;
  musicUrl?: string;
  ambiencePath?: string;
  ambienceUrl?: string;
  openingStyle?: "envelope" | "bookplate";
  closingStyle?: "nightfall" | "postscript";
  signature: string;
  wishes: Wish[];
  closing: string;
  secretLabel: string;
  secretMessage: string;
  spotifyUrl: string;
  spotifyNote: string;
  chapters: Record<string, boolean>;
  chapterOrder: string[];
  theme: {
    pine: string;
    wine: string;
    gold: string;
    paper: string;
  };
};

export type Reply = {
  id: string;
  message: string;
  created_at: string;
  sender_name: string | null;
};

export type ExperienceRecord = {
  id: string;
  creator_id: string;
  recipient_name: string;
  status: "draft" | "published" | "archived";
  content: ExperienceContent;
  scheduled_at: string | null;
  timezone: string;
  share_token_hash: string | null;
  opened_at: string | null;
  created_at: string;
  replies?: Reply[];
};

export const DEFAULT_CONTENT: ExperienceContent = {
  recipientName: "",
  nickname: "",
  openingMessage: "Of all the people who became part of my 2026, I'm glad you were one of them.\n\nAnd before this year ends, there's something I'd like you to know.",
  introduction: "I made this little thing because the year went by quickly, and I didn't want to let it end without telling you how much it meant to have you in it.",
  memoriesNote: "Maybe these were ordinary moments back then, but looking back, they became some of my favorite parts of this year.",
  memories: [],
  appreciations: [],
  letter: "",
  letterImagePath: "",
  musicPath: "",
  ambiencePath: "",
  openingStyle: "envelope",
  closingStyle: "nightfall",
  signature: "With love,",
  wishes: [],
  closing: "I don't know exactly what next year will bring, or how much life will change for all of us.\n\nBut I'm grateful that, out of all the years we could have existed in, I got to share this one with you.\n\nMerry Christmas, and thank you for being part of my life.",
  secretLabel: "",
  secretMessage: "",
  spotifyUrl: "",
  spotifyNote: "",
  chapters: {
    memories: true,
    appreciations: true,
    letter: true,
    wishes: true,
    closing: true,
  },
  chapterOrder: ["introduction", "memories", "appreciations", "letter", "wishes", "closing"],
  theme: { pine: "#14251d", wine: "#762f39", gold: "#c4a66a", paper: "#f0e9d8" },
};

export const EXPERIENCE_SELECT =
  "id, creator_id, recipient_name, status, content, scheduled_at, timezone, share_token_hash, opened_at, created_at";
