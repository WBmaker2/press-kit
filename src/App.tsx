import { useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Bell,
  BookmarkPlus,
  CheckCircle2,
  FileDown,
  Globe,
  KeyRound,
  Newspaper,
  PackageCheck,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { EventInputPanel } from './components/EventInputPanel';
import { HistoryDialog } from './components/HistoryDialog';
import { PhotoPrivacyEditor } from './components/PhotoPrivacyEditor';
import { SettingsDialog } from './components/SettingsDialog';
import { HomepageNewsTab } from './components/tabs/HomepageNewsTab';
import { ParentSnsTab } from './components/tabs/ParentSnsTab';
import { PressReleaseTab } from './components/tabs/PressReleaseTab';
import { usePressKitStudio, type WorkflowStep } from './hooks/usePressKitStudio';
import type { StudioChannelTab } from './types/pressKit';

const CHANNEL_TABS: Array<{ id: StudioChannelTab; label: string; sub: string }> = [
  { id: 'press-release', label: '교육청 보도자료 (.hwpx)', sub: '공문 표준 서식' },
  { id: 'homepage-news', label: '홈페이지 포토뉴스', sub: '웹접근성 alt · HTML' },
  { id: 'parent-sns', label: '학부모 알림장 · SNS', sub: '하이클래스 · 인스타' },
];

export default function App() {
  const studio = usePressKitStudio();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleTabKeyDown = (e: React.KeyboardEvent, idx: number) => {
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % CHANNEL_TABS.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + CHANNEL_TABS.length) % CHANNEL_TABS.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = CHANNEL_TABS.length - 1;

    if (nextIdx !== null) {
      e.preventDefault();
      studio.setActiveTab(CHANNEL_TABS[nextIdx].id);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  const stepsMeta: Array<{ num: WorkflowStep; title: string; desc: string; enabled: boolean }> = [
    { num: 1, title: '1. 행사 자료·사진', desc: '계획서(.hwpx/PDF) + 사진', enabled: true },
    {
      num: 2,
      title: '2. 초상권 안전점검',
      desc: 'AI Zoom & 로컬 모자이크',
      enabled: studio.photos.length > 0,
    },
    {
      num: 3,
      title: '3. 3채널 스튜디오',
      desc: '보도자료·포토뉴스·알림장',
      enabled: Boolean(studio.pressKit),
    },
  ];

  return (
    <div className="min-h-dvh pb-16">
      {/* Editorial Top Header */}
      <header className="no-print sticky top-0 z-30 border-b border-[#DDD8CC] bg-[#FAF9F5]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          {/* Brand Wordmark */}
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1E3A5F] text-white shadow-sm">
              <Newspaper className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-serif text-lg font-black tracking-tight text-[#1A1D23]">
                  PressKit
                </h1>
                <span className="rounded-full bg-[#EDF2F7] px-2 py-0.5 text-[10px] font-bold text-[#1E3A5F]">
                  {studio.schoolProfile.schoolName}
                </span>
              </div>
              <p className="text-[11px] font-medium text-[#525B69]">
                학교 특색활동 → 교육청 보도자료 · 포토뉴스 · 알림장 3채널 변환기
              </p>
            </div>
          </div>

          {/* Utility Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void studio.loadDemoScenario()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#0F6E6E]/35 bg-[#F0FDFA] px-3 py-1.5 text-xs font-bold text-[#0F6E6E] transition hover:bg-[#CCFBF1]"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              체험 샘플 불러오기
            </button>

            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4CFC3] bg-white px-3 py-1.5 text-xs font-bold text-[#334155] hover:bg-[#F5F3EE]"
            >
              <Archive className="h-3.5 w-3.5" aria-hidden="true" />
              보관함 ({studio.records.length})
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                studio.apiKey
                  ? 'border-[#1E3A5F]/25 bg-white text-[#1E3A5F] hover:bg-[#F3F6FA]'
                  : 'border-[#F59E0B] bg-[#FFFBEB] text-[#92400E] hover:bg-[#FEF3C7]'
              }`}
            >
              {studio.apiKey ? (
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {studio.apiKey ? '학교 프로필 · API 키' : 'API 키 설정 필요'}
            </button>
          </div>
        </div>

        {/* 3-Step Workflow Stepper */}
        <nav aria-label="홍보 업무 진행 단계" className="border-t border-[#EAE6DC] bg-white/80">
          <ol className="mx-auto grid max-w-7xl grid-cols-3 divide-x divide-[#EAE6DC] px-2 sm:px-6">
            {stepsMeta.map((item) => {
              const isCurrent = studio.step === item.num;
              return (
                <li key={item.num}>
                  <button
                    type="button"
                    disabled={!item.enabled}
                    aria-current={isCurrent ? 'step' : undefined}
                    onClick={() => studio.setStep(item.num)}
                    className={`flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left transition sm:px-4 ${
                      isCurrent
                        ? 'bg-[#F3F6FA] text-[#1E3A5F]'
                        : item.enabled
                          ? 'text-[#334155] hover:bg-[#FAF9F5]'
                          : 'cursor-not-allowed text-[#94A3B8]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-extrabold sm:text-sm">{item.title}</div>
                      <div className="hidden truncate text-[11px] opacity-80 sm:block">
                        {item.desc}
                      </div>
                    </div>
                    {isCurrent && (
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#1E3A5F]" aria-hidden="true" />
                    )}
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>
      </header>

      {/* Main Content Container */}
      <main className="mx-auto max-w-7xl space-y-5 px-4 pt-6 sm:px-6">
        {/* Live Status & Error Banners */}
        {studio.statusMessage && (
          <div
            role="status"
            aria-live="polite"
            className="no-print flex items-center gap-2 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-3 text-xs font-bold text-[#166534]"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{studio.statusMessage}</span>
          </div>
        )}

        {studio.errorMessage && (
          <div
            role="alert"
            className="no-print flex items-center justify-between gap-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs font-bold text-[#991B1B]"
          >
            <span className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              {studio.errorMessage}
            </span>
            <button
              type="button"
              onClick={() => studio.setErrorMessage(null)}
              className="underline"
            >
              닫기
            </button>
          </div>
        )}

        {/* STEP 1 */}
        {studio.step === 1 && (
          <EventInputPanel
            eventInput={studio.eventInput}
            onChangeEventInput={studio.setEventInput}
            photos={studio.photos}
            onUploadPlanFile={studio.handlePlanFileUpload}
            onUploadPhotos={studio.handlePhotoFilesUpload}
            onRemovePhoto={studio.removePhoto}
            onRunStage1Audit={studio.runStage1PhotoAudit}
            onGoManualPhotoStep={() => studio.setStep(2)}
            onGenerateWithoutPhotos={studio.runStage2GeneratePressKit}
            isAuditing={studio.isAuditingPhotos}
            isGenerating={studio.isGenerating}
            hasApiKey={Boolean(studio.apiKey)}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        )}

        {/* STEP 2 */}
        {studio.step === 2 && (
          <PhotoPrivacyEditor
            photos={studio.photos}
            selectedPhotoId={studio.selectedPhotoId}
            onSelectPhoto={studio.setSelectedPhotoId}
            onToggleRisk={studio.toggleRiskApplied}
            onApplyAllRisks={studio.applyAllRisksForPhoto}
            onAddManualBox={studio.addManualRiskBox}
            onDeleteRisk={studio.deleteRiskBox}
            onUpdateRedactionSettings={studio.updatePhotoRedactionSettings}
            onUpdateMetadata={studio.updatePhotoMetadata}
            onRerunStage1Audit={studio.runStage1PhotoAudit}
            onProceedStage2={studio.runStage2GeneratePressKit}
            onBackToInput={() => studio.setStep(1)}
            isAuditing={studio.isAuditingPhotos}
            auditProgress={studio.auditProgress}
            isGenerating={studio.isGenerating}
            unredactedHighRiskCount={studio.unredactedHighRiskCount}
          />
        )}

        {/* STEP 3: 3-Tab Multi-Channel Studio */}
        {studio.step === 3 && studio.pressKit && (
          <section aria-label="3채널 홍보 스튜디오" className="space-y-5">
            {/* Global Guard + Export Header Bar */}
            <div className="no-print press-sheet flex flex-wrap items-center justify-between gap-4 rounded-2xl px-5 py-4">
              <div className="flex flex-wrap items-center gap-3">
                {studio.livePiiCheck.hasRisk ? (
                  <div
                    role="alert"
                    className="inline-flex items-center gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs font-bold text-[#991B1B]"
                  >
                    <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      개인정보(010/이메일 등) {studio.livePiiCheck.findings.length}건 감지 —{' '}
                      {studio.livePiiCheck.findings[0]?.message}
                    </span>
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-2 text-xs font-bold text-[#166534]">
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    연락처 PII 가드 통과 (010 개인번호 없음)
                  </div>
                )}

                <span className="text-xs text-[#525B69]">
                  안전점검 사진 <strong>{studio.photos.length}매</strong> 연동됨
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void studio.saveCurrentToHistory()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4CFC3] bg-white px-3 py-2 text-xs font-bold text-[#334155] hover:bg-[#F5F3EE]"
                >
                  <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  보관함 저장
                </button>
                <button
                  type="button"
                  disabled={studio.isExporting}
                  onClick={() => void studio.exportHwpxOnly()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A5F] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#162C49] disabled:opacity-50"
                >
                  <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
                  보도자료 .hwpx
                </button>
                <button
                  type="button"
                  disabled={studio.isExporting}
                  onClick={() => void studio.exportSafeBundleZip()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F6E6E] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#0B5757] disabled:opacity-50"
                >
                  <PackageCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  일괄 ZIP 패키지
                </button>
              </div>
            </div>

            {/* Fact Check Notes */}
            {studio.pressKit.factCheckNotes.length > 0 && (
              <details className="no-print rounded-xl border border-[#CBD5E1] bg-white px-4 py-3 text-xs">
                <summary className="cursor-pointer font-bold text-[#1E3A5F]">
                  배포 전 사실 확인 체크포인트 ({studio.pressKit.factCheckNotes.length}건)
                </summary>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-[#475569]">
                  {studio.pressKit.factCheckNotes.map((note, idx) => (
                    <li key={idx}>{note}</li>
                  ))}
                </ul>
              </details>
            )}

            {/* Accessible 3-Channel Tablist (Modern Web Guidance) */}
            <div className="no-print border-b border-[#DDD8CC]">
              <div
                role="tablist"
                aria-label="홍보 채널 선택"
                className="flex overflow-x-auto"
              >
                {CHANNEL_TABS.map((tab, idx) => {
                  const selected = studio.activeTab === tab.id;
                  const Icon =
                    tab.id === 'press-release'
                      ? Newspaper
                      : tab.id === 'homepage-news'
                        ? Globe
                        : Bell;
                  return (
                    <button
                      key={tab.id}
                      ref={(el) => {
                        tabRefs.current[idx] = el;
                      }}
                      id={`tab-${tab.id}`}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      tabIndex={selected ? 0 : -1}
                      onKeyDown={(e) => handleTabKeyDown(e, idx)}
                      onClick={() => studio.setActiveTab(tab.id)}
                      className={`flex shrink-0 items-center gap-2 px-5 py-3.5 text-sm font-bold transition ${
                        selected
                          ? 'text-[#1E3A5F]'
                          : 'text-[#64748B] hover:text-[#1A1D23]'
                      }`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                      <span>{tab.label}</span>
                      <span className="hidden rounded bg-[#F1F5F9] px-1.5 py-0.5 text-[10px] font-semibold text-[#475569] md:inline">
                        {tab.sub}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Tab Panels */}
            <div
              role="tabpanel"
              aria-labelledby="tab-press-release"
              hidden={studio.activeTab !== 'press-release'}
            >
              <PressReleaseTab
                profile={studio.schoolProfile}
                draft={studio.pressKit.pressRelease}
                photos={studio.photos}
                onChangeDraft={(nextDraft) =>
                  studio.setPressKit((prev) =>
                    prev ? { ...prev, pressRelease: nextDraft } : prev,
                  )
                }
                onExportHwpx={studio.exportHwpxOnly}
                onExportZip={studio.exportSafeBundleZip}
                isExporting={studio.isExporting}
                hasPhonePiiRisk={studio.contactPhoneValidation.isPersonalMobile}
                onOpenSettings={() => setSettingsOpen(true)}
              />
            </div>

            <div
              role="tabpanel"
              aria-labelledby="tab-homepage-news"
              hidden={studio.activeTab !== 'homepage-news'}
            >
              <HomepageNewsTab
                profile={studio.schoolProfile}
                news={studio.pressKit.homepageNews}
                photos={studio.photos}
                onChangeNews={(nextNews) =>
                  studio.setPressKit((prev) => (prev ? { ...prev, homepageNews: nextNews } : prev))
                }
              />
            </div>

            <div
              role="tabpanel"
              aria-labelledby="tab-parent-sns"
              hidden={studio.activeTab !== 'parent-sns'}
            >
              <ParentSnsTab
                profile={studio.schoolProfile}
                parentSns={studio.pressKit.parentSns}
                photos={studio.photos}
                onChangeParentSns={(nextParentSns) =>
                  studio.setPressKit((prev) =>
                    prev ? { ...prev, parentSns: nextParentSns } : prev,
                  )
                }
              />
            </div>
          </section>
        )}
      </main>

      {/* Native <dialog> Modals */}
      <SettingsDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        apiKey={studio.apiKey}
        onSaveApiKey={studio.updateApiKey}
        profile={studio.schoolProfile}
        onSaveProfile={studio.updateSchoolProfile}
      />

      <HistoryDialog
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        records={studio.records}
        onRestore={studio.restoreHistoryRecord}
        onDelete={(id) => void studio.removeHistoryRecord(id)}
      />
    </div>
  );
}
