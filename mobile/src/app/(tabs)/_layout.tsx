import { Redirect } from "expo-router";
import { NativeTabs } from "expo-router/native-tabs";
import { useMemo } from "react";
import { Platform } from "react-native";

import { t } from "@/lib/i18n";
import { useHome } from "@/lib/store";
import { activeTraps } from "@/lib/traps";
import { L } from "@/ui/kit";
import { C } from "@/ui/theme";
import { WebTabs } from "@/ui/WebTabs";

export default function TabsLayout() {
  const home = useHome();
  const { lang } = home;
  const alerts = useMemo(() => activeTraps(home).filter((x) => x.severity === "high").length, [home]);

  if (!home.onboarded) return <Redirect href="/onboarding" />;

  if (Platform.OS === "web")
    return (
      <WebTabs
        tabs={[
          { name: "index", href: "/", label: t(lang, "home"), icon: "home" },
          { name: "bills", href: "/bills", label: t(lang, "bills"), icon: "bills" },
          { name: "alerts", href: "/alerts", label: L(lang, "எச்சரிக்கை", "Alerts"), icon: "alerts", badge: alerts },
          { name: "insights", href: "/insights", label: L(lang, "கணக்கு", "Insights"), icon: "insights" },
          { name: "settings", href: "/settings", label: L(lang, "நான்", "Me"), icon: "me" },
        ]}
      />
    );

  return (
    <NativeTabs tintColor={C.text} iconColor={C.faint} backgroundColor={C.bg}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Icon sf="shield.lefthalf.filled" md="shield" />
        <NativeTabs.Trigger.Label>{t(lang, "home")}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="bills">
        <NativeTabs.Trigger.Icon sf="list.bullet.rectangle" md="receipt_long" />
        <NativeTabs.Trigger.Label>{t(lang, "bills")}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="alerts">
        <NativeTabs.Trigger.Icon sf="bell.badge" md="notifications" />
        <NativeTabs.Trigger.Label>{L(lang, "எச்சரிக்கை", "Alerts")}</NativeTabs.Trigger.Label>
        {alerts > 0 ? <NativeTabs.Trigger.Badge>{String(alerts)}</NativeTabs.Trigger.Badge> : null}
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="insights">
        <NativeTabs.Trigger.Icon sf="chart.bar.xaxis" md="insights" />
        <NativeTabs.Trigger.Label>{L(lang, "கணக்கு", "Insights")}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="settings">
        <NativeTabs.Trigger.Icon sf="person.crop.circle" md="account_circle" />
        <NativeTabs.Trigger.Label>{L(lang, "நான்", "Me")}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
