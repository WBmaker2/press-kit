export type PiiWarningType = 'mobile_phone' | 'resident_id' | 'personal_email';

export interface ContactPiiFinding {
  type: PiiWarningType;
  matchedText: string;
  fieldLabel: string;
  message: string;
  suggestion: string;
}

export interface ContactPiiCheckResult {
  hasRisk: boolean;
  hasMobilePhone: boolean;
  findings: ContactPiiFinding[];
}

// Matches Korean personal mobile numbers: 010-1234-5678, 010 1234 5678, 010.1234.5678, 01012345678, 011/016/017/018/019
const MOBILE_PHONE_REGEX = /\b01[016789](?:[\s.-]?\d{3,4})(?:[\s.-]?\d{4})\b/g;

// Matches Korean Resident Registration Number pattern: 6 digits - [1-4]6 digits
const RESIDENT_ID_REGEX = /\b\d{6}[-\s]?[1-4]\d{6}\b/g;

// Matches typical personal email domains (naver, gmail, daum, hanmail, kakao, nate) rather than korea.kr / school domain
const PERSONAL_EMAIL_REGEX =
  /\b[A-Za-z0-9._%+-]+@(?:naver\.com|gmail\.com|daum\.net|hanmail\.net|kakao\.com|nate\.com)\b/gi;

// Standard Korean landline/school main number (02, 031~064, 070)
const SCHOOL_LANDLINE_REGEX = /^(?:02|0[3-6][1-5]|070)[-\s.]?\d{3,4}[-\s.]?\d{4}$/;

/**
 * Checks a single contact phone field (e.g., 보도자료 담당자 연락처) for personal mobile numbers.
 */
export function validateSchoolContactPhone(phone: string): {
  isValidSchoolPhone: boolean;
  isPersonalMobile: boolean;
  warning?: string;
  suggestedFormat: string;
} {
  const trimmed = phone.trim();
  const suggestedFormat = '031-000-0000 (학교 대표번호 또는 교무실·행정실 내선)';

  if (!trimmed) {
    return {
      isValidSchoolPhone: false,
      isPersonalMobile: false,
      warning: '학교 대표번호 또는 행정실·교무실 연락처를 입력해주세요.',
      suggestedFormat,
    };
  }

  MOBILE_PHONE_REGEX.lastIndex = 0;
  if (MOBILE_PHONE_REGEX.test(trimmed)) {
    return {
      isValidSchoolPhone: false,
      isPersonalMobile: true,
      warning:
        '교사 개인 휴대폰 번호(010)는 대외 보도자료에 노출할 수 없습니다. 학교 대표번호(예: 031-000-0000)나 교무실·행정실 번호로 변경해주세요.',
      suggestedFormat,
    };
  }

  if (!SCHOOL_LANDLINE_REGEX.test(trimmed)) {
    return {
      isValidSchoolPhone: false,
      isPersonalMobile: false,
      warning:
        '지역번호가 포함된 학교 대표번호 형식(예: 02-123-4567, 031-123-4567)을 권장합니다.',
      suggestedFormat,
    };
  }

  return {
    isValidSchoolPhone: true,
    isPersonalMobile: false,
    suggestedFormat,
  };
}

/**
 * Scans arbitrary text fields (press release body, contact line, parent notice) for leaked personal PII.
 */
export function scanTextForContactPii(
  fields: Array<{ label: string; text: string }>,
): ContactPiiCheckResult {
  const findings: ContactPiiFinding[] = [];

  for (const field of fields) {
    const content = field.text || '';

    MOBILE_PHONE_REGEX.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = MOBILE_PHONE_REGEX.exec(content)) !== null) {
      findings.push({
        type: 'mobile_phone',
        matchedText: m[0],
        fieldLabel: field.label,
        message: `[${field.label}]에서 개인 휴대폰 번호(${m[0]})가 감지되었습니다.`,
        suggestion: '학교 대표번호 또는 담당 부서 유선번호(예: 031-000-0000)로 대체하세요.',
      });
    }

    RESIDENT_ID_REGEX.lastIndex = 0;
    while ((m = RESIDENT_ID_REGEX.exec(content)) !== null) {
      findings.push({
        type: 'resident_id',
        matchedText: m[0],
        fieldLabel: field.label,
        message: `[${field.label}]에서 주민등록번호 형식이 감지되었습니다.`,
        suggestion: '즉시 삭제하세요.',
      });
    }

    PERSONAL_EMAIL_REGEX.lastIndex = 0;
    while ((m = PERSONAL_EMAIL_REGEX.exec(content)) !== null) {
      findings.push({
        type: 'personal_email',
        matchedText: m[0],
        fieldLabel: field.label,
        message: `[${field.label}]에서 개인 이메일(${m[0]})이 감지되었습니다.`,
        suggestion: '공식 기관 이메일(@korea.kr 등) 또는 학교 대표 연락처 사용을 권장합니다.',
      });
    }
  }

  return {
    hasRisk: findings.length > 0,
    hasMobilePhone: findings.some((f) => f.type === 'mobile_phone'),
    findings,
  };
}

/**
 * Replaces detected 010 personal mobile numbers in text with the configured school phone number
 * (or a safe placeholder if none is configured).
 */
export function sanitizePersonalMobileNumbers(text: string, fallbackSchoolPhone?: string): string {
  const replacement =
    fallbackSchoolPhone && !isPersonalMobilePhone(fallbackSchoolPhone)
      ? fallbackSchoolPhone.trim()
      : '(학교 대표번호 입력)';
  return text.replace(MOBILE_PHONE_REGEX, replacement);
}

export function isPersonalMobilePhone(phone: string): boolean {
  MOBILE_PHONE_REGEX.lastIndex = 0;
  return MOBILE_PHONE_REGEX.test(phone.trim());
}
