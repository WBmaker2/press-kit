import type {
  AnnualReportDraft,
  AuditedPhoto,
  CaseStudyDraft,
  HomepagePhotoNewsDraft,
  HwpxExportOptions,
  PressKitPackage,
  PressReleaseDraft,
  SchoolPressProfile,
} from '../../types/pressKit';
import {
  buildContainerRdfXml,
  buildContainerXml,
  buildVersionXml,
} from './templates/containerXml';
import { buildContentHpfXml, type EmbeddedHwpxImage } from './templates/contentHpf';
import { buildHeaderXml } from './templates/headerXml';
import {
  buildAnnualReportSectionXml,
  buildCaseStudySectionXml,
  buildEdufineDraftSectionXml,
  buildPressSectionXml,
  buildPreviewPlainText,
} from './templates/pressSectionXml';
import type { EdufineApprovalDraft } from './edufineDraftBuilder';
import { escapeHtml } from './templates/xmlEscape';

export const HWPX_MIMETYPE = 'application/hwp+zip';

/**
 * Generates an official Education Office Press Release .hwpx package.
 * Places uncompressed `mimetype` (STORE) as the very first ZIP entry per OWPML / OCF specification.
 * Supports directly embedding privacy-redacted JPEG photos into BinData/ when `options.embedPhotos` is true.
 */
export async function buildPressReleaseHwpxBytes(
  profile: SchoolPressProfile,
  draft: PressReleaseDraft,
  photos: AuditedPhoto[] = [],
  options: Partial<HwpxExportOptions> = {},
): Promise<Uint8Array> {
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();

  const embedPhotos = options.embedPhotos ?? false;
  const templatePreset = options.templatePreset ?? profile.defaultTemplatePreset ?? 'standard';
  const embeddedImages: EmbeddedHwpxImage[] = [];

  // 1. Mandatory uncompressed mimetype as first entry
  zip.file('mimetype', HWPX_MIMETYPE, { compression: 'STORE' });

  // 2. Optionally attach safe JPEG photos to BinData/
  if (embedPhotos && photos.length > 0) {
    const photoMap = new Map(photos.map((p) => [p.id, p]));
    const orderedPhotos =
      draft.photoCaptions.length > 0
        ? draft.photoCaptions.map((c, idx) => photoMap.get(c.photoId) ?? photos[idx]).filter(Boolean)
        : photos;

    orderedPhotos.forEach((photo, idx) => {
      if (!photo) return;
      const base64 = photo.safeDataUrl.split(',')[1] ?? photo.compressedBase64;
      if (!base64) return;
      const id = `img${idx + 1}`;
      const href = `BinData/photo_${String(idx + 1).padStart(2, '0')}_safe.jpg`;
      zip.file(href, base64, { base64: true, compression: 'STORE' });
      embeddedImages.push({
        id,
        href,
        mediaType: 'image/jpeg',
        widthPx: photo.width || 960,
        heightPx: photo.height || 640,
      });
    });
  }

  // 3. OWPML metadata & XML files
  zip.file('version.xml', buildVersionXml(), { compression: 'DEFLATE' });
  zip.file('META-INF/container.xml', buildContainerXml(), { compression: 'DEFLATE' });
  zip.file('META-INF/container.rdf', buildContainerRdfXml(), { compression: 'DEFLATE' });
  zip.file(
    'Contents/content.hpf',
    buildContentHpfXml(
      draft.headline,
      `${profile.schoolName} ${profile.department}`,
      new Date().toISOString(),
      embeddedImages,
    ),
    { compression: 'DEFLATE' },
  );
  zip.file('Contents/header.xml', buildHeaderXml(), { compression: 'DEFLATE' });
  zip.file(
    'Contents/section0.xml',
    buildPressSectionXml(profile, draft, { templatePreset, embeddedImages }),
    { compression: 'DEFLATE' },
  );
  zip.file('Preview/PrvText.txt', buildPreviewPlainText(profile, draft), {
    compression: 'DEFLATE',
  });

  return zip.generateAsync({
    type: 'uint8array',
    mimeType: HWPX_MIMETYPE,
  });
}

