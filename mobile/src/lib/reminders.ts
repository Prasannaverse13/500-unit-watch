import * as Notifications from "expo-notifications";

import { addDays, today } from "./dates";
import type { Trap } from "./traps";
import type { Lang } from "./types";

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

/**
 * Local reminders, scheduled on the phone itself (no server, works in Expo Go).
 * Each trap gets one reminder at 9 am, a day before the money would be lost
 * (or tomorrow if that is already past). Rescheduled whenever the bills change.
 */
export async function scheduleReminders(traps: Trap[], lang: Lang) {
  const perm = await Notifications.getPermissionsAsync();
  const granted = perm.granted || (perm.canAskAgain && (await Notifications.requestPermissionsAsync()).granted);
  if (!granted) return 0;

  await Notifications.cancelAllScheduledNotificationsAsync();
  let n = 0;
  for (const t of traps.filter((x) => x.saving > 0 || x.severity === "high").slice(0, 20)) {
    const when = new Date(`${addDays(today(), Math.max(1, t.days - 1))}T09:00:00`);
    await Notifications.scheduleNotificationAsync({
      content: { title: t.title[lang], body: t.action[lang], data: { trap: t.id } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when },
    });
    n++;
  }
  return n;
}
