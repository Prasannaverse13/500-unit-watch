import Storage from "expo-sqlite/kv-store";

/** Phone: expo-sqlite's synchronous key-value store. (kv.web.ts is used on web.) */
export const kv = {
  get: (k: string) => Storage.getItemSync(k),
  set: (k: string, v: string) => Storage.setItemSync(k, v),
};