export async function buildPressReleaseHwpxBlob(
  profile: SchoolPressProfile,
  draft: PressReleaseDraft,
  photos: AuditedPhoto[] = [],
  options: Partial<HwpxExportOptions> = {},
): Promise<Blob> {
  const bytes = await buildPressReleaseHwpxBytes(profile, draft, photos, options);
  return new Blob([bytes as BlobPart], { type: HWPX_MIMETYPE });
}

/**
 * Generates an Education Office Best-Practice Case Study (우수사례 원고) .hwpx file.
 */
export async function buildCaseStudyHwpxBytes(
  profile: SchoolPressProfile,
  caseStudy: CaseStudyDraft,
): Promise<Uint8Array> {
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();

  zip.file('mimetype', HWPX_MIMETYPE, { compression: 'STORE' });
  zip.file('version.xml', buildVersionXml(), { compression: 'DEFLATE' });
  zip.file('META-INF/container.xml', buildContainerXml(), { compression: 'DEFLATE' });
  zip.file('META-INF/container.rdf', buildContainerRdfXml(), { compression: 'DEFLATE' });
  zip.file(
    'Contents/content.hpf',
    buildContentHpfXml(
      caseStudy.title,
      `${profile.schoolName} ${profile.department}`,
      new Date().toISOString(),
    ),
    { compression: 'DEFLATE' },
  );
  zip.file('Contents/header.xml', buildHeaderXml(), { compression: 'DEFLATE' });
  zip.file('Contents/section0.xml', buildCaseStudySectionXml(profile, caseStudy), {
    compression: 'DEFLATE',
  });
  zip.file(
    'Preview/PrvText.txt',
    `${caseStudy.title}\n${caseStudy.subtitle}\n\n${caseStudy.background}\n\n${caseStudy.studentGrowth}`,
    { compression: 'DEFLATE' },
  );

  return zip.generateAsync({ type: 'uint8array', mimeType: HWPX_MIMETYPE });
}

export async function buildCaseStudyHwpxBlob(
  profile: SchoolPressProfile,
  caseStudy: CaseStudyDraft,
): Promise<Blob> {
  const bytes = await buildCaseStudyHwpxBytes(profile, caseStudy);
  return new Blob([bytes as BlobPart], { type: HWPX_MIMETYPE });
}

/**
 * Generates an Annual Feature Program Performance Report (연간 특색사업 성과보고서) .hwpx file.
 */
export async function buildAnnualReportHwpxBytes(report: AnnualReportDraft): Promise<Uint8Array> {
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();

  zip.file('mimetype', HWPX_MIMETYPE, { compression: 'STORE' });
  zip.file('version.xml', buildVersionXml(), { compression: 'DEFLATE' });
  zip.file('META-INF/container.xml', buildContainerXml(), { compression: 'DEFLATE' });
  zip.file('META-INF/container.rdf', buildContainerRdfXml(), { compression: 'DEFLATE' });
  zip.file(
    'Contents/content.hpf',
    buildContentHpfXml(report.reportTitle, report.schoolName, new Date().toISOString()),
    { compression: 'DEFLATE' },
  );
  zip.file('Contents/header.xml', buildHeaderXml(), { compression: 'DEFLATE' });
  zip.file('Contents/section0.xml', buildAnnualReportSectionXml(report), {
    compression: 'DEFLATE',
  });
  zip.file('Preview/PrvText.txt', `${report.reportTitle}\n\n${report.executiveSummary}`, {
    compression: 'DEFLATE',
  });

  return zip.generateAsync({ type: 'uint8array', mimeType: HWPX_MIMETYPE });
}

export async function buildAnnualReportHwpxBlob(report: AnnualReportDraft): Promise<Blob> {
  const bytes = await buildAnnualReportHwpxBytes(report);
  return new Blob([bytes as BlobPart], { type: HWPX_MIMETYPE });
}

/**
 * Generates an official K-Edufine Internal Approval Draft (내부결재 기안문) .hwpx file.
 */
