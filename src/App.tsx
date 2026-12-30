import { useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Award,
  Bell,
  BookmarkPlus,
  CheckCircle2,
  FileDown,
  Globe,
  Images,
  KeyRound,
  Newspaper,
  PackageCheck,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { EdufineDraftDialog } from './components/EdufineDraftDialog';
import { EventInputPanel } from './components/EventInputPanel';
import { HistoryDialog } from './components/HistoryDialog';
import { PhotoPrivacyEditor } from './components/PhotoPrivacyEditor';
import { QualityAuditPanel } from './components/QualityAuditPanel';
import { SettingsDialog } from './components/SettingsDialog';
import { CardNewsTab } from './components/tabs/CardNewsTab';
import { CaseStudyTab } from './components/tabs/CaseStudyTab';
import { HomepageNewsTab } from './components/tabs/HomepageNewsTab';
import { ParentSnsTab } from './components/tabs/ParentSnsTab';
import { PressReleaseTab } from './components/tabs/PressReleaseTab';
import { usePressKitStudio, type WorkflowStep } from './hooks/usePressKitStudio';
import type { StudioChannelTab } from './types/pressKit';

const CHANNEL_TABS: Array<{ id: StudioChannelTab; label: string; sub: string }> = [
  { id: 'press-release', label: '교육청 보도자료', sub: '사진내장 .hwpx' },
  { id: 'homepage-news', label: '홈페이지 포토뉴스', sub: '웹접근성 alt' },
  { id: 'parent-sns', label: '학부모 알림장·SNS', sub: '다국어 번역' },
  { id: 'case-study', label: '우수사례 원고', sub: '공모·장학자료' },
  { id: 'card-news', label: '카드뉴스·A4포스터', sub: '로컬 PNG' },
];

export default function App() {
  const studio = usePressKitStudio();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [edufineOpen, setEdufineOpen] = useState(false);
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
    { num: 1, title: '1. 행사 자료·음성·사진', desc: '계획서 + 현장녹음 + 사진', enabled: true },
    {
      num: 2,
      title: '2. 초상권·사진 보정',
      desc: 'Zoom · 모자이크/스티커 · 밝기',
      enabled: studio.photos.length > 0,
    },
    {
      num: 3,
      title: '3. 5채널 홍보 스튜디오',
      desc: '보도·포토·다국어·우수사례·카드뉴스',
      enabled: Boolean(studio.pressKit),
    },
  ];

  return (
    <div className="min-h-dvh pb-16">
      <header className="no-print sticky top-0 z-30 border-b border-[#DDD8CC] bg-[#FAF9F5]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            {studio.schoolProfile.logoDataUrl ? (
              <img
                src={studio.schoolProfile.logoDataUrl}
                alt={`${studio.schoolProfile.schoolName} 교표`}
                className="h-10 w-10 rounded-xl border border-[#DDD8CC] bg-white object-contain p-1 shadow-sm"
              />
            ) : (
              <div
                style={{ backgroundColor: studio.schoolProfile.brandColor || '#1E3A5F' }}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-white shadow-sm"
              >
                <Newspaper className="h-5 w-5" aria-hidden="true" />
              </div>
            )}
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-serif text-lg font-black tracking-tight text-[#1A1D23]">
                  PressKit
                </h1>
                <span className="rounded-full bg-[#EDF2F7] px-2 py-0.5 text-[10px] font-bold text-[#1E3A5F]">
                  {studio.schoolProfile.schoolName}
                </span>
                <span className="hidden rounded-full bg-[#CCFBF1] px-2 py-0.5 text-[10px] font-bold text-[#0F6E6E] sm:inline">
                  v3.0 학교 홍보 허브
                </span>
              </div>
              <p className="text-[11px] font-medium text-[#525B69]">
                음성 전사 · 초상권 보호 · 품질 검수 · 보도자료(.hwpx) · K-에듀파인 기안 · 카드뉴스/A4포스터
              </p>
            </div>
          </div>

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
              성과 아카이브 ({studio.records.length})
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
              {studio.apiKey ? '브랜드 · API 키' : 'API 키 설정 필요'}
            </button>
          </div>
        </div>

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
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#1E3A5F]"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-4 pt-6 sm:px-6">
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
            apiKey={studio.apiKey}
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
            onUpdateRiskBox={studio.updateRiskBox}
            onDeleteRisk={studio.deleteRiskBox}
            onReplaceRisks={studio.replacePhotoRisks}
            onUpdateRedactionSettings={studio.updatePhotoRedactionSettings}
            onUpdatePhotoAdjustments={studio.updatePhotoAdjustments}
            onUpdateMetadata={studio.updatePhotoMetadata}
            onRerunStage1Audit={studio.runStage1PhotoAudit}
            onRerunSinglePhotoAudit={studio.runSinglePhotoAudit}
            onCancelAudit={studio.cancelStage1Audit}
            onProceedStage2={studio.runStage2GeneratePressKit}
            onBackToInput={() => studio.setStep(1)}
            isAuditing={studio.isAuditingPhotos}
            auditProgress={studio.auditProgress}
            isGenerating={studio.isGenerating}
            unredactedHighRiskCount={studio.unredactedHighRiskCount}
          />
        )}

        {/* STEP 3 */}
        {studio.step === 3 && studio.pressKit && (
          <section aria-label="5채널 홍보 스튜디오" className="space-y-4">
            <div className="no-print press-sheet flex flex-wrap items-center justify-between gap-4 rounded-2xl px-5 py-4">
              <div className="flex flex-wrap items-center gap-3">
                {studio.livePiiCheck.hasRisk ? (
                  <div
                    role="alert"
                    className="inline-flex flex-wrap items-center gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs font-bold text-[#991B1B]"
                  >
                    <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      개인정보 {studio.livePiiCheck.findings.length}건 감지 —{' '}
                      {studio.livePiiCheck.findings[0]?.message}
                    </span>
                    {studio.livePiiCheck.hasStudentName && (
                      <button
                        type="button"
                        onClick={studio.anonymizeAllDraftStudentNames}
                        className="inline-flex items-center gap-1 rounded bg-[#B91C1C] px-2 py-0.5 text-[11px] text-white hover:bg-[#991B1B]"
                      >
                        <UserCheck className="h-3 w-3" aria-hidden="true" />
                        학생 실명 일괄 익명화
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-2 text-xs font-bold text-[#166534]">
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    연락처·학생 실명 PII 가드 통과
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
                  올인원 ZIP
                </button>
              </div>
            </div>

            {/* Editorial Quality & Public Language Audit Panel */}
            {studio.qualityReport && (
              <QualityAuditPanel
                report={studio.qualityReport}
                isPolishing={studio.isRewriting}
                onAutoPolishWithAi={() =>
                  void studio.runRewriteLead(
                    '행정 개조식 표현(~하고자 함 등)과 과장 수식어를 모두 제거하고, 육하원칙이 살아있는 명료한 공공 보도자료 기사체로 순화해줘.',
                  )
                }
              />
            )}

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

            {/* Accessible 5-Channel Tablist */}
            <div className="no-print border-b border-[#DDD8CC]">
              <div role="tablist" aria-label="홍보 채널 선택" className="flex overflow-x-auto">
                {CHANNEL_TABS.map((tab, idx) => {
                  const selected = studio.activeTab === tab.id;
                  const Icon =
                    tab.id === 'press-release'
                      ? Newspaper
                      : tab.id === 'homepage-news'
                        ? Globe
                        : tab.id === 'parent-sns'
                          ? Bell
                          : tab.id === 'case-study'
                            ? Award
                            : Images;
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
                      className={`flex shrink-0 items-center gap-2 px-4 py-3.5 text-sm font-bold transition ${
                        selected ? 'text-[#1E3A5F]' : 'text-[#64748B] hover:text-[#1A1D23]'
                      }`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                      <span>{tab.label}</span>
                      <span className="hidden rounded bg-[#F1F5F9] px-1.5 py-0.5 text-[10px] font-semibold text-[#475569] xl:inline">
                        {tab.sub}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div
              role="tabpanel"
              aria-labelledby="tab-press-release"
              hidden={studio.activeTab !== 'press-release'}
            >
              <PressReleaseTab
                profile={studio.schoolProfile}
                draft={studio.pressKit.pressRelease}
                photos={studio.photos}
                hwpxOptions={studio.hwpxOptions}
                onChangeHwpxOptions={studio.setHwpxOptions}
                onChangeDraft={(nextDraft) =>
                  studio.setPressKit((prev) =>
                    prev ? { ...prev, pressRelease: nextDraft } : prev,
                  )
                }
                onExportHwpx={studio.exportHwpxOnly}
                onExportZip={studio.exportSafeBundleZip}
                onSuggestHeadlines={studio.runSuggestHeadlines}
                headlineSuggestions={studio.headlineSuggestions}
                isSuggestingHeadlines={studio.isSuggestingHeadlines}
                onRewriteLead={studio.runRewriteLead}
                isRewritingLead={studio.isRewriting}
                isExporting={studio.isExporting}
                hasPhonePiiRisk={studio.contactPhoneValidation.isPersonalMobile}
                onOpenSettings={() => setSettingsOpen(true)}
                onOpenEdufineDraft={() => setEdufineOpen(true)}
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
                onTranslateNotice={studio.runTranslateNotice}
                onRewriteNotice={studio.runRewriteNotice}
                isTranslating={studio.isTranslating}
                isRewriting={studio.isRewriting}
              />
            </div>

            <div
              role="tabpanel"
              aria-labelledby="tab-case-study"
              hidden={studio.activeTab !== 'case-study'}
            >
              <CaseStudyTab
                profile={studio.schoolProfile}
                caseStudy={studio.pressKit.caseStudy}
                onChangeCaseStudy={(nextCase) =>
                  studio.setPressKit((prev) => (prev ? { ...prev, caseStudy: nextCase } : prev))
                }
                onExportCaseStudyHwpx={studio.exportCaseStudyHwpx}
                isExporting={studio.isExporting}
              />
            </div>

            <div
              role="tabpanel"
              aria-labelledby="tab-card-news"
              hidden={studio.activeTab !== 'card-news'}
            >
              {studio.activeTab === 'card-news' && (
                <CardNewsTab
                  profile={studio.schoolProfile}
                  pressKit={studio.pressKit}
                  photos={studio.photos}
                  onSlidesRendered={studio.setRenderedCardSlides}
                  onExportA4Poster={studio.exportSchoolA4Poster}
                  isExporting={studio.isExporting}
                />
              )}
            </div>
          </section>
        )}
      </main>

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
        onUpdateRecord={studio.updateHistoryRecord}
        onDelete={(id) => void studio.removeHistoryRecord(id)}
        onExportRecordJson={studio.exportRecordJson}
        onImportRecordJson={studio.importRecordJson}
        onBuildAnnualReport={studio.buildAnnualReportFromRecords}
        isBuildingAnnualReport={studio.isBuildingAnnualReport}
      />

      {studio.pressKit && (
        <EdufineDraftDialog
          open={edufineOpen}
          onClose={() => setEdufineOpen(false)}
          profile={studio.schoolProfile}
          eventInput={studio.eventInput}
          pressRelease={studio.pressKit.pressRelease}
          photos={studio.photos}
          onDownloadHwpx={studio.exportEdufineDraftHwpx}
          isExporting={studio.isExporting}
        />
      )}
    </div>
  );
}
