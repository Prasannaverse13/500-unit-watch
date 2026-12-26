import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Kaval · Privacy policy",
  description: "How Kaval handles your bills, meter photos and WhatsApp messages.",
};

const wrap = { maxWidth: 720, margin: "0 auto", padding: "48px 20px 80px", lineHeight: 1.6, color: "#e8e8e8" } as const;
const h2 = { fontSize: 20, fontWeight: 500, marginTop: 32 } as const;

export default function Privacy() {
  return (
    <main style={wrap}>
      <p style={{ fontFamily: "var(--font-mono)", fontSize: 12, letterSpacing: 2, textTransform: "uppercase", color: "#9a9a9a" }}>Kaval · காவல்</p>
      <h1 style={{ fontSize: 32, fontWeight: 300 }}>Privacy policy</h1>
      <p>Last updated: 26 December 2026</p>
      <p>
        Kaval is a household app that helps families in India avoid bill traps: the 500-unit electricity tariff cliff, late fees, and
        unused or renewing subscriptions. It sends alerts in Tamil and English, including on WhatsApp.
      </p>

      <h2 style={h2}>What we collect</h2>
      <ul>
        <li>Bills and subscriptions you add (name, amount, due date), your meter readings and settings. These stay on your phone unless you turn on <b>Connect WhatsApp</b> (see below).</li>
        <li>Photos, voice recordings and questions you send to be read or answered. They are processed and not stored by us.</li>
        <li>Family members&apos; names and WhatsApp numbers you add, kept on your phone and used only to send the alerts you ask for.</li>
        <li>Messages you send to the Kaval WhatsApp number (text or photos), used to reply to you and, if your number joined a household, to add the bill to that household&apos;s app.</li>
      </ul>

      <h2 style={h2}>How it is processed</h2>
      <p>
        To read bills and meter photos, transcribe speech, answer questions and create voice notes, Kaval sends that content to Sarvam AI.
        WhatsApp messages are delivered through Meta&apos;s WhatsApp Business Platform. Our server runs on Vercel. We do not sell your data,
        show ads, or use it for anything other than running Kaval.
      </p>

      <h2 style={h2}>What we keep</h2>
      <p>
        Kaval has no user accounts. By default your data lives only in the app on your device. If you tap <b>Connect WhatsApp</b> in the
        app, our server keeps a copy of your bills, meter readings, family names and numbers, and the WhatsApp numbers that joined, so it can
        send alerts while the app is closed and pass bills sent on WhatsApp back to the app. Bills read from WhatsApp photos wait on the
        server until your app picks them up. Our server also keeps short technical logs for troubleshooting.
      </p>

      <h2 id="delete" style={h2}>Deleting your data</h2>
      <p>
        In the app, <b>Me → Family → Disconnect</b> deletes everything our server holds for your household. <b>Me → Reset the app</b> erases everything on your phone and disconnects too. To stop WhatsApp alerts, disconnect, or block the Kaval number in WhatsApp. To ask us to remove anything else, open an issue at{" "}
        <a style={{ color: "#FFF313" }} href="https://github.com/Prasannaverse13/500-unit-watch/issues">
          github.com/Prasannaverse13/500-unit-watch
        </a>{" "}
        and we will act on it within 7 days.
      </p>

      <h2 style={h2}>Contact</h2>
      <p>
        Questions about this policy:{" "}
        <a style={{ color: "#FFF313" }} href="https://github.com/Prasannaverse13/500-unit-watch/issues">
          github.com/Prasannaverse13/500-unit-watch/issues
        </a>
      </p>
    </main>
  );
}
