import { useCallback, useRef, useState } from "react";
function useVoiceRecognition(onTranscript) {
  const [isListening, setIsListening] = useState(false);
  const [unsupportedMessage, setUnsupportedMessage] = useState(null);
  const recognitionRef = useRef(null);
  const isSupported = typeof window !== "undefined" && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
    }
    setIsListening(false);
  }, []);
  const startListening = useCallback(() => {
    if (typeof window === "undefined") return;
    const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Ctor) {
      setUnsupportedMessage(
        "Live mic requires Chrome/Edge Speech API \u2014 type your command or tap a quick chip."
      );
      window.setTimeout(() => setUnsupportedMessage(null), 4e3);
      return;
    }
    setUnsupportedMessage(null);
    if (isListening) {
      stopListening();
      return;
    }
    try {
      const recognition = new Ctor();
      recognition.lang = "en-US";
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognition.onresult = (event) => {
        const spoken = event.results?.[0]?.[0]?.transcript?.trim();
        if (spoken) {
          onTranscript(spoken);
        }
      };
      recognition.onerror = () => {
        setIsListening(false);
      };
      recognition.onend = () => {
        setIsListening(false);
      };
      recognitionRef.current = recognition;
      setIsListening(true);
      recognition.start();
    } catch {
      setIsListening(false);
    }
  }, [isListening, onTranscript, stopListening]);
  return {
    isSupported,
    isListening,
    unsupportedMessage,
    startListening,
    stopListening
  };
}
export {
  useVoiceRecognition
};
