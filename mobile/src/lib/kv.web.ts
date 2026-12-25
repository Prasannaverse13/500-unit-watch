/** Web: the browser's localStorage (expo-sqlite needs extra wasm setup on web). */
export const kv = {
  get: (k: string) => (typeof localStorage === "undefined" ? null : localStorage.getItem(k)),
  set: (k: string, v: string) => {
    if (typeof localStorage !== "undefined") localStorage.setItem(k, v);
  },
};
