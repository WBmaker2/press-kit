export type PrivacyRiskCategory =
  | 'name_tag'
  | 'student_roster'
  | 'license_plate'
  | 'closeup_face'
  | 'personal_info_other';

export type PrivacyRiskSeverity = 'high' | 'medium' | 'low';

export type RedactionMode = 'mosaic' | 'blur' | 'ellipse-blur' | 'sticker';

export type StickerStyle = 'smile' | 'sprout' | 'star' | 'school';

export type PressReleaseTemplatePreset = 'standard' | 'gyeonggi' | 'seoul' | 'busan';

export interface HwpxExportOptions {
  embedPhotos: boolean;
  templatePreset: PressReleaseTemplatePreset;
}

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
  /** Whether redaction (mosaic/blur/ellipse/sticker) is currently applied */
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
  exifStripped: boolean;
  auditStatus: 'pending' | 'auditing' | 'audited' | 'error';
  auditError?: string;
  privacyRisks: PrivacyRiskBox[];
  sceneSummary: string;
  altText: string;
  captionDraft: string;
  /** User explicitly checked off privacy safety review */
  safetyConfirmed: boolean;
  redactionMode: RedactionMode;
  redactionStrength: number; // pixel block size (8~28) or blur radius
  stickerStyle: StickerStyle;
}

export interface SchoolPressProfile {
  schoolName: string;
  educationOffice: string;
  slogan: string;
  department: string;
  contactRole: string;
  schoolPhone: string;
  homepageUrl: string;
  defaultTemplatePreset?: PressReleaseTemplatePreset;
}

export interface EventInputData {
  eventTitle: string;
  eventDate: string;
  eventLocation: string;
  targetParticipants: string;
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
  heading: string;
  bullets: string[];
}

export interface PressReleaseQuote {
  speaker: string;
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

export type NoticeLanguageCode = 'en' | 'zh' | 'vi' | 'ja' | 'ru';

export interface TranslatedNotice {
  lang: NoticeLanguageCode;
  languageLabel: string;
  title: string;
  body: string;
}

export interface ParentSnsDraft {
  hiclassTitle: string;
  hiclassBody: string;
  snsCaption: string;
  hashtags: string[];
  translations?: TranslatedNotice[];
}

export interface CaseStudyDraft {
  title: string;
  subtitle: string;
  background: string;
  processSteps: Array<{
    phase: string;
    description: string;
  }>;
  studentGrowth: string;
  outcomesAndSuggestions: string;
}

export interface HeadlineSuggestion {
  style: 'impact' | 'educational' | 'student';
  styleLabel: string;
  headline: string;
  subheadline: string;
}

export interface PressKitPackage {
  generatedAt: string;
  factCheckNotes: string[];
  pressRelease: PressReleaseDraft;
  homepageNews: HomepagePhotoNewsDraft;
  parentSns: ParentSnsDraft;
  caseStudy: CaseStudyDraft;
}

export interface SavedPhotoSnapshot {
  id: string;
  fileName: string;
  altText: string;
  sceneSummary: string;
  captionDraft?: string;
  safeDataUrl?: string;
  width?: number;
  height?: number;
  riskCount: number;
  appliedRiskCount: number;
}

export interface SavedPressRecord {
  id: string;
  savedAt: string;
  eventTitle: string;
  schoolName: string;
  eventInput: Omit<EventInputData, 'pdfBase64'>;
  pressKit: PressKitPackage;
  photoMeta: SavedPhotoSnapshot[];
}

export interface AnnualReportDraft {
  schoolName: string;
  educationOffice: string;
  academicYear: string;
  reportTitle: string;
  executiveSummary: string;
  featuredPrograms: Array<{
    eventDate: string;
    programTitle: string;
    keyActivities: string;
    outcomes: string;
  }>;
  overallImpact: string;
  nextYearPlan: string;
}

export type CardNewsTheme = 'editorial' | 'eco-green' | 'school-navy';
export type CardNewsRatio = '4:5' | '1:1';

export type StudioChannelTab =
  | 'press-release'
  | 'homepage-news'
  | 'parent-sns'
  | 'case-study'
  | 'card-news';
