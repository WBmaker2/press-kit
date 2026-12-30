import type { AuditedPhoto, PressReleaseDraft, SchoolPressProfile } from '../../types/pressKit';

export type QualityIssueCategory =
  | '5w1h'
  | 'bureaucratic_tone'
  | 'exaggeration'
  | 'readability'
  | 'accessibility'
  | 'placeholder';

export interface QualityAuditIssue {
  id: string;
  category: QualityIssueCategory;
  severity: 'error' | 'warning' | 'info';
  location: string;
  matchedText?: string;
  message: string;
  suggestion: string;
}

export interface PressQualityReport {
  score: number;
  grade: 'A' | 'B' | 'C';
  checksPassed: number;
  totalChecks: number;
  issues: QualityAuditIssue[];
}

const BUREAUCRATIC_PATTERNS: Array<{ regex: RegExp; hint: string }> = [
  { regex: /하고자\s*함/g, hint: '"~하고자 함" 대신 "~하기 위해 마련했다" 등 기사체로 순화하세요.' },
  { regex: /(?:추진|실시|운영|개최|진행)함(?:\.|\b|\s|$)/g, hint: '개조식 종결("~함") 대신 기사체("~했다", "~진행했다")를 사용하세요.' },
  { regex: /(?:예정|계획)임(?:\.|\b|\s|$)/g, hint: '"~예정임" 대신 "~할 예정이다", "~할 계획이다"로 다듬으세요.' },
];

const EXAGGERATION_AND_SENSITIVE_TERMS: Array<{ term: string; suggestion: string }> = [
  { term: '최고의', suggestion: '객관적 근거 없는 최상급 수식어 대신 구체적 활동 사실을 서술하세요.' },
  { term: '압도적', suggestion: '과장된 표현("압도적")은 언론 보도자료 채택률을 떨어뜨립니다.' },
  { term: '획기적', suggestion: '"획기적" 대신 구체적인 변화나 특징으로 대체하세요.' },
  { term: '독보적', suggestion: '비교 근거가 없는 "독보적" 표현은 삭제를 권장합니다.' },
  { term: '장애우', suggestion: '공공언어 기준에 따라 "장애우" 대신 "장애 학생" 또는 "장애인"을 사용하세요.' },
  { term: '학부형', suggestion: '성평등 공공언어 기준에 따라 "학부형" 대신 "학부모"를 사용하세요.' },
  { term: '저출산', suggestion: '공공언어 권장 표현인 "저출생" 사용을 검토하세요.' },
  { term: '유모차', suggestion: '성평등 공공언어 권장 표현인 "유아차" 사용을 검토하세요.' },
];

/**
 * Pure local Editorial & Public Language Quality Auditor (0 API cost).
 * Audits 5W1H lead completeness, bureaucratic phrasing remnants, exaggeration/sensitive terms,
 * sentence readability, web accessibility alt texts, and unfilled placeholders.
 */
