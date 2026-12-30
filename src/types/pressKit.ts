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
  bbox: NormalizedBBox;
  applied: boolean;
  source: 'ai' | 'manual';
  mode?: RedactionMode;
}

export interface PhotoAdjustments {
  /** -40 to +50 (0 = original) */
  brightness: number;
  /** -30 to +40 (0 = original) */
  contrast: number;
  rotation: 0 | 90 | 180 | 270;
  watermark: boolean;
}

export const DEFAULT_PHOTO_ADJUSTMENTS: PhotoAdjustments = {
  brightness: 0,
  contrast: 0,
  rotation: 0,
  watermark: false,
};

export interface AuditedPhoto {
  id: string;
  fileName: string;
  originalDataUrl: string;
  compressedBase64: string;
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
  safetyConfirmed: boolean;
  redactionMode: RedactionMode;
  redactionStrength: number;
  stickerStyle: StickerStyle;
  adjustments?: PhotoAdjustments;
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
  /** Optional resized school emblem PNG/SVG data URL */
  logoDataUrl?: string;
  /** Hex school brand color, e.g. #1E3A5F */
  brandColor?: string;
  /** Whether to stamp subtle bottom-right school watermark on redacted photos by default */
  applyPhotoWatermark?: boolean;
}

export interface EventInputData {
  eventTitle: string;
  eventDate: string;
  eventLocation: string;
  targetParticipants: string;
  planFileName?: string;
  planText: string;
  pdfBase64?: string;
  pdfFileName?: string;
  teacherNotes: string;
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

export interface AudioInterviewQuoteCandidate {
  speaker: string;
  quote: string;
  context: string;
}

export interface AudioInterviewTranscript {
  fullTranscript: string;
  quoteCandidates: AudioInterviewQuoteCandidate[];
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

export type PressPublishStatus = 'draft' | 'approved' | 'submitted' | 'published';

export type PressProgramCategory =
  | 'eco'
  | 'ai-digital'
  | 'reading'
  | 'community'
  | 'safety'
  | 'other';

export interface PublishedArticleLink {
  mediaName: string;
  url: string;
  publishedDate?: string;
}

export interface SavedPressRecord {
  id: string;
  savedAt: string;
  eventTitle: string;
  schoolName: string;
  eventInput: Omit<EventInputData, 'pdfBase64'>;
  pressKit: PressKitPackage;
  photoMeta: SavedPhotoSnapshot[];
  publishStatus?: PressPublishStatus;
  category?: PressProgramCategory;
  publishedUrls?: PublishedArticleLink[];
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
  mediaCoverageList?: Array<{
    eventTitle: string;
    mediaName: string;
    publishedDate: string;
    url: string;
  }>;
  overallImpact: string;
  nextYearPlan: string;
}

export type CardNewsTheme = 'editorial' | 'eco-green' | 'school-navy' | 'custom-brand';
export type CardNewsRatio = '4:5' | '1:1';

export interface CardSlideOverride {
  title?: string;
  body?: string;
  photoIndex?: number;
}

export type StudioChannelTab =
  | 'press-release'
  | 'homepage-news'
  | 'parent-sns'
  | 'case-study'
  | 'card-news';
