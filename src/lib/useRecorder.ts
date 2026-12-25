"use client";

import { useRef, useState } from "react";

// Tap to start, tap to stop. Returns the recording as a WebM/Opus blob
// (Saaras accepts WebM directly).
export function useRecorder() {
  const [recording, setRecording] = useState(false);
  const rec = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const done = useRef<((b: Blob) => void) | null>(null);

  async function start(onDone: (b: Blob) => void) {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus") ? "audio/webm;codecs=opus" : "";
    const r = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    chunks.current = [];
    done.current = onDone;
    r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
    r.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      setRecording(false);
      done.current?.(new Blob(chunks.current, { type: r.mimeType || "audio/webm" }));
    };
    r.start();
    rec.current = r;
    setRecording(true);
    // Hard stop after 20 seconds so a forgotten mic doesn't keep listening.
    setTimeout(() => r.state === "recording" && r.stop(), 20_000);
  }

  function stop() {
    if (rec.current?.state === "recording") rec.current.stop();
  }

  return { recording, start, stop };
}