export async function buildEdufineDraftHwpxBytes(
  profile: SchoolPressProfile,
  edufine: EdufineApprovalDraft,
): Promise<Uint8Array> {
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();

  zip.file('mimetype', HWPX_MIMETYPE, { compression: 'STORE' });
  zip.file('version.xml', buildVersionXml(), { compression: 'DEFLATE' });
  zip.file('META-INF/container.xml', buildContainerXml(), { compression: 'DEFLATE' });
  zip.file('META-INF/container.rdf', buildContainerRdfXml(), { compression: 'DEFLATE' });
  zip.file(
    'Contents/content.hpf',
    buildContentHpfXml(
      edufine.documentTitle,
      `${profile.schoolName} ${profile.department}`,
      new Date().toISOString(),
    ),
    { compression: 'DEFLATE' },
  );
  zip.file('Contents/header.xml', buildHeaderXml(), { compression: 'DEFLATE' });
  zip.file('Contents/section0.xml', buildEdufineDraftSectionXml(profile, edufine), {
    compression: 'DEFLATE',
  });
  zip.file('Preview/PrvText.txt', `${edufine.documentTitle}\n\n${edufine.bodyText}`, {
    compression: 'DEFLATE',
  });

  return zip.generateAsync({ type: 'uint8array', mimeType: HWPX_MIMETYPE });
}

export async function buildEdufineDraftHwpxBlob(
  profile: SchoolPressProfile,
  edufine: EdufineApprovalDraft,
): Promise<Blob> {
  const bytes = await buildEdufineDraftHwpxBytes(profile, edufine);
  return new Blob([bytes as BlobPart], { type: HWPX_MIMETYPE });
}

/**
 * Generates accessible semantic HTML (<figure>, <figcaption>, alt) for school homepage CMS paste.
 */
export function buildHomepageNewsHtml(
  news: HomepagePhotoNewsDraft,
  photos: AuditedPhoto[],
): string {
  const photoMap = new Map(photos.map((p) => [p.id, p]));

  const paragraphsHtml = news.bodyParagraphs
    .map((p) => `  <p style="line-height: 1.8; margin: 0 0 14px 0;">${escapeHtml(p)}</p>`)
    .join('\n');

  const figuresHtml = news.photoBlocks
    .map((block, idx) => {
      const matched = photoMap.get(block.photoId) ?? photos[idx];
      const safeFileName = `photo_${String(idx + 1).padStart(2, '0')}_safe.jpg`;
      return `  <figure style="margin: 20px 0; text-align: center;">
    <img src="${safeFileName}" alt="${escapeHtml(block.altText || matched?.altText || block.caption)}" style="max-width: 100%; height: auto; border-radius: 6px;" />
    <figcaption style="margin-top: 8px; font-size: 14px; color: #475569;">▲ ${escapeHtml(block.caption)}</figcaption>
  </figure>`;
    })
    .join('\n');

  const tagsHtml =
    news.tags.length > 0
      ? `\n  <p style="margin-top: 18px; color: #1E3A5F; font-size: 14px;">${news.tags
          .map((t) => `#${escapeHtml(t.replace(/^#/, ''))}`)
          .join(' ')}</p>`
      : '';

  return `<article class="school-photo-news">
  <h2 style="font-size: 20px; font-weight: 700; margin-bottom: 12px;">${escapeHtml(news.title)}</h2>
