import { useRef, useState } from 'react';
import {
  Camera,
  FileCheck2,
  FileUp,
  Info,
  ScanSearch,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import type { AuditedPhoto, EventInputData } from '../types/pressKit';
import { VoiceInterviewRecorder } from './VoiceInterviewRecorder';

interface EventInputPanelProps {
  apiKey: string;
  eventInput: EventInputData;
  onChangeEventInput: (next: EventInputData) => void;
  photos: AuditedPhoto[];
  onUploadPlanFile: (file: File) => Promise<void>;
  onUploadPhotos: (files: FileList | File[]) => Promise<void>;
  onRemovePhoto: (photoId: string) => void;
  onRunStage1Audit: () => Promise<void>;
  onGoManualPhotoStep: () => void;
  onGenerateWithoutPhotos: () => Promise<void>;
  isAuditing: boolean;
  isGenerating: boolean;
  hasApiKey: boolean;
  onOpenSettings: () => void;
}

export function EventInputPanel({
  apiKey,
  eventInput,
  onChangeEventInput,
  photos,
  onUploadPlanFile,
  onUploadPhotos,
  onRemovePhoto,
  onRunStage1Audit,
  onGoManualPhotoStep,
  onGenerateWithoutPhotos,
  isAuditing,
  isGenerating,
  hasApiKey,
  onOpenSettings,
}: EventInputPanelProps) {
  const planFileInputRef = useRef<HTMLInputElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const [isDraggingPhoto, setIsDraggingPhoto] = useState(false);

  const handlePhotoDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingPhoto(false);
    if (e.dataTransfer.files.length > 0) {
      void onUploadPhotos(e.dataTransfer.files);
    }
  };

  return (
    <section aria-labelledby="step1-heading" className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left: Event Plan & Teacher Notes (7 cols) */}
      <div className="press-sheet rounded-2xl p-6 lg:col-span-7">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-[#EAE6DC] pb-4">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#EDF2F7] px-2.5 py-0.5 text-[11px] font-bold text-[#1E3A5F]">
              STEP 1-A · 행사 자료 입력
            </span>
            <h2 id="step1-heading" className="mt-1.5 text-lg font-bold text-[#1A1D23]">
              행사 계획서 & 현장 소감 메모
            </h2>
          </div>

          <div>
            <input
              ref={planFileInputRef}
              type="file"
              accept=".hwpx,.pdf,.txt,.md"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void onUploadPlanFile(file);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => planFileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#1E3A5F]/30 bg-[#F3F6FA] px-3.5 py-2 text-xs font-bold text-[#1E3A5F] transition hover:bg-[#E5EDF6]"
            >
              <FileUp className="h-4 w-4" aria-hidden="true" />
              계획서 업로드 (.hwpx / .pdf)
            </button>
          </div>
        </div>

        {eventInput.planFileName && (
          <div className="mb-4 flex items-center justify-between rounded-xl border border-[#0F6E6E]/25 bg-[#F0FDFA] px-3.5 py-2.5 text-xs text-[#115E59]">
            <span className="flex items-center gap-2 font-semibold">
              <FileCheck2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              첨부됨: {eventInput.planFileName}
              {eventInput.pdfBase64
                ? ' (PDF 멀티모달 직접 분석)'
                : ' (로컬 추출 + 일시·장소·대상 자동 채움 완료)'}
            </span>
            <button
              type="button"
              onClick={() =>
                onChangeEventInput({
                  ...eventInput,
                  planFileName: undefined,
                  pdfBase64: undefined,
                  pdfFileName: undefined,
                })
              }
              className="font-semibold underline hover:text-[#0F766E]"
            >
              첨부 해제
            </button>
          </div>
        )}

        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="event-title" className="mb-1 block text-xs font-bold text-[#334155]">
                행사명 / 특색교육활동 제목
              </label>
              <input
                id="event-title"
                type="text"
                value={eventInput.eventTitle}
                onChange={(e) => onChangeEventInput({ ...eventInput, eventTitle: e.target.value })}
                placeholder="예: 2026 학생 주도 탄소중립 생태 텃밭 & AI 탐구 발표회"
                className="w-full rounded-lg border border-[#D4CFC3] bg-white px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="event-date" className="mb-1 block text-xs font-bold text-[#334155]">
                행사 일시
              </label>
              <input
                id="event-date"
                type="text"
                value={eventInput.eventDate}
                onChange={(e) => onChangeEventInput({ ...eventInput, eventDate: e.target.value })}
                placeholder="예: 2026. 10. 15.(목)"
                className="w-full rounded-lg border border-[#D4CFC3] bg-white px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="event-location" className="mb-1 block text-xs font-bold text-[#334155]">
                장소
              </label>
              <input
                id="event-location"
                type="text"
                value={eventInput.eventLocation}
                onChange={(e) =>
                  onChangeEventInput({ ...eventInput, eventLocation: e.target.value })
                }
                placeholder="예: 본교 생태 텃밭 및 다목적실"
                className="w-full rounded-lg border border-[#D4CFC3] bg-white px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="event-participants" className="mb-1 block text-xs font-bold text-[#334155]">
                참여 대상 및 실제 인원
              </label>
              <input
                id="event-participants"
                type="text"
                value={eventInput.targetParticipants}
                onChange={(e) =>
                  onChangeEventInput({ ...eventInput, targetParticipants: e.target.value })
                }
                placeholder="예: 5학년 학생 112명 및 교직원 (미입력 시 AI가 인원 수를 임의로 지어내지 않음)"
                className="w-full rounded-lg border border-[#D4CFC3] bg-white px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label htmlFor="plan-text" className="mb-1 block text-xs font-bold text-[#334155]">
              행사 계획서 원문 (자동 추출 또는 직접 붙여넣기)
            </label>
            <textarea
              id="plan-text"
              rows={5}
              value={eventInput.planText}
              onChange={(e) => onChangeEventInput({ ...eventInput, planText: e.target.value })}
              placeholder=".hwpx 계획서를 올리면 본문과 일시·장소·대상이 자동 채워집니다. 행정 개조식(~하고자 함) 그대로 붙여넣어도 기사체로 변환합니다."
              className="w-full rounded-lg border border-[#D4CFC3] bg-white px-3.5 py-2.5 text-sm leading-relaxed"
            />
          </div>

          <div>
            <label htmlFor="teacher-notes" className="mb-1 block text-xs font-bold text-[#334155]">
              현장 특이사항 / 추가 메모
            </label>
            <textarea
              id="teacher-notes"
              rows={2}
              value={eventInput.teacherNotes}
              onChange={(e) => onChangeEventInput({ ...eventInput, teacherNotes: e.target.value })}
              placeholder="예: 학생들이 토양 수분 센서를 직접 측정해 발표했고, 학급별 실천 다짐 보드를 제작함."
              className="w-full rounded-lg border border-[#D4CFC3] bg-white px-3.5 py-2 text-sm leading-relaxed"
            />
          </div>

          <div className="rounded-xl border border-[#E5E1D6] bg-[#FAF9F5] p-3.5">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label htmlFor="quote-keywords" className="text-xs font-bold text-[#1E3A5F]">
                실제 교장·학생 소감 키워드 (선택)
              </label>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#525B69]">
                <Info className="h-3.5 w-3.5 text-[#0F6E6E]" aria-hidden="true" />
                허위 인터뷰 창작 방지 가드 적용
              </span>
            </div>
            <textarea
              id="quote-keywords"
              rows={3}
              value={eventInput.quoteKeywords}
              onChange={(e) => onChangeEventInput({ ...eventInput, quoteKeywords: e.target.value })}
              placeholder='예) 학교장: "아이들이 스스로 지속가능한 미래를 설계한 자리"&#10;5학년 학생: "직접 모종을 심어보니 물 절약이 와닿았다"&#10;※ 비워두면 AI가 인터뷰를 지어내지 않고 [학교장/참여 학생 소감 입력란]으로 남겨둡니다.'
              className="w-full rounded-lg border border-[#D4CFC3] bg-white px-3 py-2 text-sm leading-relaxed"
            />
            <VoiceInterviewRecorder
              apiKey={apiKey}
              onOpenSettings={onOpenSettings}
              onAppendQuoteLine={(line) =>
                onChangeEventInput({
                  ...eventInput,
                  quoteKeywords: eventInput.quoteKeywords.trim()
                    ? `${eventInput.quoteKeywords.trim()}\n${line}`
                    : line,
                })
              }
            />
          </div>
        </div>
      </div>

      {/* Right: Event Photos Upload & Stage 1 Trigger (5 cols) */}
      <div className="flex flex-col gap-5 lg:col-span-5">
        <div className="press-sheet flex flex-1 flex-col rounded-2xl p-6">
          <div className="mb-4 flex items-center justify-between border-b border-[#EAE6DC] pb-4">
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-bold text-[#92400E]">
                STEP 1-B · 초상권 안전 사진 준비
              </span>
              <h2 className="mt-1.5 text-lg font-bold text-[#1A1D23]">
                현장 사진 업로드 ({photos.length}/6장)
              </h2>
            </div>
            <Camera className="h-5 w-5 text-[#1E3A5F]" aria-hidden="true" />
          </div>

          <div className="mb-4 rounded-xl border border-[#F59E0B]/40 bg-[#FFFBEB] p-3 text-xs leading-relaxed text-[#92400E]">
            <p className="font-bold">초상권·개인정보 &amp; EXIF 위치정보 사전 보호</p>
            <p className="mt-0.5">
              업로드 즉시 EXIF GPS 정보가 자동 제거되며, Stage 1에서{' '}
              <strong>명찰·명렬표·번호판·근접 얼굴</strong>을 병렬 Zoom 점검해 모자이크·타원 블러·스티커 편집기로 연결합니다.
            </p>
          </div>

          <input
            ref={photoInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                void onUploadPhotos(e.target.files);
              }
              e.target.value = '';
            }}
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                void onUploadPhotos(e.target.files);
              }
              e.target.value = '';
            }}
          />

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingPhoto(true);
            }}
            onDragLeave={() => setIsDraggingPhoto(false)}
            onDrop={handlePhotoDrop}
            className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition ${
              isDraggingPhoto
                ? 'border-[#1E3A5F] bg-[#EFF6FF]'
                : 'border-[#CFC9BC] bg-[#FAF9F5] hover:border-[#1E3A5F]/60'
            }`}
          >
            <Upload className="mb-2 h-7 w-7 text-[#1E3A5F]" aria-hidden="true" />
            <p className="text-sm font-bold text-[#1A1D23]">행사 현장 사진 1~6장을 끌어다 놓으세요</p>
            <p className="mt-1 text-xs text-[#64748B]">JPG, PNG, WebP · 1600px 자동 최적화 &amp; EXIF 삭제</p>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                disabled={photos.length >= 6}
                className="rounded-lg border border-[#1E3A5F] bg-white px-4 py-1.5 text-xs font-bold text-[#1E3A5F] hover:bg-[#1E3A5F] hover:text-white disabled:opacity-40"
              >
                사진 파일 선택
              </button>
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                disabled={photos.length >= 6}
                className="inline-flex items-center gap-1 rounded-lg border border-[#0F6E6E]/40 bg-[#F0FDFA] px-3 py-1.5 text-xs font-bold text-[#0F6E6E] hover:bg-[#CCFBF1] disabled:opacity-40"
              >
                <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                현장 즉시 촬영
              </button>
            </div>
          </div>

          {photos.length > 0 && (
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {photos.map((photo, idx) => (
                <div
                  key={photo.id}
                  className="group relative overflow-hidden rounded-xl border border-[#DDD8CC] bg-[#F8FAFC]"
                >
                  <img
                    src={photo.safeDataUrl}
                    alt={photo.altText || `업로드된 행사 사진 ${idx + 1}`}
                    className="h-24 w-full object-cover"
                  />
                  <div className="flex items-center justify-between gap-1 px-2 py-1.5 text-[11px]">
                    <span className="truncate font-semibold text-[#334155]">
                      #{idx + 1} {photo.fileName}
                    </span>
                    <button
                      type="button"
                      onClick={() => onRemovePhoto(photo.id)}
                      aria-label={`${photo.fileName} 삭제`}
                      className="rounded p-0.5 text-[#64748B] hover:bg-[#FEE2E2] hover:text-[#B91C1C]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                  {photo.auditStatus === 'audited' && (
                    <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-0.5 rounded-full bg-[#15803D]/90 px-2 py-0.5 text-[10px] font-bold text-white">
                      <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                      점검완료
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="mt-auto space-y-2.5 pt-5">
            {!hasApiKey && (
              <button
                type="button"
                onClick={onOpenSettings}
                className="w-full rounded-xl border border-[#1E3A5F]/30 bg-[#F3F6FA] px-4 py-2.5 text-xs font-bold text-[#1E3A5F] hover:bg-[#E4ECF7]"
              >
                먼저 Google AI Studio API 키 설정하기 →
              </button>
            )}

            <button
              type="button"
              disabled={photos.length === 0 || isAuditing}
              onClick={() => void onRunStage1Audit()}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1E3A5F] px-5 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#162C49] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <ScanSearch className="h-4 w-4" aria-hidden="true" />
              {isAuditing
                ? 'AI 초상권·명찰 병렬 Zoom 점검 중...'
                : 'Stage 1: AI 초상권·개인정보 확대 점검 시작'}
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={photos.length === 0}
                onClick={onGoManualPhotoStep}
                className="rounded-xl border border-[#D4CFC3] bg-white px-3 py-2.5 text-xs font-bold text-[#334155] hover:bg-[#F5F3EE] disabled:opacity-40"
              >
                수동 가림 편집기로
              </button>
              <button
                type="button"
                disabled={isGenerating}
                onClick={() => void onGenerateWithoutPhotos()}
                className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#0F6E6E]/40 bg-[#F0FDFA] px-3 py-2.5 text-xs font-bold text-[#0F6E6E] hover:bg-[#CCFBF1] disabled:opacity-40"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                {isGenerating ? '생성 중...' : '사진 없이 원고만 생성'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
