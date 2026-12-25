import { NativeTabs } from "expo-router/native-tabs";

import { t } from "@/lib/i18n";
import { useHome } from "@/lib/store";
import { C } from "@/ui/theme";

export default function TabsLayout() {
  const { lang } = useHome();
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
      <NativeTabs.Trigger name="settings">
        <NativeTabs.Trigger.Icon sf="gearshape" md="settings" />
        <NativeTabs.Trigger.Label>{t(lang, "settings")}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
