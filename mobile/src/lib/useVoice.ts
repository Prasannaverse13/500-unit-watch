import { AudioModule, RecordingPresets, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from "expo-audio";
import { useCallback, useRef, useState } from "react";

import { stopSpeaking } from "./api";

/**
 * Tap to start, tap to stop. Returns the m4a file uri on stop.
 * `active` is set the moment recording starts or stops: the recorder's own
 * state only refreshes every 500 ms, too slow for a quick second tap.
 */
export function useVoice() {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const state = useAudioRecorderState(recorder, 200);
  const active = useRef(false);
  const startedAt = useRef(0);
  const [rec, setRec] = useState(false);

  const start = useCallback(async () => {
    if (active.current) return;
    const perm = await AudioModule.requestRecordingPermissionsAsync();
    if (!perm.granted) throw new Error("mic_denied");
    // Kaval must stop talking first, or it records its own voice.
    stopSpeaking();
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    await recorder.prepareToRecordAsync();
    recorder.record();
    active.current = true;
    setRec(true);
    startedAt.current = Date.now();
  }, [recorder]);

  const stop = useCallback(async () => {
    if (!active.current) return null;
    active.current = false;
    setRec(false);
    await recorder.stop();
    // Back to playback mode so Bulbul's reply plays through the loudspeaker.
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    // A tap-tap under a second has nothing to transcribe.
    if (Date.now() - startedAt.current < 800) return null;
    return recorder.uri;
  }, [recorder]);

  const isActive = useCallback(() => active.current, []);

  return { recording: rec, seconds: Math.floor((state.durationMillis ?? 0) / 1000), start, stop, isActive };
}
