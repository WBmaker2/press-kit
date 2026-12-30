import { useEffect, useRef, useState } from 'react';
import { AudioLines, Loader2, Mic, PlusCircle, Square, Upload } from 'lucide-react';
import { transcribeEventInterviewAudio } from '../services/gemini/audioInterviewTranscriber';
import type { AudioInterviewTranscript } from '../types/pressKit';

interface VoiceInterviewRecorderProps {
  apiKey: string;
  onAppendQuoteLine: (line: string) => void;
  onOpenSettings: () => void;
}

export function VoiceInterviewRecorder({
  apiKey,
  onAppendQuoteLine,
  onOpenSettings,
}: VoiceInterviewRecorderProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [transcript, setTranscript] = useState<AudioInterviewTranscript | null>(null);
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (mediaRecorderRef.current?.state === 'recording') {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  const processAudioBlob = async (blob: Blob, mimeType?: string) => {
    if (!apiKey.trim()) {
      setError('음성 인터뷰 전사를 사용하려면 먼저 Google AI Studio API 키를 입력해주세요.');
      return;
    }
    setError(null);
    setIsTranscribing(true);
    try {
      const result = await transcribeEventInterviewAudio(apiKey, blob, mimeType);
      setTranscript(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : '음성 전사에 실패했습니다.');
    } finally {
      setIsTranscribing(false);
    }
  };

  const startRecording = async () => {
    if (!apiKey.trim()) {
      onOpenSettings();
      return;
    }
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        chunksRef.current = [];
        void processAudioBlob(blob, recorder.mimeType);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setSeconds(0);
      timerRef.current = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    } catch {
      setError('마이크 권한을 허용하거나, 아래 버튼으로 스마트폰 음성메모 파일(.m4a/.mp3)을 올려주세요.');
    }
  };

  const stopRecording = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaRecorderRef.current?.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  return (
    <div className="mt-2.5 space-y-2.5 rounded-lg border border-[#DDD8CC] bg-white p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#1E3A5F]">
          <AudioLines className="h-3.5 w-3.5 text-[#0F6E6E]" aria-hidden="true" />
          현장 소감 음성 녹음·전사 (서버 미저장 · 실명 자동 익명화)
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {isRecording ? (
            <button
              type="button"
              onClick={stopRecording}
              className="inline-flex items-center gap-1 rounded-lg bg-[#DC2626] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#B91C1C]"
            >
              <Square className="h-3 w-3 fill-current" aria-hidden="true" />
              녹음 중지 ({Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')})
            </button>
          ) : (
            <button
              type="button"
              disabled={isTranscribing}
              onClick={() => void startRecording()}
              className="inline-flex items-center gap-1 rounded-lg border border-[#1E3A5F]/30 bg-[#F3F6FA] px-2.5 py-1 text-[11px] font-bold text-[#1E3A5F] hover:bg-[#E4ECF7] disabled:opacity-45"
            >
              <Mic className="h-3 w-3" aria-hidden="true" />
              현장 녹음
            </button>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*,.m4a,.mp3,.wav,.webm"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void processAudioBlob(file, file.type);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            disabled={isTranscribing || isRecording}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1 rounded-lg border border-[#D4CFC3] bg-white px-2.5 py-1 text-[11px] font-bold text-[#334155] hover:bg-[#F5F3EE] disabled:opacity-45"
          >
            <Upload className="h-3 w-3" aria-hidden="true" />
            음성파일 (.m4a/.mp3)
          </button>
        </div>
      </div>

      {isTranscribing && (
        <p className="flex items-center gap-1.5 text-xs font-semibold text-[#0F6E6E]">
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          Gemini 3.5 Flash-Lite로 현장 인터뷰를 전사하고 인용문 후보를 추출하는 중...
        </p>
      )}

      {error && (
        <p role="alert" className="text-xs font-semibold text-[#B91C1C]">
          {error}
        </p>
      )}

      {transcript && (
        <div className="space-y-2 rounded-lg bg-[#FAF9F5] p-2.5 text-xs">
          <p className="text-[11px] font-bold text-[#475569]">
            추출된 실제 소감 후보 (클릭하면 위 소감 입력란에 추가됩니다):
          </p>
          <div className="space-y-1.5">
            {transcript.quoteCandidates.map((cand, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => onAppendQuoteLine(`${cand.speaker}: "${cand.quote}"`)}
                className="flex w-full items-start justify-between gap-2 rounded-lg border border-[#E2DFD5] bg-white p-2 text-left transition hover:border-[#0F6E6E] hover:bg-[#F0FDFA]"
              >
                <div>
                  <span className="font-bold text-[#1E3A5F]">{cand.speaker}</span>
                  <span className="ml-1.5 text-[10px] text-[#64748B]">{cand.context}</span>
                  <p className="mt-0.5 text-xs text-[#1F2937]">“{cand.quote}”</p>
                </div>
                <PlusCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#0F6E6E]" aria-hidden="true" />
              </button>
            ))}
          </div>
          <details className="text-[11px] text-[#64748B]">
            <summary className="cursor-pointer font-semibold">전체 전사 원문 보기</summary>
            <p className="mt-1 whitespace-pre-line rounded bg-white p-2 text-[#334155]">
              {transcript.fullTranscript}
            </p>
          </details>
        </div>
      )}
    </div>
  );
}
