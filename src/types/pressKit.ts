export type PrivacyRiskCategory =
  | 'name_tag'
  | 'student_roster'
  | 'license_plate'
  | 'closeup_face'
  | 'personal_info_other';

export type PrivacyRiskSeverity = 'high' | 'medium' | 'low';

export type RedactionMode = 'mosaic' | 'blur';

/**
 * Normalized bounding box in 0~1000 scale: [ymin, xmin, ymax, xmax]
 */
export type NormalizedBBox = [number, number, number, number];

export interface PrivacyRiskBox {
  id: string;
  category: PrivacyRiskCategory;
  label: string;
  reason: string;
  severity: PrivacyRiskSeverity;
  /** [ymin, xmin, ymax, xmax] in 0..1000 */
  bbox: NormalizedBBox;
  /** Whether redaction (mosaic/blur) is currently applied */
  applied: boolean;
  /** Manual vs AI detected */
  source: 'ai' | 'manual';
  mode?: RedactionMode;
}

export interface AuditedPhoto {
  id: string;
  fileName: string;
  originalDataUrl: string;
  /** 1600px JPEG base64 without data: prefix for Gemini API */
  compressedBase64: string;
  /** Processed (redacted) JPEG data URL for preview & export */
  safeDataUrl: string;
  width: number;
  height: number;
  auditStatus: 'pending' | 'auditing' | 'audited' | 'error';
  auditError?: string;
  privacyRisks: PrivacyRiskBox[];
  sceneSummary: string;
  altText: string;
  captionDraft: string;
  /** User explicitly checked off privacy safety review */
  safetyConfirmed: boolean;
  redactionMode: RedactionMode;
  redactionStrength: number; // pixel block size (8~32) or blur radius
}

export interface SchoolPressProfile {
  schoolName: string;
  educationOffice: string; // e.g., 경기도교육청, 서울특별시교육청
  slogan: string;
  department: string; // e.g., 교무기획부, 연구정보부
  contactRole: string; // e.g., 홍보담당 교사, 교무부장
  schoolPhone: string; // 학교 대표/행정실 전화번호 (010 차단!)
  homepageUrl: string;
}

export interface EventInputData {
  eventTitle: string;
  eventDate: string; // e.g., 2026. 10. 15.(목)
  eventLocation: string;
  targetParticipants: string; // e.g., 전교생 420명 및 교직원
  planFileName?: string;
  planText: string;
  /** Optional raw PDF attachment (base64 without prefix) for multimodal Stage 2 */
  pdfBase64?: string;
  pdfFileName?: string;
  teacherNotes: string;
  /** Actual quotes/keywords entered by teacher — model MUST NOT invent quotes */
  quoteKeywords: string;
}

export interface PressReleaseSection {
  heading: string; // □ 핵심 내용
  bullets: string[]; // ○ 세부 활동
}

export interface PressReleaseQuote {
  speaker: string; // e.g., 학교장, 5학년 참여 학생
  quote: string;
  isPlaceholder: boolean;
}

export interface PhotoCaptionItem {
  photoId: string;
  fileName: string;
  caption: string;
  altText: string;
}

export interface PressReleaseDraft {
  releaseDate: string;
  headline: string;
  subheadline: string;
  leadParagraph: string;
  bodySections: PressReleaseSection[];
  quotes: PressReleaseQuote[];
  closingNote: string;
  photoCaptions: PhotoCaptionItem[];
}

export interface HomepagePhotoNewsDraft {
  title: string;
  summary: string;
  bodyParagraphs: string[];
  photoBlocks: Array<{
    photoId: string;
    caption: string;
    altText: string;
  }>;
  tags: string[];
}

export interface ParentSnsDraft {
  hiclassTitle: string;
  hiclassBody: string;
  snsCaption: string;
  hashtags: string[];
}

export interface PressKitPackage {
  generatedAt: string;
  factCheckNotes: string[];
  pressRelease: PressReleaseDraft;
  homepageNews: HomepagePhotoNewsDraft;
  parentSns: ParentSnsDraft;
}

export interface SavedPressRecord {
  id: string;
  savedAt: string;
  eventTitle: string;
  schoolName: string;
  eventInput: Omit<EventInputData, 'pdfBase64'>;
  pressKit: PressKitPackage;
  photoMeta: Array<{
    id: string;
    fileName: string;
    altText: string;
    sceneSummary: string;
    riskCount: number;
    appliedRiskCount: number;
  }>;
}

export type StudioChannelTab = 'press-release' | 'homepage-news' | 'parent-sns';
