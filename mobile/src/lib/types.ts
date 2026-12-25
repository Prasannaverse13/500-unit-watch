import type { Cycle } from "./forecast";

export type Lang = "ta" | "en";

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
  source: "photo" | "voice" | "typed" | "sample";
};

export type Home = {
  bills: Bill[];
  /** electricity meter cycle for the 500-unit cliff */
  meter: Cycle | null;
  appliances: string[];
  whatsapp: string; // E.164 without "whatsapp:", e.g. +919876543210
  lang: Lang;
  /** trap ids already sent to WhatsApp, with the date sent, so we never spam */
  notified: Record<string, string>;
};
