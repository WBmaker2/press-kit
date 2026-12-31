import { useEffect, useId, useRef, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  ImagePlus,
  KeyRound,
  Loader2,
  Palette,
  PlugZap,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { TEMPLATE_PRESET_META } from '../services/export/templates/pressSectionXml';
import {
  GEMINI_API_KEY_GUIDE_URL,
  testGeminiApiKey,
  type ApiKeyTestResult,
} from '../services/gemini/geminiClient';
import { compressSchoolLogoFile } from '../services/image/photoMosaicEditor';
import { validateSchoolContactPhone } from '../services/parsers/contactPiiGuard';
import type { PressReleaseTemplatePreset, SchoolPressProfile } from '../types/pressKit';

interface SettingsDialogProps {
  open: boolean;
  onClose: () => void;
  apiKey: string;
  onSaveApiKey: (key: string) => void;
  profile: SchoolPressProfile;
  onSaveProfile: (profile: SchoolPressProfile) => Promise<void>;
}

const PRESET_BRAND_COLORS = ['#1E3A5F', '#0F6E6E', '#14532D', '#4338CA', '#9A3412', '#1F2937'];

export function SettingsDialog({
  open,
  onClose,
  apiKey,
  onSaveApiKey,
  profile,
  onSaveProfile,
}: SettingsDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const phoneHelpId = useId();

  const [draftKey, setDraftKey] = useState(apiKey);
  const [showKey, setShowKey] = useState(false);
  const [draftProfile, setDraftProfile] = useState<SchoolPressProfile>(profile);
  const [savedToast, setSavedToast] = useState(false);
  const [isTestingKey, setIsTestingKey] = useState(false);
  const [keyTestResult, setKeyTestResult] = useState<ApiKeyTestResult | null>(null);

  useEffect(() => {
    setDraftKey(apiKey);
    setDraftProfile(profile);
    setKeyTestResult(null);
  }, [apiKey, profile, open]);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    else if (!open && el.open) el.close();
  }, [open]);

  const phoneCheck = validateSchoolContactPhone(draftProfile.schoolPhone);

  const handleLogoUpload = async (file: File) => {
    try {
      const dataUrl = await compressSchoolLogoFile(file, 256);
      setDraftProfile((prev) => ({ ...prev, logoDataUrl: dataUrl }));
    } catch {
      // ignore invalid image
    }
  };

  const handleTestApiKey = async () => {
    setIsTestingKey(true);
    setKeyTestResult(null);
    try {
      const result = await testGeminiApiKey(draftKey);
      setKeyTestResult(result);
    } finally {
      setIsTestingKey(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (phoneCheck.isPersonalMobile) return;
    onSaveApiKey(draftKey);
    await onSaveProfile(draftProfile);
    setSavedToast(true);
    window.setTimeout(() => {
      setSavedToast(false);
      onClose();
    }, 500);
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      {...({ closedby: 'any' } as Record<string, string>)}
      className="m-auto w-[min(94vw,660px)] max-h-[90dvh] rounded-2xl border border-[#DDD8CC] bg-white p-0 text-[#1A1D23] shadow-2xl"
    >
      <div className="flex items-center justify-between border-b border-[#E7E3D9] bg-[#FAF9F5] px-6 py-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#1E3A5F] text-white">
            <Building2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 id={titleId} className="text-base font-bold text-[#1A1D23]">
              학교 브랜드 프로필 &amp; Gemini API 키 설정
            </h1>
            <p className="text-xs text-[#525B69]">
              모든 설정·교표·API 키는 현재 브라우저(localStorage · IndexedDB)에만 안전하게 보관됩니다.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="설정 창 닫기"
          className="rounded-lg p-2 text-[#525B69] transition hover:bg-[#ECEAE2] hover:text-[#1A1D23]"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5 overflow-y-auto px-6 py-5">
        {/* Gemini API Key Section */}
        <fieldset className="space-y-3 rounded-xl border border-[#E5E1D6] bg-[#FAF9F5] p-4">
          <legend className="flex items-center gap-1.5 px-1 text-sm font-bold text-[#1E3A5F]">
            <KeyRound className="h-4 w-4" aria-hidden="true" />
            Google AI Studio 무료 API 키 (BYOK)
          </legend>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs">
            <span className="text-[#475569]">
              API 키가 없으신가요? Google 계정으로 1분 만에 무료 발급받을 수 있습니다.
            </span>
            <a
              href={GEMINI_API_KEY_GUIDE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[#EDF2F7] px-2.5 py-1 font-bold text-[#1E3A5F] transition hover:bg-[#DCE6F2]"
            >
              Gemini API 키 발급받기
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>

          <div className="space-y-2">
            <label htmlFor="gemini-api-key" className="block text-xs font-semibold text-[#374151]">
              Gemini API Key (<code className="rounded bg-white px-1 py-0.5 text-[11px]">gemini-3.5-flash-lite</code>)
            </label>
            <div className="flex flex-wrap gap-2">
              <input
                id="gemini-api-key"
                name="apiKey"
                type={showKey ? 'text' : 'password'}
                value={draftKey}
                onChange={(e) => {
                  setDraftKey(e.target.value);
                  setKeyTestResult(null);
                }}
                placeholder="AIzaSy... 형태의 Google AI Studio 키 입력"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                className="min-w-[220px] flex-1 rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#1A1D23]"
              />
              <button
                type="button"
                aria-pressed={showKey}
                aria-label={showKey ? 'API 키 숨기기' : 'API 키 보기'}
                onClick={() => setShowKey((prev) => !prev)}
                className="inline-flex items-center gap-1 rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-semibold text-[#334155] hover:bg-[#F1F5F9]"
              >
                {showKey ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                {showKey ? '숨김' : '보기'}
              </button>
              <button
                type="button"
                disabled={isTestingKey || !draftKey.trim()}
                onClick={() => void handleTestApiKey()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#0F6E6E]/40 bg-[#F0FDFA] px-3 py-2 text-xs font-bold text-[#0F6E6E] transition hover:bg-[#CCFBF1] disabled:cursor-not-allowed disabled:opacity-45"
              >
                {isTestingKey ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <PlugZap className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {isTestingKey ? '테스트 중...' : '연결 테스트'}
              </button>
            </div>

            {keyTestResult && (
              <div
                role={keyTestResult.ok ? 'status' : 'alert'}
                aria-live="polite"
                className={`flex items-start gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold ${
                  keyTestResult.ok
                    ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]'
                    : 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
                }`}
              >
                {keyTestResult.ok ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" aria-hidden="true" />
                )}
                <span>{keyTestResult.message}</span>
              </div>
            )}
          </div>
        </fieldset>

        {/* School Press Profile */}
        <fieldset className="space-y-3.5">
          <legend className="text-sm font-bold text-[#1E3A5F]">학교 홍보 기본 정보</legend>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label htmlFor="school-name" className="mb-1 block text-xs font-semibold text-[#374151]">
                학교명 <span aria-hidden="true" className="text-[#B91C1C]">*</span>
              </label>
              <input
                id="school-name"
                type="text"
                required
                value={draftProfile.schoolName}
                onChange={(e) => setDraftProfile({ ...draftProfile, schoolName: e.target.value })}
                className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="edu-office" className="mb-1 block text-xs font-semibold text-[#374151]">
                소속 시도교육청
              </label>
              <input
                id="edu-office"
                type="text"
                value={draftProfile.educationOffice}
                onChange={(e) =>
                  setDraftProfile({ ...draftProfile, educationOffice: e.target.value })
                }
                className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="school-dept" className="mb-1 block text-xs font-semibold text-[#374151]">
                담당 부서
              </label>
              <input
                id="school-dept"
                type="text"
                value={draftProfile.department}
                onChange={(e) => setDraftProfile({ ...draftProfile, department: e.target.value })}
                className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="contact-role" className="mb-1 block text-xs font-semibold text-[#374151]">
                담당자 직함
              </label>
              <input
                id="contact-role"
                type="text"
                value={draftProfile.contactRole}
                onChange={(e) => setDraftProfile({ ...draftProfile, contactRole: e.target.value })}
                className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label htmlFor="school-phone" className="mb-1 block text-xs font-semibold text-[#374151]">
              학교 대표번호 / 행정실·교무실 연락처 <span aria-hidden="true" className="text-[#B91C1C]">*</span>
            </label>
            <input
              id="school-phone"
              type="tel"
              required
              aria-invalid={phoneCheck.isPersonalMobile ? 'true' : undefined}
              aria-describedby={phoneHelpId}
              value={draftProfile.schoolPhone}
              onChange={(e) => setDraftProfile({ ...draftProfile, schoolPhone: e.target.value })}
              className={`w-full rounded-lg border px-3 py-2 text-sm ${
                phoneCheck.isPersonalMobile
                  ? 'border-[#B91C1C] bg-[#FEF2F2] text-[#991B1B]'
                  : 'border-[#CBD5E1] bg-white'
              }`}
            />
            <div id={phoneHelpId} className="mt-1 text-xs">
              {phoneCheck.isPersonalMobile ? (
                <p role="alert" className="flex items-start gap-1.5 font-semibold text-[#B91C1C]">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{phoneCheck.warning}</span>
                </p>
              ) : phoneCheck.warning ? (
                <p className="flex items-start gap-1.5 text-[#B45309]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{phoneCheck.warning}</span>
                </p>
              ) : (
                <p className="flex items-center gap-1 text-[#15803D]">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  학교 공식 유선번호 형식으로 확인되었습니다.
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label htmlFor="school-slogan" className="mb-1 block text-xs font-semibold text-[#374151]">
                학교 비전 / 슬로건
              </label>
              <input
                id="school-slogan"
                type="text"
                value={draftProfile.slogan}
                onChange={(e) => setDraftProfile({ ...draftProfile, slogan: e.target.value })}
                className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="default-preset" className="mb-1 block text-xs font-semibold text-[#374151]">
                기본 교육청 보도자료 서식
              </label>
              <select
                id="default-preset"
                value={draftProfile.defaultTemplatePreset ?? 'standard'}
                onChange={(e) =>
                  setDraftProfile({
                    ...draftProfile,
                    defaultTemplatePreset: e.target.value as PressReleaseTemplatePreset,
                  })
                }
                className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
              >
                {(Object.keys(TEMPLATE_PRESET_META) as PressReleaseTemplatePreset[]).map((key) => (
                  <option key={key} value={key}>
                    {TEMPLATE_PRESET_META[key].label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </fieldset>

        {/* School Branding: Logo + Brand Color + Default Watermark */}
        <fieldset className="space-y-3 rounded-xl border border-[#E5E1D6] bg-[#FAF9F5] p-4">
          <legend className="flex items-center gap-1.5 px-1 text-sm font-bold text-[#1E3A5F]">
            <Palette className="h-4 w-4" aria-hidden="true" />
            학교 브랜드 (교표 로고 · 대표 컬러 · 워터마크)
          </legend>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {draftProfile.logoDataUrl ? (
                <img
                  src={draftProfile.logoDataUrl}
                  alt="학교 교표 미리보기"
                  className="h-12 w-12 rounded-xl border border-[#CBD5E1] bg-white object-contain p-1"
                />
              ) : (
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-dashed border-[#CBD5E1] bg-white text-[11px] font-bold text-[#94A3B8]">
                  교표
                </div>
              )}
              <div className="space-y-1">
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/png,image/svg+xml,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleLogoUpload(f);
                    e.target.value = '';
                  }}
                />
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => logoInputRef.current?.click()}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#1E3A5F]/30 bg-white px-2.5 py-1 text-xs font-bold text-[#1E3A5F] hover:bg-[#F3F6FA]"
                  >
                    <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                    학교 교표 업로드
                  </button>
                  {draftProfile.logoDataUrl && (
                    <button
                      type="button"
                      onClick={() => setDraftProfile({ ...draftProfile, logoDataUrl: undefined })}
                      aria-label="교표 삭제"
                      className="rounded-lg border border-[#E5E1D6] bg-white p-1 text-[#64748B] hover:text-[#B91C1C]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-[#64748B]">카드뉴스 표지 및 A4 복도 포스터에 자동 반영</p>
              </div>
            </div>

            <div className="space-y-1">
              <span className="block text-[11px] font-bold text-[#374151]">학교 대표 브랜드 컬러</span>
              <div className="flex items-center gap-1.5">
                {PRESET_BRAND_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`브랜드 컬러 ${hex}`}
                    onClick={() => setDraftProfile({ ...draftProfile, brandColor: hex })}
                    style={{ backgroundColor: hex }}
                    className={`h-6 w-6 rounded-full border-2 ${
                      (draftProfile.brandColor ?? '#1E3A5F') === hex
                        ? 'scale-110 border-[#0F172A] ring-2 ring-[#0F172A]/20'
                        : 'border-white'
                    }`}
                  />
                ))}
                <input
                  type="color"
                  aria-label="사용자 지정 브랜드 색상"
                  value={draftProfile.brandColor ?? '#1E3A5F'}
                  onChange={(e) => setDraftProfile({ ...draftProfile, brandColor: e.target.value })}
                  className="h-6 w-7 cursor-pointer rounded border border-[#CBD5E1] bg-white p-0.5"
                />
              </div>
            </div>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#334155]">
            <input
              type="checkbox"
              checked={Boolean(draftProfile.applyPhotoWatermark)}
              onChange={(e) =>
                setDraftProfile({ ...draftProfile, applyPhotoWatermark: e.target.checked })
              }
              className="accent-[#1E3A5F]"
            />
            새로 올리는 현장 사진 우하단에 “{draftProfile.schoolName} 홍보자료” 워터마크 기본 적용
          </label>
        </fieldset>

        <div className="flex items-center justify-between border-t border-[#E7E3D9] pt-4">
          <div role="status" aria-live="polite" className="text-xs font-semibold text-[#15803D]">
            {savedToast ? '설정이 안전하게 저장되었습니다.' : ''}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#D4CFC3] bg-white px-4 py-2 text-sm font-semibold text-[#334155] hover:bg-[#F5F3EE]"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={phoneCheck.isPersonalMobile}
              className="rounded-lg bg-[#1E3A5F] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#162C49] disabled:opacity-50"
            >
              설정 저장
            </button>
          </div>
        </div>
      </form>
    </dialog>
  );
}
