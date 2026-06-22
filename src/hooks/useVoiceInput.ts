import { useCallback, useRef, useState } from 'react';
import {
  useAudioRecorder,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  RecordingPresets,
} from 'expo-audio';

const WHISPER_ENDPOINT =
  'https://router.huggingface.co/hf-inference/models/openai/whisper-large-v3-turbo';

export function useVoiceInput() {
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);

  const startListening = useCallback(async () => {
    try {
      const { granted } = await requestRecordingPermissionsAsync();
      if (!granted) {
        throw new Error('Microphone permission not granted');
      }

      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      setIsListening(true);
    } catch (error) {
      setIsListening(false);
      throw error;
    }
  }, [recorder]);

  const stopListening = useCallback(async (): Promise<string> => {
    try {
      await recorder.stop();
      setIsListening(false);

      const uri = recorder.uri;
      if (!uri) {
        throw new Error('Recording URI not available');
      }

      await setAudioModeAsync({ allowsRecording: false });

      // Transcribe
      setIsTranscribing(true);
      const transcription = await transcribeAudio(uri);
      setIsTranscribing(false);
      return transcription;
    } catch (error) {
      setIsListening(false);
      setIsTranscribing(false);
      throw error;
    }
  }, [recorder]);

  return {
    isListening,
    isTranscribing,
    startListening,
    stopListening,
  };
}

async function transcribeAudio(uri: string): Promise<string> {
  const apiKey = process.env.EXPO_PUBLIC_HF_API_KEY;
  if (!apiKey) {
    throw new Error('Missing API key for transcription');
  }

  const response = await fetch(uri);
  const blob = await response.blob();

  const result = await fetch(WHISPER_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    body: blob,
  });

  if (!result.ok) {
    const errorText = await result.text();
    throw new Error(`Transcription failed: ${errorText}`);
  }

  const data = (await result.json()) as { text?: string };
  return data.text?.trim() ?? '';
}
