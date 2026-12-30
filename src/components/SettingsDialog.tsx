import { useEffect, useId, useRef, useState } from 'react';
import { AlertTriangle, Building2, CheckCircle2, Eye, EyeOff, KeyRound, ShieldAlert, X } from 'lucide-react';
import { TEMPLATE_PRESET_META } from '../services/export/templates/pressSectionXml';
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

export function SettingsDialog({
  open,
  onClose,
  apiKey,
  onSaveApiKey,
  profile,
  onSaveProfile,
}: SettingsDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const phoneHelpId = useId();

  const [draftKey, setDraftKey] = useState(apiKey);
  const [showKey, setShowKey] = useState(false);
  const [draftProfile, setDraftProfile] = useState<SchoolPressProfile>(profile);
  const [savedToast, setSavedToast] = useState(false);

  useEffect(() => {
    setDraftKey(apiKey);
    setDraftProfile(profile);
  }, [apiKey, profile, open]);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (open && !el.open) {
      el.showModal();
    } else if (!open && el.open) {
      el.close();
    }
  }, [open]);

  // Fallback light-dismiss for browsers without `closedby`
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;

    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    const onDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) dialog.close();
    };
    dialog.addEventListener('pointerdown', onDown);
    dialog.addEventListener('pointerup', onUp);
    return () => {
      dialog.removeEventListener('pointerdown', onDown);
      dialog.removeEventListener('pointerup', onUp);
    };
  }, []);

  const phoneCheck = validateSchoolContactPhone(draftProfile.schoolPhone);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (phoneCheck.isPersonalMobile) {
      return;
    }
    onSaveApiKey(draftKey);
    await onSaveProfile(draftProfile);
    setSavedToast(true);
    window.setTimeout(() => {
      setSavedToast(false);
      onClose();
    }, 550);
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      {...({ closedby: 'any' } as Record<string, string>)}
      className="m-auto w-[min(94vw,640px)] max-h-[90dvh] rounded-2xl border border-[#DDD8CC] bg-white p-0 text-[#1A1D23] shadow-2xl"
    >
      <div className="flex items-center justify-between border-b border-[#E7E3D9] bg-[#FAF9F5] px-6 py-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#1E3A5F] text-white">
            <Building2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 id={titleId} className="text-base font-bold text-[#1A1D23]">
              학교 홍보 프로필 & Gemini API 키 설정
            </h1>
            <p className="text-xs text-[#525B69]">
              모든 설정과 API 키는 현재 브라우저(localStorage · IndexedDB)에만 안전하게 보관됩니다.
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

      <form onSubmit={handleSubmit} className="space-y-6 overflow-y-auto px-6 py-5">
        {/* Gemini API Key Section */}
        <fieldset className="space-y-3 rounded-xl border border-[#E5E1D6] bg-[#FAF9F5] p-4">
          <legend className="flex items-center gap-1.5 px-1 text-sm font-bold text-[#1E3A5F]">
            <KeyRound className="h-4 w-4" aria-hidden="true" />
            Google AI Studio 무료 API 키 (BYOK)
          </legend>
          <div className="space-y-1.5">
            <label htmlFor="gemini-api-key" className="block text-xs font-semibold text-[#374151]">
              Gemini API Key (<code className="rounded bg-white px-1 py-0.5 text-[11px]">gemini-3.5-flash-lite</code>)
            </label>
            <div className="flex gap-2">
              <input
                id="gemini-api-key"
                name="apiKey"
                type={showKey ? 'text' : 'password'}
                value={draftKey}
                onChange={(e) => setDraftKey(e.target.value)}
                placeholder="AIzaSy... 형태의 Google AI Studio 키 입력"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                className="flex-1 rounded-lg border border-[#CBD5E1] bg-white px-3 py-2.5 text-sm text-[#1A1D23] placeholder:text-[#94A3B8]"
              />
              <button
                type="button"
                aria-pressed={showKey}
                aria-label={showKey ? 'API 키 숨기기' : 'API 키 보기'}
                onClick={() => setShowKey((prev) => !prev)}
                className="inline-flex items-center gap-1 rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-semibold text-[#334155] hover:bg-[#F1F5F9]"
              >
                {showKey ? (
                  <>
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                    숨김
                  </>
                ) : (
                  <>
                    <Eye className="h-4 w-4" aria-hidden="true" />
                    보기
                  </>
                )}
              </button>
            </div>
            <p className="text-xs text-[#64748B]">
              키가 없어도 상단 <strong>체험 샘플 불러오기</strong>로 로컬 모자이크 편집기와 .hwpx 생성을 테스트할 수 있습니다.
            </p>
          </div>
        </fieldset>

        {/* School Press Profile Section */}
        <fieldset className="space-y-4">
          <legend className="text-sm font-bold text-[#1E3A5F]">학교 홍보 기본 정보 (보도자료 헤더 자동 반영)</legend>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="school-name" className="mb-1 block text-xs font-semibold text-[#374151]">
                학교명 <span aria-hidden="true" className="text-[#B91C1C]">*</span>
              </label>
              <input
                id="school-name"
                name="schoolName"
                type="text"
                required
                value={draftProfile.schoolName}
                onChange={(e) => setDraftProfile({ ...draftProfile, schoolName: e.target.value })}
                placeholder="예: 한빛초등학교"
                className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="edu-office" className="mb-1 block text-xs font-semibold text-[#374151]">
                소속 시도교육청
              </label>
              <input
                id="edu-office"
                name="educationOffice"
                type="text"
                value={draftProfile.educationOffice}
                onChange={(e) =>
                  setDraftProfile({ ...draftProfile, educationOffice: e.target.value })
                }
                placeholder="예: 경기도교육청"
                className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="school-dept" className="mb-1 block text-xs font-semibold text-[#374151]">
                담당 부서
              </label>
              <input
                id="school-dept"
                name="department"
                type="text"
                value={draftProfile.department}
                onChange={(e) => setDraftProfile({ ...draftProfile, department: e.target.value })}
                placeholder="예: 교무기획부"
                className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="contact-role" className="mb-1 block text-xs font-semibold text-[#374151]">
                담당자 직함 (실명 노출 지양)
              </label>
              <input
                id="contact-role"
                name="contactRole"
                type="text"
                value={draftProfile.contactRole}
                onChange={(e) => setDraftProfile({ ...draftProfile, contactRole: e.target.value })}
                placeholder="예: 홍보담당 교사"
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
              name="schoolPhone"
              type="tel"
              required
              aria-invalid={phoneCheck.isPersonalMobile ? 'true' : undefined}
              aria-describedby={phoneHelpId}
              value={draftProfile.schoolPhone}
              onChange={(e) => setDraftProfile({ ...draftProfile, schoolPhone: e.target.value })}
              placeholder="예: 031-555-0190 (교사 개인 010 번호 입력 차단)"
              className={`w-full rounded-lg border px-3 py-2 text-sm ${
                phoneCheck.isPersonalMobile
                  ? 'border-[#B91C1C] bg-[#FEF2F2] text-[#991B1B]'
                  : 'border-[#CBD5E1] bg-white'
              }`}
            />
            <div id={phoneHelpId} className="mt-1.5 text-xs">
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
                  학교 공식 유선번호 형식으로 안전하게 확인되었습니다.
                </p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="school-slogan" className="mb-1 block text-xs font-semibold text-[#374151]">
              학교 교육 비전 / 슬로건
            </label>
            <input
              id="school-slogan"
              name="slogan"
              type="text"
              value={draftProfile.slogan}
              onChange={(e) => setDraftProfile({ ...draftProfile, slogan: e.target.value })}
              placeholder="예: 배움과 나눔으로 함께 성장하는 행복한 학교"
              className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="default-preset" className="mb-1 block text-xs font-semibold text-[#374151]">
              기본 교육청 보도자료 서식 프리셋
            </label>
            <select
              id="default-preset"
              name="defaultTemplatePreset"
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
              className="rounded-lg bg-[#1E3A5F] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#162C49] disabled:cursor-not-allowed disabled:opacity-50"
            >
              설정 저장
            </button>
          </div>
        </div>
      </form>
    </dialog>
  );
}
