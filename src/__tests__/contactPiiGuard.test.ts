import { describe, expect, it } from 'vitest';
import {
  anonymizeStudentNames,
  sanitizePersonalMobileNumbers,
  scanTextForContactPii,
  validateSchoolContactPhone,
} from '../services/parsers/contactPiiGuard';

describe('contactPiiGuard', () => {
  it('blocks personal 010 mobile phone numbers in school contact field and recommends landline format', () => {
    const hyphen = validateSchoolContactPhone('010-1234-5678');
    expect(hyphen.isPersonalMobile).toBe(true);
    expect(hyphen.isValidSchoolPhone).toBe(false);
    expect(hyphen.warning).toContain('개인 휴대폰');
    expect(hyphen.suggestedFormat).toContain('031-000-0000');

    const compact = validateSchoolContactPhone('01098765432');
    expect(compact.isPersonalMobile).toBe(true);
    expect(compact.isValidSchoolPhone).toBe(false);

    const dotted = validateSchoolContactPhone('010.2222.3333');
    expect(dotted.isPersonalMobile).toBe(true);
  });

  it('accepts valid Korean school landline phone numbers', () => {
    expect(validateSchoolContactPhone('031-555-0190').isValidSchoolPhone).toBe(true);
    expect(validateSchoolContactPhone('02-345-6789').isValidSchoolPhone).toBe(true);
    expect(validateSchoolContactPhone('051-712-3456').isValidSchoolPhone).toBe(true);
  });

  it('scans press release text for leaked 010 numbers, personal emails, and student full names', () => {
    const result = scanTextForContactPii([
      {
        label: '보도자료 본문',
        text: '문의: 김교사 010-4321-8765 또는 teacher@naver.com. 5학년 2반 김민수 학생이 소감을 밝혔다.',
      },
    ]);
    expect(result.hasRisk).toBe(true);
    expect(result.hasMobilePhone).toBe(true);
    expect(result.hasStudentName).toBe(true);
    expect(result.findings.some((f) => f.type === 'mobile_phone')).toBe(true);
    expect(result.findings.some((f) => f.type === 'personal_email')).toBe(true);
    expect(result.findings.some((f) => f.type === 'student_name')).toBe(true);
  });

  it('anonymizes student class+name patterns without altering generic phrases', () => {
    const input =
      '5학년 2반 김민수 학생과 3-4 이서연 어린이가 참여했고, 5학년 2반 전체 학생들이 응원했다.';
    const anonymized = anonymizeStudentNames(input);
    expect(anonymized).toContain('5학년 참여 학생');
    expect(anonymized).toContain('3학년 참여 학생');
    expect(anonymized).not.toContain('김민수');
    expect(anonymized).not.toContain('이서연');
    expect(anonymized).toContain('5학년 2반 전체');
  });

  it('sanitizes personal mobile numbers into safe school phone or placeholder', () => {
    const replaced = sanitizePersonalMobileNumbers('연락처: 010-1111-2222', '031-555-0190');
    expect(replaced).toBe('연락처: 031-555-0190');

    const fallback = sanitizePersonalMobileNumbers('문의 010-1111-2222', '010-9999-8888');
    expect(fallback).not.toContain('010-');
    expect(fallback).toContain('학교 대표번호');
  });
});
