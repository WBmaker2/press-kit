import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Clock,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Link2,
  Loader2,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  PressProgramCategory,
  PressPublishStatus,
  SavedPressRecord,
} from '../types/pressKit';

const STATUS_META: Record<PressPublishStatus, { label: string; badge: string }> = {
  draft: { label: '초안 작성', badge: 'bg-[#F1F5F9] text-[#475569]' },
  approved: { label: '내부결재 완료', badge: 'bg-[#FEF3C7] text-[#92400E]' },
  submitted: { label: '교육청 제출', badge: 'bg-[#DBEAFE] text-[#1D4ED8]' },
  published: { label: '언론 보도 완료', badge: 'bg-[#DCFCE7] text-[#15803D]' },
};

const CATEGORY_LABELS: Record<PressProgramCategory, string> = {
  eco: '생태·탄소중립',
  'ai-digital': 'AI·디지털',
  reading: '독서·인문',
  community: '마을·지역연계',
  safety: '안전·인성',
  other: '기타 특색',
};

interface HistoryDialogProps {
  open: boolean;
  onClose: () => void;
  records: SavedPressRecord[];
  onRestore: (record: SavedPressRecord) => void;
  onUpdateRecord: (record: SavedPressRecord) => Promise<void>;
  onDelete: (id: string) => void;
  onExportRecordJson: (record: SavedPressRecord) => void;
  onImportRecordJson: (file: File) => Promise<void>;
  onBuildAnnualReport: (selectedIds: string[]) => Promise<void>;
  isBuildingAnnualReport: boolean;
}

