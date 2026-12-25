"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ApiError, api, playBase64, toJpeg } from "@/lib/client";
import { forecast, type Cycle, type Reading } from "@/lib/forecast";
import { APPLIANCES, t, type Key, type Lang } from "@/lib/i18n";
import { offlinePlan, type Plan } from "@/lib/offlinePlan";
import { TN_DOMESTIC, cliffPenalty } from "@/lib/tariff";
import { useRecorder } from "@/lib/useRecorder";
import { DotGrid } from "./DotGrid";
import { CameraIcon, MicIcon, PlayIcon, StopIcon } from "./Icons";
import { UsageChart } from "./UsageChart";

type Saved = { cycle: Cycle; appliances: string[] };
const STORE = "500uw:v1";
const PENALTY = cliffPenalty();
const DAY = 86_400_000;
const isoDay = (d: Date) => d.toISOString().slice(0, 10);
const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");

function sampleHome(): Saved {
  const start = new Date(Date.now() - 41 * DAY);
  const at = (d: number) => new Date(start.getTime() + d * DAY).toISOString();
  const base = 18240;
  return {
    appliances: ["ac", "fridge", "pump", "fan", "tv", "geyser"],
    cycle: {
      startDate: isoDay(start),
      startReading: base,
      readings: [
        { date: at(12), value: base + 92, source: "photo" },
        { date: at(25), value: base + 190, source: "voice" },
        { date: at(35), value: base + 283, source: "photo" },
        { date: at(41), value: base + 345, source: "photo" },
      ],
    },
  };
}

