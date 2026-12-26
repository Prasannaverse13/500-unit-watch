import * as Notifications from "expo-notifications";

import { addDays, today } from "./dates";
import type { Trap } from "./traps";
import type { Lang, Prefs } from "./types";
import { pick } from "./tr";

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

/**
 * Local reminders, scheduled on the phone itself (no server, works in Expo Go).
 * Each trap gets one reminder at the chosen hour, N days before the money would be lost
 * (or tomorrow if that is already past). Rescheduled whenever the bills change.
 */
export async function scheduleReminders(traps: Trap[], lang: Lang, prefs?: Prefs) {
  const hour = prefs?.reminderHour ?? 9;
  const before = prefs?.daysBefore ?? 1;
  const perm = await Notifications.getPermissionsAsync();
  const granted = perm.granted || (perm.canAskAgain && (await Notifications.requestPermissionsAsync()).granted);
  if (!granted) return 0;

  await Notifications.cancelAllScheduledNotificationsAsync();
  let n = 0;
  const wanted = traps.filter((x) => prefs?.kinds?.[x.kind] !== false && (x.saving > 0 || x.severity === "high"));
  for (const t of wanted.slice(0, 20)) {
    const when = new Date(`${addDays(today(), Math.max(1, t.days - before))}T${String(hour).padStart(2, "0")}:00:00`);
    await Notifications.scheduleNotificationAsync({
      content: { title: pick(t.title, lang), body: pick(t.action, lang), data: { trap: t.id } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when },
    });
    n++;
  }
  return n;
}
