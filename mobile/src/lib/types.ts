import type { Cycle } from "./forecast";
import type { Lang } from "./langs";

export type { Lang } from "./langs";

export type Category =
  | "electricity"
  | "mobile"
  | "broadband"
  | "dth"
  | "ott"
  | "music"
  | "insurance"
  | "emi"
  | "credit_card"
  | "gas"
  | "water"
  | "rent"
  | "school"
  | "other";

export type BillCycle = "monthly" | "bimonthly" | "quarterly" | "yearly";

export type BillPayment = { date: string; amount: number };

export type Bill = {
  id: string;
  name: string;
  category: Category;
  /** true for things that renew on their own (Netflix, Hotstar, gym); false for bills you get and pay */
  subscription: boolean;
  amount: number;
  cycle: BillCycle;
  /** next due date or renewal date, YYYY-MM-DD */
  nextDue: string;
  autoRenew: boolean;
  /** late fee in rupees if paid after the due date (bills only) */
  lateFee?: number;
  /** YYYY-MM-DD of the last time the family actually used it (subscriptions) */
  lastUsed?: string;
  /** free trial that turns into a paid plan on nextDue */
  trial?: boolean;
  /** amounts paid before, newest last; used to spot price increases */
  history: BillPayment[];
  /** paid for the current cycle */
  paid: boolean;
  source: "photo" | "voice" | "typed" | "sample" | "onboarding" | "whatsapp";
  /** added from the onboarding picker with a typical price: ask the family to check it */
  needsReview?: boolean;
};

/** A one-off payment (restaurant, shop, fuel): kept apart from bills, never due again. */
export type Spend = { id: string; name: string; amount: number; date: string; source: "whatsapp" | "typed" };

export type Member = { id: string; name: string; whatsapp: string; lang: Lang; relation: "self" | "parent" | "family" };

/** What the family did about a trap. Done traps count toward "saved with Kaval". */
export type TrapStatus = { status: "done" | "snoozed"; at: string; until?: string };

export type Win = { id: string; date: string; amount: number; title: { ta: string; en: string } };

export type ChatMsg = { role: "user" | "kaval"; text: string; ts: number; voice?: boolean };

export type Prefs = {
  reminderHour: number;
  daysBefore: number;
  /** trap kinds the family wants reminders for */
  kinds: Record<string, boolean>;
  /** send WhatsApp to family members automatically when a high trap appears */
  autoWhatsapp: boolean;
};

/** "Connect WhatsApp": this phone's key on the Kaval server, and who has joined. */
export type SyncState = {
  id: string;
  secret: string;
  /** the code a WhatsApp number sends ("KAVAL ABC234") to join */
  code?: string;
  /** the Kaval WhatsApp number, digits only */
  kaval?: string;
  /** joined WhatsApp numbers, digits only */
  phones: string[];
  /** WhatsApp photos already saved here, so the server can drop them */
  seen: string[];
  last?: string;
};

export type Home = {
  onboarded: boolean;
  profile: { name: string; mode: "self" | "parents" | "both" };
  members: Member[];
  trapState: Record<string, TrapStatus>;
  wins: Win[];
  prefs: Prefs;
  chat: ChatMsg[];
  bills: Bill[];
  /** one-time receipts, newest last */
  spends: Spend[];
  /** electricity meter cycle for the 500-unit cliff */
  meter: Cycle | null;
  appliances: string[];
  whatsapp: string; // E.164 without "whatsapp:", e.g. +919876543210
  lang: Lang;
  /** trap ids already sent to WhatsApp, with the date sent, so we never spam */
  notified: Record<string, string>;
  /** set once the family taps "Connect WhatsApp" */
  sync?: SyncState;
};
