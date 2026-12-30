import type {
  AuditedPhoto,
  EventInputData,
  PressReleaseDraft,
  SchoolPressProfile,
} from '../../types/pressKit';
import { sanitizePersonalMobileNumbers } from '../parsers/contactPiiGuard';

export interface EdufineApprovalDraft {
  documentTitle: string;
  relatedRef: string;
  bodyText: string;
  attachments: string[];
}

/**
 * Generates an official Korean K-Edufine internal approval draft (내부결재 기안문)
 * strictly following MOIS 행정업무운영편람 numbering (1. 가. 1) 가)) and "붙임 ... 끝." format.
 */
export function buildEdufineApprovalDraft(
  profile: SchoolPressProfile,
  eventInput: EventInputData,
  pressRelease: PressReleaseDraft,
  photos: AuditedPhoto[] = [],
  relatedRef = '(행사 계획서 내부결재 문서번호 입력)',
): EdufineApprovalDraft {
  const safePhone = sanitizePersonalMobileNumbers(profile.schoolPhone, profile.schoolPhone);
  const eventTitle = eventInput.eventTitle || pressRelease.headline;
  const eventDate = eventInput.eventDate || pressRelease.releaseDate || '(일시 확인 필요)';
  const eventLocation = eventInput.eventLocation || `${profile.schoolName} 교내`;
  const targetParticipants = eventInput.targetParticipants || '(참여 대상·인원 확인 필요)';

  const totalAppliedMasks = photos.reduce(
    (sum, p) => sum + p.privacyRisks.filter((r) => r.applied).length,
    0,
  );

  const documentTitle = `${eventTitle} 보도자료 배포 및 학교 홈페이지 홍보 계획(안)`;

  const attachments: string[] = [
    `1. 보도자료(${profile.schoolName}) 1부.`,
    ...(photos.length > 0
      ? [`2. 초상권·개인정보 안전점검 완료 현장사진 ${photos.length}매.`]
      : []),
  ];

  const lines = [
    `1. 관련: ${relatedRef}`,
    `2. 본교 특색교육활동 「${eventTitle}」 운영 결과를 아래와 같이 대외 홍보(교육청 보도자료 제출, 학교 홈페이지 포토뉴스 및 학부모 안내)하고자 합니다.`,
    `  가. 행사 개요`,
    `    1) 일시: ${eventDate}`,
    `    2) 장소: ${eventLocation}`,
    `    3) 대상: ${targetParticipants}`,
    `  나. 홍보 내용 및 채널`,
    `    1) 보도자료 제목: ${sanitizePersonalMobileNumbers(pressRelease.headline, safePhone)}`,
    `    2) 배포 채널: ${profile.educationOffice} 홍보담당관실, ${profile.schoolName} 홈페이지 포토뉴스, 학부모 알림장(하이클래스/e알리미)`,
    `    3) 문의처 표기: ${profile.department} ${profile.contactRole} (☎ ${safePhone}, 교사 개인 휴대폰 미노출 확인)`,
    `  다. 초상권 및 개인정보 보호 점검 결과`,
    `    1) 현장 사진 ${photos.length}매 대상 명찰·명렬표·번호판·초상권 점검 완료(가림 처리 ${totalAppliedMasks}건, EXIF 위치정보 자동 삭제)`,
    `    2) 학교 홈페이지 게시용 웹접근성 대체텍스트(alt) 작성 및 본문 내 학생 실명 미노출 확인 완료`,
    '',
    `붙임  ${attachments.join('\n      ')}  끝.`,
  ];

  return {
    documentTitle,
    relatedRef,
    bodyText: lines.join('\n'),
    attachments,
  };
}
