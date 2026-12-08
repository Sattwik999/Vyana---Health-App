import { useCallback, useRef, useState } from 'react';
import {
  useAudioRecorder,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  RecordingPresets,
} from 'expo-audio';
import { File as ExpoFile } from 'expo-file-system';

const GROQ_TRANSCRIPTION_ENDPOINT = 'https://api.groq.com/openai/v1/audio/transcriptions';
const GROQ_WHISPER_MODEL = 'whisper-large-v3-turbo';
const HF_WHISPER_ENDPOINT =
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
  const groqKey = process.env.EXPO_PUBLIC_GROQ_API_KEY;
  if (groqKey) {
    return transcribeWithGroq(uri, groqKey);
  }

  const apiKey = process.env.EXPO_PUBLIC_HF_API_KEY;
  if (!apiKey) {
    throw new Error('Missing API key for transcription');
  }

  const response = await fetch(uri);
  const blob = await response.blob();

  const result = await fetch(HF_WHISPER_ENDPOINT, {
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

async function transcribeWithGroq(uri: string, apiKey: string): Promise<string> {
  // expo/fetch (the global fetch) uploads expo-file-system Files in FormData,
  // sending the .m4a file name and type so Groq can tell the audio format.
  const formData = new FormData();
  formData.append('file', new ExpoFile(uri));
  formData.append('model', GROQ_WHISPER_MODEL);
  formData.append('response_format', 'json');

  const result = await fetch(GROQ_TRANSCRIPTION_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    body: formData,
  });

  if (!result.ok) {
    const errorText = await result.text();
    throw new Error(`Transcription failed: ${errorText}`);
  }

  const data = (await result.json()) as { text?: string };
  return data.text?.trim() ?? '';
}
