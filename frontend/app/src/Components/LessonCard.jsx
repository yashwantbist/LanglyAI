import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../Context/AuthContext";
import {
  normalizeLevel,
  isValidLessonDay,
} from "../config/levels";
import API from "../API/api";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import Navbar from "./Navbar";

const pickLang = (obj, lang) => {
  if (!obj) return "";
  if (typeof obj === "string") return obj;
  return obj[lang] || obj.fr || obj.en || "";
};

export default function LessonCard() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const params = useParams();
  const level = normalizeLevel(params.level);
  const dayNumber = Number(params.dayNumber);
  const [error, setError] = useState("");
  const userId = user?._id || user?.id;
  const [lesson, setLesson] = useState(null);
  const [loading, setLoading] = useState(true);
  const [levelLessons, setLevelLessons] = useState([]);

  // language selector
  const languageOptions = useMemo(
    () => [
      { code: "fr", label: "French (FR)" },
      { code: "en", label: "English (EN)" },
    ],
    [],
  );
  const [selectedLang, setSelectedLang] = useState("fr");

  const audioRef = useRef(null);
  const audioUrl = useRef(null);
  const ttsRequest = useRef(null);
  const recorderRef = useRef(null);
  const streamRef = useRef(null);
  const sttRequest = useRef(null);
  const micVersion = useRef(0);
  const startedAt = useRef(Date.now());
  const completionRequest = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [ttsLoading, setTtsLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [micBusy, setMicBusy] = useState(false);
  const [spokenText, setSpokenText] = useState("");
  const [saving, setSaving] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);

  function releaseAudio() {
    ttsRequest.current?.abort();
    ttsRequest.current = null;
    if (audioRef.current) {
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (audioUrl.current) URL.revokeObjectURL(audioUrl.current);
    audioUrl.current = null;
  }

  function stopTTS() {
    releaseAudio();
    setIsPlaying(false);
    setTtsLoading(false);
  }

  async function playTTS(text) {
    if (!text?.trim()) return;
    stopTTS();
    const controller = new AbortController();
    ttsRequest.current = controller;
    setTtsLoading(true);
    try {
      const res = await API.post("/voice/tts", { text }, {
        responseType: "blob", signal: controller.signal, timeout: 120000,
      });
      if (controller.signal.aborted) return;
      audioUrl.current = URL.createObjectURL(res.data);
      const audio = new Audio(audioUrl.current);
      audioRef.current = audio;
      audio.onended = stopTTS;
      audio.onerror = stopTTS;
      await audio.play();
      if (!controller.signal.aborted) setIsPlaying(true);
    } catch (err) {
      if (!controller.signal.aborted) {
        stopTTS();
        alert("Text-to-speech failed.");
      }
    } finally {
      if (ttsRequest.current === controller) setTtsLoading(false);
    }
  }

  function releaseMic() {
    micVersion.current += 1;
    sttRequest.current?.abort();
    const recorder = recorderRef.current;
    if (recorder) {
      recorder.onstop = null;
      recorder.ondataavailable = null;
      recorder.onerror = null;
      if (recorder.state !== "inactive") recorder.stop();
    }
    recorderRef.current = null;
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
  }

  async function startListening() {
    if (micBusy || listening) return;
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      alert("Microphone recording is not supported.");
      return;
    }
    const version = ++micVersion.current;
    setMicBusy(true);
    setSpokenText("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (version !== micVersion.current) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;
      const chunks = [];
      recorder.ondataavailable = event => {
        if (event.data.size) chunks.push(event.data);
      };
      recorder.onerror = () => {
        releaseMic();
        setListening(false);
        setMicBusy(false);
        alert("Recording failed.");
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach(track => track.stop());
        if (version !== micVersion.current) return;
        setListening(false);
        const controller = new AbortController();
        sttRequest.current = controller;
        try {
          const type = recorder.mimeType || chunks[0]?.type || "audio/webm";
          const blob = new Blob(chunks, { type });
          if (!blob.size) return;
          const ext = type.includes("mp4") ? "mp4" : type.includes("ogg") ? "ogg" : "webm";
          const form = new FormData();
          form.append("audio", blob, `speech.${ext}`);
          const res = await API.post("/voice/stt", form, { signal: controller.signal });
          if (version === micVersion.current) setSpokenText(res.data?.text || "");
        } catch (err) {
          if (!controller.signal.aborted) alert("Speech-to-text failed.");
        } finally {
          if (version === micVersion.current) setMicBusy(false);
        }
      };
      recorder.start();
      setListening(true);
    } catch (err) {
      if (version !== micVersion.current) return;
      releaseMic();
      setListening(false);
      setMicBusy(false);
      alert("Could not access microphone.");
    }
  }

  function stopListening() {
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
  }

  useEffect(() => {
    setIsPlaying(false);
    setTtsLoading(false);
    setListening(false);
    setMicBusy(false);
    setSpokenText("");
    setAnswers({});
    setSubmitted(false);
    setCompleted(false);
    setSaving(false);
    startedAt.current = Date.now();
    return () => {
      releaseAudio();
      releaseMic();
      completionRequest.current?.abort();
    };
  }, [level, dayNumber, userId]);

  useEffect(() => {
    setLevelLessons([]);
    if (!userId || !isValidLessonDay(level, dayNumber)) return;
    const controller = new AbortController();
    API.get(`/lessons/${level}`, { signal: controller.signal })
      .then(res => {
        if (!controller.signal.aborted) setLevelLessons(
          (Array.isArray(res.data) ? [...res.data] : []).sort((a,b) => a.dayNumber-b.dayNumber)
        );
      }).catch(err => {
        if (!controller.signal.aborted) console.error("Lesson list failed", err.message);
      });
    return () => controller.abort();
  }, [level, dayNumber, userId]);

  useEffect(() => {
    if (authLoading) return;
    const controller = new AbortController();
    setLesson(null);
    setError("");
    setLoading(true);
    async function fetchLesson() {
      try {
        if (!userId) { setError("Please log in to continue."); return; }
        if (!isValidLessonDay(level, dayNumber)) { setError("Invalid lesson level or day."); return; }
        const res = await API.get(`/lessons/${level}/${dayNumber}`, {
          signal: controller.signal, timeout: 180000,
        });
        if (!controller.signal.aborted) setLesson(res.data);
      } catch (err) {
        if (controller.signal.aborted) return;
        const status = err.response?.status;
        setError(status === 401 ? "Please log in again." : status === 403 ? "Your subscription does not include this level." : status === 404 ? "Lesson not found." : "Unable to load lesson. Please try again.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    fetchLesson();
    return () => controller.abort();
  }, [level, dayNumber, userId, authLoading]);

  async function markComplete() {
    if (!userId || saving || completed || !lesson) return;
    const quiz = lesson.aiContent?.miniQuiz || [];
    if (quiz.length && !submitted) { alert("Submit the quiz first."); return; }
    const score = quiz.length ? Math.round(100 * quiz.filter((q,i) => answers[i] === q.correctIndex).length / quiz.length) : undefined;
    const controller = new AbortController();
    completionRequest.current = controller;
    setSaving(true);
    try {
      await API.post("/lessons/progress", {
        userId, level, dayNumber,
        ...(score === undefined ? {} : { score, accuracy: score }),
        timeSpent: Math.max(0, Math.round((Date.now() - startedAt.current)/1000)),
      }, { signal: controller.signal });
      if (!controller.signal.aborted) setCompleted(true);
    } catch (err) {
      if (!controller.signal.aborted) alert("Failed to save progress.");
    } finally {
      if (!controller.signal.aborted) setSaving(false);
    }
  }

  const title = lesson?.title || "";
  const aiContent = lesson?.aiContent;

  const markdownText = pickLang(aiContent?.renderMarkdown, selectedLang);
  const fallbackExplanation = pickLang(aiContent?.explanation?.detailed, selectedLang) || pickLang(aiContent?.explanation?.short, selectedLang);
  const safeMarkdown = markdownText;
  const ttsText = pickLang(aiContent?.explanation?.short, selectedLang) || fallbackExplanation;

  // prev/next
  const currentIndex = levelLessons.findIndex(
    (l) => Number(l.dayNumber) === Number(dayNumber),
  );
  const prevLesson = currentIndex > 0 ? levelLessons[currentIndex - 1] : null;
  const nextLesson =
    currentIndex >= 0 && currentIndex < levelLessons.length - 1
      ? levelLessons[currentIndex + 1]
      : null;

  if (authLoading || loading) return <div className="p-6">Loading lesson...</div>;
  if (error || !lesson) return <div className="p-6 space-y-4"><p role="alert">{error || "Lesson not found"}</p><button onClick={() => navigate("/dashboard")} className="underline">Back to dashboard</button></div>;

  return (
    <div className="max-w-5xl mx-auto p-6 bg-white shadow rounded-xl space-y-5">
      <Navbar />
      {/* Header */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="space-y-2">
          <div className="flex gap-3">
            <button
              type="button"
              disabled={!prevLesson}
              onClick={() => {
                if (prevLesson) {
                  navigate(`/lessons/${level}/${prevLesson.dayNumber}`);
                }
              }}
              className="px-4 py-2 rounded-lg
               bg-gray-100 text-gray-800
               disabled:opacity-50"
            >
              ← Previous
            </button>

            <button
              type="button"
              disabled={!nextLesson}
              onClick={() => {
                if (nextLesson) {
                  navigate(`/lessons/${level}/${nextLesson.dayNumber}`);
                }
              }}
              className="px-4 py-2 rounded-lg
               bg-blue-600 text-white
               disabled:opacity-50"
            >
              Next →
            </button>
          </div>

          <h2 className="text-2xl font-bold">
            {String(level).toUpperCase()} – Day {dayNumber}
          </h2>
          <h3 className="text-lg font-semibold">{title}</h3>

          {aiContent?.objective ? (
            <p className="text-sm text-gray-600 mt-1">
              {pickLang(aiContent.objective, selectedLang)}
            </p>
          ) : null}
        </div>

        {/* Language selector */}
        <div className="flex items-center gap-2">
          <span className="text-sm text-gray-600">View lesson in:</span>
          <select
            value={selectedLang}
            onChange={(e) => setSelectedLang(e.target.value)}
            className="border rounded px-3 py-2"
          >
            {languageOptions.map((opt) => (
              <option key={opt.code} value={opt.code}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap gap-3 items-center">
        <button
          onClick={() => playTTS(ttsText)}
          disabled={ttsLoading || !ttsText}
          className="px-4 py-2 bg-blue-600 text-white rounded"
        >
          {ttsLoading ? "Loading audio..." : "🔊 Listen"}
        </button>

        <button
          onClick={stopTTS}
          className="px-4 py-2 bg-red-600 text-white rounded disabled:opacity-50"
          disabled={!isPlaying && !ttsLoading}
        >
          ⏹ Stop
        </button>

        {!listening ? (
          <button
            onClick={startListening}
            disabled={micBusy}
            className="px-4 py-2 bg-green-600 text-white rounded"
          >
            🎤 Speak
          </button>
        ) : (
          <button
            onClick={stopListening}
            className="px-4 py-2 bg-green-800 text-white rounded"
          >
            ⏹ Stop Speaking
          </button>
        )}

        <button
          onClick={markComplete}
          disabled={saving || completed}
          className="px-4 py-2 bg-purple-600 text-white rounded"
        >
          {completed ? "Completed" : saving ? "Saving..." : "Mark Complete"}
        </button>
      </div>

      {spokenText && (
        <div className="p-3 bg-gray-100 rounded">
          <strong>You said:</strong> {spokenText}
        </div>
      )}

      {/* Markdown */}
      <div className="border rounded-xl p-5 bg-white">
        {markdownText ? (
          <div className="prose max-w-none">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {safeMarkdown}
            </ReactMarkdown>
          </div>
        ) : (
          <div className="text-gray-800 whitespace-pre-line">
            {fallbackExplanation || "No content available."}
          </div>
        )}
      </div>

      {/* Structured sections */}
      <div className="mt-6 space-y-6">
        {aiContent?.grammarFocus?.length || aiContent?.vocabTheme?.length ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {aiContent?.grammarFocus?.length ? (
              <section className="p-4 border rounded-xl">
                <h4 className="text-lg font-bold mb-2">📘 Grammar Focus</h4>
                <ul className="list-disc ml-5 space-y-1">
                  {aiContent.grammarFocus.map((g, i) => (
                    <li key={i}>{pickLang(g, selectedLang)}</li>
                  ))}
                </ul>
              </section>
            ) : null}

            {aiContent?.vocabTheme?.length ? (
              <section className="p-4 border rounded-xl">
                <h4 className="text-lg font-bold mb-2">Vocab Theme</h4>
                <ul className="list-disc ml-5 space-y-1">
                  {aiContent.vocabTheme.map((v, i) => (
                    <li key={i}>{pickLang(v, selectedLang)}</li>
                  ))}
                </ul>
              </section>
            ) : null}
          </div>
        ) : null}

        {aiContent?.explanation ? (
          <section className="p-4 border rounded-xl">
            <h4 className="text-lg font-bold mb-2"> Explanation</h4>
            <p className="whitespace-pre-line text-gray-800">
              {selectedLang === "fr"
                ? aiContent.explanation?.detailed?.fr ||
                  aiContent.explanation?.short?.fr
                : aiContent.explanation?.detailed?.en ||
                  aiContent.explanation?.short?.en}
            </p>
          </section>
        ) : null}

        {!!aiContent?.keyPoints?.length && (
          <section className="p-4 border rounded-xl">
            <h4 className="text-lg font-bold mb-2"> Key Points</h4>
            <ul className="list-disc ml-5 space-y-2">
              {aiContent.keyPoints.map((kp, idx) => (
                <li key={idx}>
                  <div className="font-semibold">
                    {pickLang(kp.point, selectedLang)}
                  </div>
                  <div className="text-sm text-gray-700">
                    <span className="font-medium">FR:</span> {kp.exampleFr}
                    <br />
                    <span className="font-medium">EN:</span> {kp.exampleEn}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {!!aiContent?.examples?.length && (
          <section className="p-4 border rounded-xl">
            <h4 className="text-lg font-bold mb-2"> Examples</h4>
            <div className="space-y-3">
              {aiContent.examples.map((ex, idx) => (
                <div key={idx} className="p-3 bg-gray-50 rounded-lg">
                  <div className="font-semibold">FR: {ex.fr}</div>
                  <div className="text-gray-800">EN: {ex.en}</div>
                  {ex.notes ? (
                    <div className="text-sm text-gray-600 mt-1">
                      {pickLang(ex.notes, selectedLang)}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          </section>
        )}

        {!!aiContent?.exercises?.length && (
          <section className="p-4 border rounded-xl space-y-3">
            <h4 className="font-bold">Exercises</h4>
            {aiContent.exercises.map((ex, i) => (
              <div key={i} className="space-y-2">
                <p>{i+1}. {pickLang(ex.prompt, selectedLang)}</p>
                <textarea aria-label={`Exercise ${i+1}`} className="border rounded p-2 w-full" key={`${level}:${dayNumber}:${i}`} />
                <details><summary>Show suggested answer</summary><p>{pickLang(ex.answer, selectedLang)}</p></details>
              </div>
            ))}
          </section>
        )}
        {!!aiContent?.miniQuiz?.length && (
          <section className="p-4 border rounded-xl space-y-4">
            <h4 className="font-bold">Mini Quiz</h4>
            {aiContent.miniQuiz.map((q,i) => (
              <fieldset key={i} className="space-y-2" disabled={submitted}>
                <legend>{i+1}. {pickLang(q.question, selectedLang)}</legend>
                {q.choices.map((choice,j) => (
                  <label key={j} className="block">
                    <input type="radio" name={`quiz-${i}`} checked={answers[i] === j} onChange={() => setAnswers(old => ({...old,[i]:j}))} /> {pickLang(choice, selectedLang)}
                  </label>
                ))}
                {submitted && <p>{answers[i] === q.correctIndex ? "Correct" : "Incorrect"} — {pickLang(q.explanation, selectedLang)}</p>}
              </fieldset>
            ))}
            {submitted ? <p>Score: {aiContent.miniQuiz.filter((q,i) => answers[i] === q.correctIndex).length}/{aiContent.miniQuiz.length}</p> : <button type="button" className="bg-blue-600 text-white rounded px-4 py-2" disabled={Object.keys(answers).length !== aiContent.miniQuiz.length} onClick={() => setSubmitted(true)}>Submit quiz</button>}
          </section>
        )}

        {aiContent?.tips ? (
          <section className="p-4 border rounded-xl">
            <h4 className="text-lg font-bold mb-2"> Tips</h4>
            <p className="text-gray-800">
              {pickLang(aiContent.tips, selectedLang)}
            </p>
          </section>
        ) : null}
      </div>
    </div>
  );
}