${paragraphsHtml}
${figuresHtml}${tagsHtml}
</article>`;
}

/**
 * Bundles .hwpx Press Release + Case Study .hwpx + safe JPEGs + captions/alt + Homepage HTML +
 * Parent/Multilingual notice + optional CardNews PNGs into one ZIP archive.
 */
export async function buildSafePressKitZipBlob(
  profile: SchoolPressProfile,
  pressKit: PressKitPackage,
  photos: AuditedPhoto[],
  options: Partial<HwpxExportOptions> = {},
  cardNewsSlides: Array<{ fileName: string; dataUrl: string }> = [],
): Promise<Blob> {
  const { default: JSZip } = await import('jszip');
  const bundle = new JSZip();
  const safeBaseName = sanitizeFileSlug(
    `${profile.schoolName}_보도자료_${pressKit.pressRelease.headline.slice(0, 22)}`,
  );

  // 1. Official .hwpx press release (honors embedPhotos & templatePreset)
  const hwpxBytes = await buildPressReleaseHwpxBytes(
    profile,
    pressKit.pressRelease,
    photos,
    options,
  );
  bundle.file(`${safeBaseName}.hwpx`, hwpxBytes);

  // 2. Best-practice case study .hwpx
  if (pressKit.caseStudy) {
    const caseBytes = await buildCaseStudyHwpxBytes(profile, pressKit.caseStudy);
    bundle.file(
      `${sanitizeFileSlug(`${profile.schoolName}_우수사례원고_${pressKit.caseStudy.title.slice(0, 18)}`)}.hwpx`,
      caseBytes,
    );
  }

  // 3. Redacted safe photos
  const photosFolder = bundle.folder('안전점검완료_사진');
  const captionGuideLines: string[] = [
    `[${profile.schoolName}] 행사 안전사진 캡션 및 웹접근성 대체텍스트(alt) 안내`,
    `생성일시: ${pressKit.generatedAt}`,
    '====================================================================',
    '',
  ];

  photos.forEach((photo, idx) => {
    const safeName = `photo_${String(idx + 1).padStart(2, '0')}_safe.jpg`;
    const base64Data = photo.safeDataUrl.split(',')[1] ?? photo.compressedBase64;
    if (photosFolder && base64Data) {
      photosFolder.file(safeName, base64Data, { base64: true });
    }
    const matchedCaption =
      pressKit.pressRelease.photoCaptions.find((c) => c.photoId === photo.id) ??
      pressKit.pressRelease.photoCaptions[idx];
    const appliedCount = photo.privacyRisks.filter((r) => r.applied).length;

    captionGuideLines.push(
      `■ ${safeName} (원본: ${photo.fileName})`,
      `  - 초상권·개인정보 가림 처리: ${appliedCount}개 영역 적용됨 (EXIF 위치정보 삭제 완료)`,
      `  - 보도자료 캡션: ${matchedCaption?.caption ?? photo.captionDraft}`,
      `  - 웹접근성 alt 대체텍스트: ${matchedCaption?.altText ?? photo.altText}`,
      '',
    );
  });

  // 4. Optional CardNews PNG slides
  if (cardNewsSlides.length > 0) {
    const cardFolder = bundle.folder('SNS_카드뉴스_PNG');
    cardNewsSlides.forEach((slide) => {
      const b64 = slide.dataUrl.split(',')[1];
      if (cardFolder && b64) {
        cardFolder.file(slide.fileName, b64, { base64: true });
      }
    });
  }

  // 5. Text & HTML guides (including multilingual translations if generated)
  const translationBlock =
    pressKit.parentSns.translations && pressKit.parentSns.translations.length > 0
      ? '\n\n====================================================================\n[다문화 가정 다국어 안내]\n' +
        pressKit.parentSns.translations
          .map((t) => `\n■ ${t.languageLabel}\n${t.title}\n${t.body}`)
          .join('\n')
      : '';

  bundle.file('사진_캡션_및_대체텍스트_안내.txt', captionGuideLines.join('\n'));
  bundle.file('홈페이지_포토뉴스_HTML.html', buildHomepageNewsHtml(pressKit.homepageNews, photos));
  bundle.file(
    '학부모_알림장_및_SNS_문구.txt',
    [
      '[하이클래스 / e알리미 학부모 알림장]',
      `제목: ${pressKit.parentSns.hiclassTitle}`,
      '',
      pressKit.parentSns.hiclassBody,
      translationBlock,
      '',
      '--------------------------------------------------------------------',
      '[학교 공식 SNS 홍보 문구]',
      pressKit.parentSns.snsCaption,
      '',
      pressKit.parentSns.hashtags.map((h) => (h.startsWith('#') ? h : `#${h}`)).join(' '),
    ].join('\n'),
  );

  return bundle.generateAsync({ type: 'blob' });
}

export function sanitizeFileSlug(raw: string): string {
  return (
    raw
      .replace(/[\\/:*?"<>|]/g, '')
      .replace(/\s+/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_|_$/g, '') || 'PressKit_보도자료'
  );
}

export function triggerBrowserDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
