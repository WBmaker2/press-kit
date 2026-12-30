export type PiiWarningType =
  | 'mobile_phone'
  | 'resident_id'
  | 'personal_email'
  | 'student_name';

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
  hasStudentName: boolean;
  findings: ContactPiiFinding[];
}

// Matches Korean personal mobile numbers: 010-1234-5678, 010 1234 5678, 010.1234.5678, 01012345678, 011/016/017/018/019
const MOBILE_PHONE_REGEX = /\b01[016789](?:[\s.-]?\d{3,4})(?:[\s.-]?\d{4})\b/g;

// Matches Korean Resident Registration Number pattern: 6 digits - [1-4]6 digits
const RESIDENT_ID_REGEX = /\b\d{6}[-\s]?[1-4]\d{6}\b/g;

// Matches typical personal email domains
const PERSONAL_EMAIL_REGEX =
  /\b[A-Za-z0-9._%+-]+@(?:naver\.com|gmail\.com|daum\.net|hanmail\.net|kakao\.com|nate\.com)\b/gi;

// Matches Korean student class + full name patterns like "5학년 2반 김민수", "5학년 2반 김민수 학생", "3-4 이서연"
// Avoids false positives on generic words like "참여", "전체", "대표", "회장", "부회장", "담임", "선생님"
const STUDENT_CLASS_NAME_REGEX =
  /([1-6]학년\s*\d{1,2}반|\d{1,2}-\d{1,2})\s+([가-힣]{2,4})(?:\s*(학생|어린이|군|양))?/g;

const NON_NAME_WORDS = new Set([
  '학생',
  '학생들',
  '어린이',
  '참여',
  '전체',
  '대표',
  '교실',
  '담임',
  '교사',
  '선생님',
  '학부모',
  '모둠',
  '친구들',
  '명렬표',
  '재학생',
  '수업',
  '활동',
  '발표',
  '대상',
]);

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
 * Scans arbitrary text fields for leaked personal PII (010, RRN, personal email, student class+name).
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

    STUDENT_CLASS_NAME_REGEX.lastIndex = 0;
    while ((m = STUDENT_CLASS_NAME_REGEX.exec(content)) !== null) {
      const candidateName = m[2];
      if (!NON_NAME_WORDS.has(candidateName) && !candidateName.endsWith('명')) {
        findings.push({
          type: 'student_name',
          matchedText: m[0],
          fieldLabel: field.label,
          message: `[${field.label}]에서 학생 학반·실명(${m[0]}) 노출이 감지되었습니다.`,
          suggestion: '대외 홍보물에는 "5학년 참여 학생" 형태로 익명화하는 것을 권장합니다.',
        });
      }
    }
  }

  return {
    hasRisk: findings.length > 0,
    hasMobilePhone: findings.some((f) => f.type === 'mobile_phone'),
    hasStudentName: findings.some((f) => f.type === 'student_name'),
    findings,
  };
}

/**
 * Anonymizes detected Korean student class+name patterns (e.g., "5학년 2반 김민수 학생" -> "5학년 참여 학생").
 */
export function anonymizeStudentNames(text: string): string {
  return text.replace(
    STUDENT_CLASS_NAME_REGEX,
    (fullMatch, classPart: string, candidateName: string) => {
      if (NON_NAME_WORDS.has(candidateName) || candidateName.endsWith('명')) {
        return fullMatch;
      }
      const gradeMatch = classPart.match(/^(\d)/);
      const gradeLabel = gradeMatch ? `${gradeMatch[1]}학년` : '참여';
      return `${gradeLabel} 참여 학생`;
    },
  );
}

/**
 * Replaces detected 010 personal mobile numbers in text with the configured school phone number.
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