export function HistoryDialog({
  open,
  onClose,
  records,
  onRestore,
  onUpdateRecord,
  onDelete,
  onExportRecordJson,
  onImportRecordJson,
  onBuildAnnualReport,
  isBuildingAnnualReport,
}: HistoryDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [statusFilter, setStatusFilter] = useState<'all' | PressPublishStatus>('all');
  const [query, setQuery] = useState('');
  const [addingMediaForId, setAddingMediaForId] = useState<string | null>(null);
  const [mediaNameInput, setMediaNameInput] = useState('');
  const [mediaUrlInput, setMediaUrlInput] = useState('');

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    else if (!open && el.open) el.close();
  }, [open]);

  const filteredRecords = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records.filter((rec) => {
      const st = rec.publishStatus ?? 'draft';
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      if (q && !rec.eventTitle.toLowerCase().includes(q) && !rec.schoolName.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [records, statusFilter, query]);

  const stats = useMemo(() => {
    const publishedCount = records.filter((r) => r.publishStatus === 'published').length;
    const submittedCount = records.filter(
      (r) => r.publishStatus === 'submitted' || r.publishStatus === 'published',
    ).length;
    const totalArticles = records.reduce((sum, r) => sum + (r.publishedUrls?.length ?? 0), 0);
    return { total: records.length, submittedCount, publishedCount, totalArticles };
  }, [records]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === filteredRecords.length) setSelectedIds([]);
    else setSelectedIds(filteredRecords.map((r) => r.id));
  };

  const handleAddMediaLink = async (rec: SavedPressRecord) => {
    if (!mediaNameInput.trim() && !mediaUrlInput.trim()) return;
    const nextUrls = [
      ...(rec.publishedUrls ?? []),
      {
        mediaName: mediaNameInput.trim() || '지역 언론',
        url: mediaUrlInput.trim(),
        publishedDate: new Date().toISOString().slice(0, 10),
      },
    ];
    await onUpdateRecord({
      ...rec,
      publishStatus: 'published',
      publishedUrls: nextUrls,
    });
    setMediaNameInput('');
    setMediaUrlInput('');
    setAddingMediaForId(null);
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      {...({ closedby: 'any' } as Record<string, string>)}
      className="m-auto w-[min(96vw,820px)] max-h-[90dvh] rounded-2xl border border-[#DDD8CC] bg-white p-0 text-[#1A1D23] shadow-2xl"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#E7E3D9] bg-[#FAF9F5] px-6 py-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0F6E6E] text-white">
            <FolderOpen className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 id={titleId} className="text-base font-bold">
              학교 홍보 성과 아카이브 · 연간 성과보고서 취합
            </h1>
            <p className="text-xs text-[#525B69]">
              보도자료 배포 상태·언론 게재 링크 추적, 인수인계 백업(.presskit.json) 및 연말 성과보고서(.hwpx) 통합 생성
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="보관함 닫기"
          className="rounded-lg p-2 text-[#525B69] hover:bg-[#ECEAE2]"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {/* Performance Summary Dashboard Bar */}
      <div className="grid grid-cols-2 gap-2.5 border-b border-[#EAE6DC] bg-[#F8FAFC] px-6 py-3 sm:grid-cols-4">
        <div className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2">
          <div className="flex items-center gap-1 text-[11px] font-semibold text-[#64748B]">
            <BarChart3 className="h-3.5 w-3.5 text-[#1E3A5F]" aria-hidden="true" />
            누적 홍보 기록
          </div>
          <p className="mt-0.5 text-lg font-extrabold text-[#1E3A5F]">{stats.total}건</p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2">
          <div className="text-[11px] font-semibold text-[#64748B]">교육청 제출 이상</div>
          <p className="mt-0.5 text-lg font-extrabold text-[#1D4ED8]">{stats.submittedCount}건</p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2">
          <div className="text-[11px] font-semibold text-[#64748B]">언론 보도 완료</div>
          <p className="mt-0.5 text-lg font-extrabold text-[#15803D]">{stats.publishedCount}건</p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2">
          <div className="text-[11px] font-semibold text-[#64748B]">등록된 기사 링크</div>
          <p className="mt-0.5 text-lg font-extrabold text-[#0F6E6E]">{stats.totalArticles}건</p>
        </div>
      </div>

      {/* Filter, Search, Import, Annual Report Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAE6DC] bg-white px-6 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#94A3B8]"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="보도자료 검색"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="행사 제목 검색..."
              className="w-40 rounded-lg border border-[#D4CFC3] py-1.5 pl-8 pr-2.5 text-xs"
            />
          </div>

          <select
            aria-label="배포 상태 필터"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | PressPublishStatus)}
            className="rounded-lg border border-[#D4CFC3] bg-white px-2 py-1.5 text-xs font-semibold"
          >
            <option value="all">전체 상태</option>
            {(Object.keys(STATUS_META) as PressPublishStatus[]).map((st) => (
              <option key={st} value={st}>
                {STATUS_META[st].label}
              </option>
            ))}
          </select>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.presskit.json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void onImportRecordJson(file);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1 rounded-lg border border-[#D4CFC3] bg-white px-2.5 py-1.5 text-xs font-bold text-[#334155] hover:bg-[#F5F3EE]"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            백업 불러오기
          </button>

          {filteredRecords.length > 0 && (
            <button
              type="button"
              onClick={toggleSelectAll}
              className="text-xs font-semibold text-[#1E3A5F] underline"
            >
              {selectedIds.length === filteredRecords.length ? '선택 해제' : '전체 선택'}
            </button>
          )}
        </div>

        <button
          type="button"
          disabled={selectedIds.length === 0 || isBuildingAnnualReport}
          onClick={() => void onBuildAnnualReport(selectedIds)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A5F] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#162C49] disabled:opacity-45"
        >
          {isBuildingAnnualReport ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          선택 {selectedIds.length}건 → 연간 성과보고서 (.hwpx)
        </button>
      </div>

      {/* Records List */}
      <div className="max-h-[52dvh] space-y-3 overflow-y-auto p-6">
        {filteredRecords.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#D4CFC3] bg-[#FAF9F5] px-6 py-12 text-center">
            <FileText className="mx-auto mb-2.5 h-8 w-8 text-[#94A3B8]" aria-hidden="true" />
            <p className="text-sm font-semibold text-[#334155]">조건에 맞는 홍보 기록이 없습니다.</p>
            <p className="mt-1 text-xs text-[#64748B]">
              스튜디오에서 [보관함 저장]을 누르거나 `.presskit.json` 백업을 불러오세요.
            </p>
          </div>
        ) : (
          filteredRecords.map((rec) => {
            const checked = selectedIds.includes(rec.id);
            const pubStatus = rec.publishStatus ?? 'draft';
            const category = rec.category ?? 'eco';
            return (
              <div
                key={rec.id}
                className={`space-y-2.5 rounded-xl border p-4 transition ${
                  checked
                    ? 'border-[#1E3A5F] bg-[#F3F6FA]/60'
                    : 'border-[#E5E1D6] bg-white hover:border-[#1E3A5F]/40'
                }`}
              >
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    aria-label={`${rec.eventTitle} 연간 보고서 포함 선택`}
                    checked={checked}
                    onChange={() => toggleSelect(rec.id)}
                    className="mt-1 h-4 w-4 accent-[#1E3A5F]"
                  />
                  {rec.photoMeta[0]?.safeDataUrl && (
                    <img
                      src={rec.photoMeta[0].safeDataUrl}
                      alt=""
                      className="h-14 w-20 shrink-0 rounded-lg border border-[#DDD8CC] object-cover"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <select
                        aria-label={`${rec.eventTitle} 배포 상태`}
                        value={pubStatus}
                        onChange={(e) =>
                          void onUpdateRecord({
                            ...rec,
                            publishStatus: e.target.value as PressPublishStatus,
                          })
                        }
                        className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${STATUS_META[pubStatus].badge}`}
                      >
                        {(Object.keys(STATUS_META) as PressPublishStatus[]).map((st) => (
                          <option key={st} value={st}>
                            {STATUS_META[st].label}
                          </option>
                        ))}
                      </select>

                      <select
                        aria-label={`${rec.eventTitle} 영역`}
                        value={category}
                        onChange={(e) =>
                          void onUpdateRecord({
                            ...rec,
                            category: e.target.value as PressProgramCategory,
                          })
                        }
                        className="rounded-full bg-[#EDF2F7] px-2 py-0.5 text-[11px] font-semibold text-[#1E3A5F]"
                      >
                        {(Object.keys(CATEGORY_LABELS) as PressProgramCategory[]).map((cat) => (
                          <option key={cat} value={cat}>
                            {CATEGORY_LABELS[cat]}
                          </option>
                        ))}
                      </select>

                      <span className="inline-flex items-center gap-1 text-[#64748B]">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        {new Date(rec.savedAt).toLocaleDateString('ko-KR')}
                      </span>
                    </div>

                    <p className="mt-1 truncate text-sm font-bold text-[#1A1D23]">{rec.eventTitle}</p>
                    <p className="mt-0.5 text-xs text-[#525B69]">
                      안전사진 {rec.photoMeta.length}매 · 가림{' '}
                      {rec.photoMeta.reduce((sum, p) => sum + p.appliedRiskCount, 0)}건
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onRestore(rec);
                        onClose();
                      }}
                      className="rounded-lg bg-[#1E3A5F] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#162C49]"
                    >
                      복원
                    </button>
                    <button
                      type="button"
                      title="언론 보도 기사 링크 추가"
                      aria-label="기사 링크 추가"
                      onClick={() =>
                        setAddingMediaForId((curr) => (curr === rec.id ? null : rec.id))
                      }
                      className="rounded-lg border border-[#E5E1D6] p-1.5 text-[#0F6E6E] hover:bg-[#F0FDFA]"
                    >
                      <Link2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      title="인수인계용 .presskit.json 백업"
                      aria-label={`${rec.eventTitle} JSON 백업`}
                      onClick={() => onExportRecordJson(rec)}
                      className="rounded-lg border border-[#E5E1D6] p-1.5 text-[#334155] hover:bg-[#F1F5F9]"
                    >
                      <Download className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(rec.id)}
                      aria-label={`${rec.eventTitle} 삭제`}
                      className="rounded-lg border border-[#E5E1D6] p-1.5 text-[#64748B] hover:border-[#FECACA] hover:bg-[#FEF2F2] hover:text-[#B91C1C]"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* Published Article Links */}
                {rec.publishedUrls && rec.publishedUrls.length > 0 && (
                  <div className="ml-7 flex flex-wrap items-center gap-1.5">
                    {rec.publishedUrls.map((article, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-semibold text-[#065F46]"
                      >
                        {article.url ? (
                          <a
                            href={article.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 hover:underline"
                          >
                            {article.mediaName}
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                        ) : (
                          article.mediaName
                        )}
                      </span>
                    ))}
                  </div>
                )}

                {addingMediaForId === rec.id && (
                  <div className="ml-7 flex flex-wrap items-center gap-2 rounded-lg bg-[#FAF9F5] p-2.5 text-xs">
                    <input
                      type="text"
                      value={mediaNameInput}
                      onChange={(e) => setMediaNameInput(e.target.value)}
                      placeholder="매체명 (예: 경기일보)"
                      className="w-36 rounded border border-[#CBD5E1] bg-white px-2.5 py-1"
                    />
                    <input
                      type="url"
                      value={mediaUrlInput}
                      onChange={(e) => setMediaUrlInput(e.target.value)}
                      placeholder="보도 기사 URL (https://...)"
                      className="min-w-[180px] flex-1 rounded border border-[#CBD5E1] bg-white px-2.5 py-1"
                    />
                    <button
                      type="button"
                      onClick={() => void handleAddMediaLink(rec)}
                      className="inline-flex items-center gap-1 rounded bg-[#0F6E6E] px-2.5 py-1 font-bold text-white"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      실적 등록
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </dialog>
  );
}
