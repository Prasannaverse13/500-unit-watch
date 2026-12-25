import type { Bill, BillCycle, Category } from "./types";

/**
 * Common Tamil Nadu household bills and subscriptions for the onboarding
 * picker. Prices are typical list prices, marked "check the amount" until the
 * family confirms them (needsReview). Cancel steps are where to look in each
 * app; services change their menus, so the guide also says "search Help".
 */
export type CatalogItem = {
  key: string;
  name: string;
  category: Category;
  amount: number;
  cycle: BillCycle;
  subscription: boolean;
  cancel?: { ta: string[]; en: string[] };
};

const appCancel = (app: string, path: string, pathTa: string) => ({
  en: [`Open the ${app} app or website and sign in.`, `Go to ${path}.`, "Tap Cancel and confirm. Note the date access ends.", "Come back here and tap “I cancelled it”."],
  ta: [`${app} ஆப் அல்லது இணையதளத்தைத் திறந்து உள்நுழையுங்கள்.`, `${pathTa} செல்லுங்கள்.`, "ரத்து (Cancel) அழுத்தி உறுதி செய்யுங்கள். எந்தத் தேதி வரை பயன்படுத்தலாம் என்று பாருங்கள்.", "இங்கே வந்து “ரத்து செய்துவிட்டேன்” அழுத்துங்கள்."],
});

const appStoreCancel = {
  en: ["On iPhone open Settings → your name → Subscriptions.", "Pick the subscription.", "Tap Cancel Subscription and confirm.", "Come back here and tap “I cancelled it”."],
  ta: ["iPhone-இல் Settings → உங்கள் பெயர் → Subscriptions திறங்கள்.", "சந்தாவைத் தேர்ந்தெடுங்கள்.", "Cancel Subscription அழுத்தி உறுதி செய்யுங்கள்.", "இங்கே வந்து “ரத்து செய்துவிட்டேன்” அழுத்துங்கள்."],
};

export const CATALOG: CatalogItem[] = [
  { key: "tneb", name: "TNEB Electricity", category: "electricity", amount: 1500, cycle: "bimonthly", subscription: false },
  { key: "jio", name: "Jio", category: "mobile", amount: 349, cycle: "monthly", subscription: false },
  { key: "airtel", name: "Airtel", category: "mobile", amount: 379, cycle: "monthly", subscription: false },
  { key: "act", name: "ACT Fibernet", category: "broadband", amount: 999, cycle: "monthly", subscription: false },
  { key: "dth", name: "Tata Play", category: "dth", amount: 350, cycle: "monthly", subscription: false },
  { key: "card", name: "Credit Card", category: "credit_card", amount: 5000, cycle: "monthly", subscription: false },
  { key: "lic", name: "LIC Premium", category: "insurance", amount: 12000, cycle: "yearly", subscription: false },
  { key: "gas", name: "Indane Gas", category: "gas", amount: 920, cycle: "monthly", subscription: false },
  { key: "netflix", name: "Netflix", category: "ott", amount: 649, cycle: "monthly", subscription: true, cancel: appCancel("Netflix", "Account → Membership → Cancel membership", "Account → Membership → Cancel membership") },
  { key: "hotstar", name: "JioHotstar", category: "ott", amount: 1499, cycle: "yearly", subscription: true, cancel: appCancel("JioHotstar", "My Space → Subscription → Cancel auto-renew", "My Space → Subscription → Cancel auto-renew") },
  { key: "prime", name: "Amazon Prime", category: "ott", amount: 299, cycle: "monthly", subscription: true, cancel: appCancel("Amazon", "Your Account → Prime → Manage membership → End membership", "Your Account → Prime → Manage membership → End membership") },
  { key: "zee5", name: "ZEE5", category: "ott", amount: 699, cycle: "yearly", subscription: true, cancel: appCancel("ZEE5", "Profile → My Subscription → Cancel renewal", "Profile → My Subscription → Cancel renewal") },
  { key: "spotify", name: "Spotify", category: "music", amount: 119, cycle: "monthly", subscription: true, cancel: appCancel("Spotify (website)", "Account → Manage your plan → Cancel Premium", "Account → Manage your plan → Cancel Premium") },
  { key: "ytp", name: "YouTube Premium", category: "music", amount: 149, cycle: "monthly", subscription: true, cancel: appCancel("YouTube", "Profile → Purchases and memberships → Manage → Deactivate", "Profile → Purchases and memberships → Manage → Deactivate") },
];

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Cancel steps for a bill: the matching service, else the App Store route, else a generic guide. */
export function cancelSteps(bill: Pick<Bill, "name">) {
  const n = norm(bill.name);
  const hit = CATALOG.find((c) => c.cancel && (n.includes(norm(c.name)) || norm(c.name).includes(n) || n.includes(c.key)));
  if (hit?.cancel) return { source: hit.name, steps: hit.cancel };
  if (/apple|icloud|appstore/.test(n)) return { source: "App Store", steps: appStoreCancel };
  return {
    source: null,
    steps: {
      en: [
        `Open the ${bill.name} app or website and sign in.`,
        "Look under Account, Profile, Membership or Subscription.",
        "If it was bought through the App Store: iPhone Settings → your name → Subscriptions.",
        "Turn off auto-renew or tap Cancel, then come back here.",
      ],
      ta: [
        `${bill.name} ஆப் அல்லது இணையதளத்தைத் திறந்து உள்நுழையுங்கள்.`,
        "Account, Profile, Membership அல்லது Subscription பகுதியில் பாருங்கள்.",
        "App Store மூலம் வாங்கியிருந்தால்: iPhone Settings → உங்கள் பெயர் → Subscriptions.",
        "Auto-renew-ஐ நிறுத்துங்கள் அல்லது Cancel அழுத்துங்கள், பிறகு இங்கே வாருங்கள்.",
      ],
    },
  };
}
