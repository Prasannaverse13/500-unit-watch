import { AudioModule, RecordingPresets, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from "expo-audio";
import { useCallback, useRef, useState } from "react";

import { stopSpeaking } from "./api";

/**
 * Tap to start, tap to stop. Returns the m4a file uri on stop.
 * The refs change the moment a tap happens: the recorder's own state only
 * refreshes a few times a second, and starting (permission + prepare) can take
 * a second, so a quick second tap must not start a second recording.
 */
export function useVoice() {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const state = useAudioRecorderState(recorder, 200);
  const phase = useRef<"idle" | "starting" | "recording">("idle");
  const startedAt = useRef(0);
  const [rec, setRec] = useState(false);

  const start = useCallback(async () => {
    if (phase.current !== "idle") return;
    phase.current = "starting";
    setRec(true);
    try {
      const perm = await AudioModule.requestRecordingPermissionsAsync();
      if (!perm.granted) throw new Error("mic_denied");
      // Kaval must stop talking first, or it records its own voice.
      stopSpeaking();
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      startedAt.current = Date.now();
      phase.current = "recording";
    } catch (e) {
      phase.current = "idle";
      setRec(false);
      throw e;
    }
  }, [recorder]);

  const stop = useCallback(async () => {
    if (phase.current !== "recording") return null;
    phase.current = "idle";
    setRec(false);
    await recorder.stop();
    // Back to playback mode so Bulbul's reply plays through the loudspeaker.
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    if (Date.now() - startedAt.current < 600) return null;
    return recorder.uri ?? recorder.getStatus().url ?? null;
  }, [recorder]);

  /** idle: the next tap starts; starting: ignore the tap; recording: the next tap stops. */
  const phaseNow = useCallback(() => phase.current, []);
  const isActive = useCallback(() => phase.current !== "idle", []);

  return { recording: rec, seconds: Math.floor((state.durationMillis ?? 0) / 1000), start, stop, isActive, phaseNow };
}
