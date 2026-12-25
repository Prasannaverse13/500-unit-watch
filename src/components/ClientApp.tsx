"use client";

import dynamic from "next/dynamic";

// The app keeps the household's readings in localStorage, so it renders in
// the browser only; the server sends the black shell.
const App = dynamic(() => import("./App"), { ssr: false, loading: () => <main className="shell" /> });

export default function ClientApp() {
  return <App />;
}