export function auditPressReleaseQuality(
  profile: SchoolPressProfile,
  draft: PressReleaseDraft,
  photos: AuditedPhoto[] = [],
): PressQualityReport {
  const issues: QualityAuditIssue[] = [];
  let issueCounter = 0;
  const pushIssue = (item: Omit<QualityAuditIssue, 'id'>) => {
    issues.push({ id: `qa-${++issueCounter}`, ...item });
  };

  const fullBodyText = [
    draft.headline,
    draft.subheadline,
    draft.leadParagraph,
    ...draft.bodySections.flatMap((s) => [s.heading, ...s.bullets]),
    ...draft.quotes.map((q) => q.quote),
    draft.closingNote,
  ].join('\n');

  let checksPassed = 0;
  const totalChecks = 6;

  // 1. 5W1H Lead check (Who, When, Where, What)
  const lead = draft.leadParagraph.trim();
  const hasWho = lead.includes(profile.schoolName) || /학생|교직원|학부모|학년/.test(lead);
  const hasWhen = /\d{1,2}일|\d{1,2}월|지난|최근|오는|202\d/.test(lead);
  const hasWhat = lead.length >= 45;
  if (hasWho && hasWhen && hasWhat) {
    checksPassed++;
  } else {
    const missing: string[] = [];
    if (!hasWho) missing.push('주체(학교명·참여 대상)');
    if (!hasWhen) missing.push('일시(날짜)');
    if (!hasWhat) missing.push('충분한 핵심 활동 서술');
    pushIssue({
      category: '5w1h',
      severity: 'warning',
      location: '리드 문단',
      message: `육하원칙 요소 중 ${missing.join(', ')} 보강이 필요합니다.`,
      suggestion: '첫 문단(리드문)에 학교명·일시·장소·대상·핵심 활동을 압축해 담아주세요.',
    });
  }

  // 2. Bureaucratic tone remnants (~하고자 함, ~추진함)
  let bureaucraticFound = false;
  for (const { regex, hint } of BUREAUCRATIC_PATTERNS) {
    regex.lastIndex = 0;
    const match = regex.exec(fullBodyText);
    if (match) {
      bureaucraticFound = true;
      pushIssue({
        category: 'bureaucratic_tone',
        severity: 'warning',
        location: '보도자료 본문',
        matchedText: match[0].trim(),
        message: `계획서 행정 개조식 표현("${match[0].trim()}")이 남아 있습니다.`,
        suggestion: hint,
      });
    }
  }
  if (!bureaucraticFound) checksPassed++;

  // 3. Exaggeration & sensitive public language terms
  let sensitiveFound = false;
  for (const { term, suggestion } of EXAGGERATION_AND_SENSITIVE_TERMS) {
    if (fullBodyText.includes(term)) {
      sensitiveFound = true;
      pushIssue({
        category: 'exaggeration',
        severity: term === '장애우' || term === '학부형' ? 'error' : 'warning',
        location: '보도자료 본문',
        matchedText: term,
        message: `공공 보도자료 비권장/과장 표현("${term}")이 감지되었습니다.`,
        suggestion,
      });
    }
  }
  if (!sensitiveFound) checksPassed++;

  // 4. Headline & sentence readability
  let readabilityOk = true;
  if (draft.headline.trim().length > 52) {
    readabilityOk = false;
    pushIssue({
      category: 'readability',
      severity: 'info',
      location: '헤드라인',
      message: `헤드라인이 ${draft.headline.trim().length}자로 다소 깁니다.`,
      suggestion: '언론 기사 제목은 30~45자 내외로 압축할 때 가독성과 채택률이 높습니다.',
    });
  }
  const longSentences = lead
    .split(/[.!?]\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 135);
  if (longSentences.length > 0) {
    readabilityOk = false;
    pushIssue({
      category: 'readability',
      severity: 'info',
      location: '리드 문단',
      message: `한 문장이 135자를 초과하는 장문(${longSentences.length}건)이 있습니다.`,
      suggestion: '리드문은 2~3개의 간결한 문장으로 나누면 훨씬 읽기 좋습니다.',
    });
  }
  if (readabilityOk) checksPassed++;

  // 5. Web accessibility alt & safety check
  let a11yOk = true;
  if (photos.length > 0) {
    const missingAlt = draft.photoCaptions.filter((c) => !c.altText || c.altText.trim().length < 10);
    if (missingAlt.length > 0) {
      a11yOk = false;
      pushIssue({
        category: 'accessibility',
        severity: 'warning',
        location: '붙임 사진 대체텍스트',
        message: `웹접근성 대체텍스트(alt)가 10자 미만이거나 누락된 사진이 ${missingAlt.length}건 있습니다.`,
        suggestion: '시각장애인 스크린리더를 위해 누가 무엇을 하는 장면인지 1문장으로 적어주세요.',
      });
    }
    const unredactedHigh = photos.reduce(
      (sum, p) => sum + p.privacyRisks.filter((r) => r.severity === 'high' && !r.applied).length,
      0,
    );
    if (unredactedHigh > 0) {
      a11yOk = false;
      pushIssue({
        category: 'accessibility',
        severity: 'error',
        location: '첨부 현장 사진',
        message: `고위험 초상권·개인정보 영역 ${unredactedHigh}건이 가려지지 않았습니다.`,
        suggestion: 'Step 2 초상권 안전점검에서 모자이크/타원 블러/스티커 처리를 완료해주세요.',
      });
    }
  }
  if (a11yOk) checksPassed++;

  // 6. Placeholder check ([학교장/참여 학생 소감 입력란])
  const placeholders = draft.quotes.filter(
    (q) => q.isPlaceholder || (q.quote.includes('[') && q.quote.includes('입력란')),
  );
  if (placeholders.length === 0) {
    checksPassed++;
  } else {
    pushIssue({
      category: 'placeholder',
      severity: 'info',
      location: '관계자·학생 소감',
      message: `아직 채우지 않은 소감 입력란이 ${placeholders.length}건 남아 있습니다.`,
      suggestion: '실제 학교장 또는 참여 학생의 소감을 입력하거나, 필요 없으면 해당 항목을 정리하세요.',
    });
  }

  let penalty = 0;
  for (const issue of issues) {
    if (issue.severity === 'error') penalty += 18;
    else if (issue.severity === 'warning') penalty += 9;
    else penalty += 4;
  }

  const score = Math.max(40, Math.min(100, 100 - penalty));
  const grade: 'A' | 'B' | 'C' = score >= 88 ? 'A' : score >= 70 ? 'B' : 'C';

  return {
    score,
    grade,
    checksPassed,
    totalChecks,
    issues,
  };
}