export default function App() {
  // This component renders only in the browser (see ClientApp), so state can
  // start straight from localStorage.
  const [lang, setLang] = useState<Lang>(() => {
    const l = new URLSearchParams(location.search).get("lang") ?? localStorage.getItem(STORE + ":lang");
    return l === "ta" ? "ta" : "en";
  });
  const [saved, setSaved] = useState<Saved | null>(() => {
    try {
      // ?sample opens the sample household directly (handy for demos and judges).
      if (new URLSearchParams(location.search).has("sample")) return sampleHome();
      const raw = localStorage.getItem(STORE);
      return raw ? (JSON.parse(raw) as Saved) : null;
    } catch {
      return null;
    }
  });
  const [demo, setDemo] = useState(false);
  // Prism answers and plans are tied to the readings they were made for.
  const [prismState, setPrism] = useState<{ key: string; p: number; urgency: string | null } | null>(null);
  const [planState, setPlanState] = useState<{ key: string; plan: Plan } | null>(null);
  const [planBusy, setPlanBusy] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [speaking, setSpeaking] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const L = useCallback((k: Key, v?: Record<string, string | number>) => t(lang, k, v), [lang]);

  useEffect(() => {
    if (saved) localStorage.setItem(STORE, JSON.stringify(saved));
    else localStorage.removeItem(STORE);
  }, [saved]);

  useEffect(() => {
    localStorage.setItem(STORE + ":lang", lang);
    document.documentElement.lang = lang;
  }, [lang]);

  const f = useMemo(() => (saved ? forecast(saved.cycle) : null), [saved]);

  // Ask Prism again whenever the readings change.
  const readingsKey = saved ? JSON.stringify(saved.cycle) : "";
  const prism = prismState?.key === readingsKey ? prismState : null;
  const plan = planState?.key === readingsKey ? planState.plan : null;
  const setPlan = (p: Plan) => setPlanState({ key: readingsKey, plan: p });
  useEffect(() => {
    if (!saved) return;
    let live = true;
    const key = readingsKey;
    api
      .decide(saved.cycle, `appliances: ${saved.appliances.join(", ")}`)
      .then((r) => live && r.probability != null && setPrism({ key, p: r.probability, urgency: r.urgency }))
      .catch((e: ApiError) => live && e.code === "missing_key" && setDemo(true));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readingsKey]);

  const probability = prism?.p ?? f?.statProbability ?? 0;

  async function makePlan() {
    if (!saved || !f) return;
    setPlanBusy(true);
    try {
      const r = await api.plan(saved.cycle, saved.appliances, probability);
      setPlan(r.plan);
    } catch (e) {
      if ((e as ApiError).code === "missing_key") setDemo(true);
      else flash(L("errorGeneric"));
      setPlan(offlinePlan(f, saved.appliances));
    } finally {
      setPlanBusy(false);
    }
  }

  async function say(text: string, l: "ta-IN" | "en-IN", id: string) {
    setSpeaking(id);
    try {
      const r = await api.speak(text, l);
      await playBase64(r.audio, r.mime);
    } catch (e) {
      if ((e as ApiError).code === "missing_key") {
        setDemo(true);
        // Fall back to the browser voice so the demo still talks.
        const u = new SpeechSynthesisUtterance(text);
        u.lang = l;
        speechSynthesis.speak(u);
      } else flash(L("errorGeneric"));
    } finally {
      setTimeout(() => setSpeaking(null), 600);
    }
  }

  function flash(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  }

  function addReading(r: Reading) {
    setSaved((s) => (s ? { ...s, cycle: { ...s.cycle, readings: [...s.cycle.readings, r] } } : s));
    setSheet(false);
  }

  return (
    <main className="shell">
      <header className="topbar">
        <span className="topbar-brand">
          <span className="brand-dot" aria-hidden /> {L("brand")}
        </span>
        <div className="seg" role="group" aria-label="Language">
          <button aria-pressed={lang === "ta"} onClick={() => setLang("ta")}>
            தமிழ்
          </button>
          <button aria-pressed={lang === "en"} onClick={() => setLang("en")}>
            EN
          </button>
        </div>
      </header>

      {demo && <p className="banner">{L("demo")}</p>}

      {!saved || !f ? (
        <Setup L={L} lang={lang} onStart={setSaved} />
      ) : (
        <>
          <section className="proof" aria-labelledby="used-label">
            <p className="eyebrow" id="used-label">
              <span className="eyebrow-dot" aria-hidden />
              {L("usedLabel")} · {L("dayOf", { d: f.daysElapsed })}
            </p>
            <p className="stat">
              {Math.round(f.used)}
              <span className="stat-unit">/{TN_DOMESTIC.cliff}</span>
            </p>
            <DotGrid used={f.used} projected={f.projected} cliff={TN_DOMESTIC.cliff} label={L("limitTag", { penalty: Math.round(PENALTY) })} />
            <p className="proof-foot">
              {L("projected")}: <strong>{f.projected}</strong> {L("units")}
            </p>
          </section>

          <Statement
            L={L}
            lang={lang}
            p={probability}
            fromPrism={!!prism}
            crossed={f.alreadyCrossed}
            plan={plan}
            speaking={speaking}
            onSay={say}
            used={f.used}
            daysLeft={f.daysLeft}
          />

          <section className="metrics" aria-label="Summary">
            <Metric label={L("pace")} value={`${f.pace}`} unit={L("units")} />
            <Metric label={L("safeBudget")} value={`${f.safeDailyBudget}`} unit={L("units")} warn={f.pace > f.safeDailyBudget} />
            <Metric label={L("daysLeft")} value={`${f.daysLeft}`} />
            <Metric label={L("projectedBill")} value={inr(f.projectedBill.total)} />
          </section>

          <section className="panel">
            <UsageChart cycle={saved.cycle} f={f} cliff={TN_DOMESTIC.cliff} tag={L("limitTag", { penalty: Math.round(PENALTY) })} />
          </section>

          <section className="panel" aria-labelledby="plan-h">
            <h2 className="h2" id="plan-h">
              {L("plan")}
            </h2>
            <p className="muted">
              {f.projected > TN_DOMESTIC.cliff ? L("planSave", { n: Math.ceil(f.projected - TN_DOMESTIC.cliff) }) : L("planNone")}
            </p>
            {plan ? (
              <ol className="steps">
                {plan.steps.map((s, i) => (
                  <li key={i} className="step">
                    <span className="step-n">{String(i + 1).padStart(2, "0")}</span>
                    <span className="step-body">
                      <span className="step-ta" lang="ta">
                        {s.action_ta}
                      </span>
                      <span className="step-en">{s.action_en}</span>
                    </span>
                    <span className="step-save">
                      −{Math.round(s.units_saved)}
                      <small>{L("units")}</small>
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <button className="btn btn-ghost" onClick={makePlan} disabled={planBusy}>
                {planBusy ? L("thinking") : L("makePlan")}
              </button>
            )}
          </section>

          <Ask L={L} cycle={saved.cycle} onAnswer={(a, l) => say(a, l, "ask")} onDemo={() => setDemo(true)} flash={flash} />

          <section className="panel" aria-labelledby="hist-h">
            <h2 className="h2" id="hist-h">
              {L("history")}
            </h2>
            <ul className="rows">
              {[...saved.cycle.readings]
                .sort((a, b) => b.date.localeCompare(a.date))
                .map((r, i) => (
                  <li key={i} className="row">
                    <span>{new Date(r.date).toLocaleDateString(lang === "ta" ? "ta-IN" : "en-IN", { day: "numeric", month: "short" })}</span>
                    <span className="mono">{r.value.toLocaleString("en-IN")} kWh</span>
                    <span className="row-src">{r.source === "photo" ? "📷" : r.source === "voice" ? "🎙" : "⌨"}</span>
                  </li>
                ))}
              <li className="row row-base">
                <span>{L("billStart")} · {new Date(saved.cycle.startDate).toLocaleDateString(lang === "ta" ? "ta-IN" : "en-IN", { day: "numeric", month: "short" })}</span>
                <span className="mono">{saved.cycle.startReading.toLocaleString("en-IN")} kWh</span>
                <span />
              </li>
            </ul>
            <button className="link" onClick={() => confirm(L("reset") + "?") && setSaved(null)}>
              {L("reset")}
            </button>
          </section>

          <footer className="foot">
            <p>
              {L("source")}: {TN_DOMESTIC.source}. ₹{PENALTY} = bill at 501 − bill at 500.
            </p>
            <p className="mono">Sarvam Vision · Prism · Sarvam 105B · Bulbul · Saaras</p>
          </footer>

          <div className="dock">
            <button className="btn btn-primary btn-block" onClick={() => setSheet(true)}>
              + {L("addReading")}
            </button>
          </div>

          {sheet && <AddReading L={L} lastValue={saved.cycle.readings.at(-1)?.value ?? saved.cycle.startReading} onClose={() => setSheet(false)} onSave={addReading} onDemo={() => setDemo(true)} />}
        </>
      )}

      {toast && (
        <p className="toast" role="status">
          {toast}
        </p>
      )}
    </main>
  );
}

type LFn = (k: Key, v?: Record<string, string | number>) => string;

function Metric({ label, value, unit, warn }: { label: string; value: string; unit?: string; warn?: boolean }) {
  return (
    <div className={warn ? "metric metric-warn" : "metric"}>
      <span className="eyebrow">{label}</span>
      <span className="metric-v">
        {value}
        {unit && <small> {unit}</small>}
      </span>
    </div>
  );
}

function Statement(props: {
  L: LFn;
  lang: Lang;
  p: number;
  fromPrism: boolean;
  crossed: boolean;
  plan: Plan | null;
  speaking: string | null;
  used: number;
  daysLeft: number;
  onSay: (text: string, l: "ta-IN" | "en-IN", id: string) => void;
}) {
  const { L, p, crossed } = props;
  const pct = Math.round(p * 100);
  const level = crossed || p >= 0.6 ? "high" : p >= 0.3 ? "mid" : "low";
  const key: Key = crossed ? "crossed" : level === "high" ? "statementHigh" : level === "mid" ? "statementMid" : "statementLow";
  const vars = { p: pct, penalty: Math.round(PENALTY) };
  const ta = t("ta", key, vars);
  const en = t("en", key, vars);
  const spokenTa = props.plan?.alert_ta ?? `${ta} இதுவரை ${Math.round(props.used)} யூனிட், இன்னும் ${props.daysLeft} நாட்கள்.`;
  const spokenEn = props.plan?.alert_en ?? `${en} ${Math.round(props.used)} units used, ${props.daysLeft} days left.`;

  return (
    <section className={`statement statement-${level}`} aria-live="polite">
      <p className="eyebrow">
        <span className="eyebrow-dot" aria-hidden />
        {L("chance")} · {props.fromPrism ? L("prism") : L("local")}
      </p>
      <p className="statement-pct">{crossed ? "100" : pct}%</p>
      <p className="statement-text" lang={props.lang}>
        {props.lang === "ta" ? ta : en}
      </p>
      <div className="statement-actions">
        <button className="btn btn-dark" onClick={() => props.onSay(spokenTa, "ta-IN", "ta")} disabled={props.speaking === "ta"}>
          <PlayIcon /> {L("listen")}
        </button>
        <button className="btn btn-dark btn-quiet" onClick={() => props.onSay(spokenEn, "en-IN", "en")} disabled={props.speaking === "en"}>
          <PlayIcon /> {L("listenEn")}
        </button>
      </div>
    </section>
  );
}

function Setup({ L, lang, onStart }: { L: LFn; lang: Lang; onStart: (s: Saved) => void }) {
  const [today] = useState(() => isoDay(new Date()));
  const [date, setDate] = useState(() => isoDay(new Date(Date.now() - 20 * DAY)));
  const [reading, setReading] = useState("");
  const [apps, setApps] = useState<string[]>(["fridge", "fan", "tv"]);
  const valid = Number(reading) > 0 && date <= today;

  return (
    <section className="setup">
      <h1 className="display">{L("brand")}</h1>
      <p className="lead">{L("tagline", { penalty: Math.round(PENALTY) })}</p>

      <div className="panel">
        <h2 className="h2">{L("setupTitle")}</h2>
        <p className="muted">{L("setupHint")}</p>
        <label className="field">
          <span>{L("startDate")}</span>
          <input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label className="field">
          <span>{L("startReading")}</span>
          <input inputMode="numeric" placeholder="18240" value={reading} onChange={(e) => setReading(e.target.value.replace(/[^\d]/g, ""))} />
        </label>
        <fieldset className="chips">
          <legend>{L("appliances")}</legend>
          {APPLIANCES.map((a) => (
            <label key={a.id} className="chip">
              <input type="checkbox" checked={apps.includes(a.id)} onChange={(e) => setApps((x) => (e.target.checked ? [...x, a.id] : x.filter((y) => y !== a.id)))} />
              <span>{a[lang]}</span>
            </label>
          ))}
        </fieldset>
        <button
          className="btn btn-primary btn-block"
          disabled={!valid}
          onClick={() => onStart({ appliances: apps, cycle: { startDate: date, startReading: Number(reading), readings: [] } })}
        >
          {L("start")}
        </button>
      </div>
      <button className="btn btn-ghost btn-block" onClick={() => onStart(sampleHome())}>
        {L("sample")}
      </button>
    </section>
  );
}

function AddReading({ L, lastValue, onClose, onSave, onDemo }: { L: LFn; lastValue: number; onClose: () => void; onSave: (r: Reading) => void; onDemo: () => void }) {
  const [value, setValue] = useState("");
  const [source, setSource] = useState<Reading["source"]>("typed");
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const rec = useRecorder();
  const n = Number(value);
  const valid = n > 0;
  const suspicious = valid && (n < lastValue || n - lastValue > 2000);

  function fail(e: unknown) {
    const ae = e as ApiError;
    if (ae.code === "missing_key") onDemo();
    setErr(ae.message || L("errorGeneric"));
  }

  async function onPhoto(file?: File) {
    if (!file) return;
    setErr(null);
    setBusy("photo");
    try {
      const r = await api.readMeter(await toJpeg(file));
      setValue(String(Math.round(r.reading)));
      setSource("photo");
    } catch (e) {
      fail(e);
    } finally {
      setBusy(null);
    }
  }

  async function onVoice() {
    setErr(null);
    if (rec.recording) return rec.stop();
    try {
      await rec.start(async (blob) => {
        setBusy("voice");
        try {
          const r = await api.listen(blob, "reading");
          if (r.reading == null) setErr(`“${r.transcript}”`);
          else {
            setValue(String(Math.round(r.reading)));
            setSource("voice");
          }
        } catch (e) {
          fail(e);
        } finally {
          setBusy(null);
        }
      });
    } catch (e) {
      fail(e);
    }
  }

  return (
    <div className="sheet-wrap" role="dialog" aria-modal="true" aria-labelledby="sheet-h" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet">
        <h2 className="h2" id="sheet-h">
          {L("addReading")}
        </h2>
        <div className="ways">
          <button className="way" onClick={() => fileRef.current?.click()} disabled={!!busy}>
            <span className="way-icon">
              <CameraIcon />
            </span>
            <span className="way-t">{busy === "photo" ? L("readingPhoto") : L("photo")}</span>
            <span className="way-h">{L("photoHint")}</span>
          </button>
          <input ref={fileRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => onPhoto(e.target.files?.[0])} />
          <button className={rec.recording ? "way way-live" : "way"} onClick={onVoice} disabled={busy === "photo" || busy === "voice"}>
            <span className="way-icon">{rec.recording ? <StopIcon /> : <MicIcon />}</span>
            <span className="way-t">{rec.recording ? L("listening") : busy === "voice" ? L("thinking") : L("say")}</span>
            <span className="way-h">{L("sayHint")}</span>
          </button>
        </div>
        <label className="field">
          <span>{source === "typed" ? L("type") : L("confirmReading")}</span>
          <input
            className="field-big"
            inputMode="numeric"
            placeholder={String(lastValue)}
            value={value}
            onChange={(e) => {
              setValue(e.target.value.replace(/[^\d]/g, ""));
              setSource("typed");
            }}
          />
        </label>
        {suspicious && <p className="warn">⚠ {lastValue.toLocaleString("en-IN")} → {n.toLocaleString("en-IN")}?</p>}
        {err && <p className="warn">{err}</p>}
        <div className="sheet-actions">
          <button className="btn btn-ghost" onClick={onClose}>
            {L("cancel")}
          </button>
          <button className="btn btn-primary" disabled={!valid} onClick={() => onSave({ date: new Date().toISOString(), value: n, source })}>
            {L("save")}
          </button>
        </div>
      </div>
    </div>
  );
}

function Ask({ L, cycle, onAnswer, onDemo, flash }: { L: LFn; cycle: Cycle; onAnswer: (a: string, l: "ta-IN" | "en-IN") => void; onDemo: () => void; flash: (m: string) => void }) {
  const rec = useRecorder();
  const [busy, setBusy] = useState(false);
  const [qa, setQa] = useState<{ q: string; a: string } | null>(null);

  async function toggle() {
    if (rec.recording) return rec.stop();
    try {
      await rec.start(async (blob) => {
        setBusy(true);
        try {
          const r = await api.listen(blob, "question", cycle);
          setQa({ q: r.transcript, a: r.answer ?? "" });
          if (r.answer) onAnswer(r.answer, r.lang ?? "ta-IN");
        } catch (e) {
          if ((e as ApiError).code === "missing_key") onDemo();
          flash((e as Error).message);
        } finally {
          setBusy(false);
        }
      });
    } catch (e) {
      flash((e as Error).message);
    }
  }

  return (
    <section className="panel ask">
      <button className={rec.recording ? "mic mic-live" : "mic"} onClick={toggle} disabled={busy} aria-label={L("ask")}>
        {rec.recording ? <StopIcon /> : <MicIcon />}
      </button>
      <div>
        <h2 className="h2">{rec.recording ? L("listening") : busy ? L("thinking") : L("ask")}</h2>
        <p className="muted">{L("askHint")}</p>
        {qa && (
          <div className="qa">
            <p className="qa-q">“{qa.q}”</p>
            <p className="qa-a">{qa.a}</p>
          </div>
        )}
      </div>
    </section>
  );
}
