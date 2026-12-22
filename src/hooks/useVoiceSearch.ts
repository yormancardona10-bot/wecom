import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstanceLike;

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as Window & {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

function mapVoiceErrorMessage(code: string): string {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Permiso de micrófono denegado. Puedes escribir tu búsqueda arriba.';
    case 'no-speech':
      return 'No detectamos voz. Intenta hablar más cerca o escribe arriba.';
    case 'audio-capture':
      return 'No encontramos un micrófono activo en este dispositivo.';
    case 'network':
      return 'El dictado por voz requiere conexión activa.';
    default:
      return 'No fue posible iniciar el dictado por voz.';
  }
}

export interface UseVoiceSearchOptions {
  lang?: string;
  onTranscript?: (text: string, isFinal: boolean) => void;
}

export function useVoiceSearch({
  lang = 'es-CO',
  onTranscript,
}: UseVoiceSearchOptions = {}) {
  const RecognitionCtor = useMemo(() => getSpeechRecognitionConstructor(), []);
  const isSupported = RecognitionCtor !== null;

  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const onTranscriptRef = useRef(onTranscript);
  onTranscriptRef.current = onTranscript;

  const stopListening = useCallback(() => {
    const active = recognitionRef.current;
    if (!active) return;
    try {
      active.stop();
    } catch {
      // Ignorar si ya fue detenido
    }
    setIsListening(false);
  }, []);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const startListening = useCallback(() => {
    if (!RecognitionCtor) {
      setError('Tu navegador no soporta búsqueda por voz.');
      return;
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // Ignorar abort previo
      }
      recognitionRef.current = null;
    }

    setError(null);
    setTranscript('');

    try {
      const recognition = new RecognitionCtor();
      recognition.lang = lang;
      recognition.interimResults = true;
      recognition.continuous = false;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        setIsListening(true);
      };

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        let combined = '';
        let hasFinal = false;
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const res = event.results[i];
          if (res?.[0]?.transcript) {
            combined += res[0].transcript;
          }
          if (res?.isFinal) {
            hasFinal = true;
          }
        }
        const cleaned = combined.trim();
        if (cleaned) {
          setTranscript(cleaned);
          onTranscriptRef.current?.(cleaned, hasFinal);
        }
      };

      recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
        setIsListening(false);
        if (event.error !== 'aborted') {
          setError(mapVoiceErrorMessage(event.error));
        }
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setIsListening(false);
      setError('No pudimos activar el micrófono en este dispositivo.');
    }
  }, [RecognitionCtor, lang]);

  useEffect(() => {
    return () => {
      const active = recognitionRef.current;
      if (active) {
        active.onstart = null;
        active.onend = null;
        active.onerror = null;
        active.onresult = null;
        try {
          active.abort();
        } catch {
          // Silencioso en desmontaje
        }
        recognitionRef.current = null;
      }
    };
  }, []);

  return {
    isSupported,
    isListening,
    transcript,
    error,
    startListening,
    stopListening,
    clearError,
  };
}
