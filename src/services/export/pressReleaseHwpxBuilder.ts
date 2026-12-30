import JSZip from 'jszip';
import type {
  AuditedPhoto,
  HomepagePhotoNewsDraft,
  PressKitPackage,
  PressReleaseDraft,
  SchoolPressProfile,
} from '../../types/pressKit';
import {
  buildContainerRdfXml,
  buildContainerXml,
  buildVersionXml,
} from './templates/containerXml';
import { buildContentHpfXml } from './templates/contentHpf';
import { buildHeaderXml } from './templates/headerXml';
import { buildPressSectionXml, buildPreviewPlainText } from './templates/pressSectionXml';
import { escapeHtml } from './templates/xmlEscape';

export const HWPX_MIMETYPE = 'application/hwp+zip';

/**
 * Generates an official Education Office Press Release .hwpx package (ArrayBuffer / Uint8Array).
 * Places uncompressed `mimetype` (STORE) as the very first ZIP entry per OWPML / OCF specification.
 */
export async function buildPressReleaseHwpxZip(
  profile: SchoolPressProfile,
  draft: PressReleaseDraft,
): Promise<JSZip> {
  const zip = new JSZip();

  // 1. Mandatory uncompressed mimetype as first entry
  zip.file('mimetype', HWPX_MIMETYPE, { compression: 'STORE' });

  // 2. OWPML metadata & container files
  zip.file('version.xml', buildVersionXml(), { compression: 'DEFLATE' });
  zip.file('META-INF/container.xml', buildContainerXml(), { compression: 'DEFLATE' });
  zip.file('META-INF/container.rdf', buildContainerRdfXml(), { compression: 'DEFLATE' });
  zip.file(
    'Contents/content.hpf',
    buildContentHpfXml(draft.headline, `${profile.schoolName} ${profile.department}`, new Date().toISOString()),
    { compression: 'DEFLATE' },
  );
  zip.file('Contents/header.xml', buildHeaderXml(), { compression: 'DEFLATE' });
  zip.file('Contents/section0.xml', buildPressSectionXml(profile, draft), {
    compression: 'DEFLATE',
  });
  zip.file('Preview/PrvText.txt', buildPreviewPlainText(profile, draft), {
    compression: 'DEFLATE',
  });

  return zip;
}

export async function buildPressReleaseHwpxBytes(
  profile: SchoolPressProfile,
  draft: PressReleaseDraft,
): Promise<Uint8Array> {
  const zip = await buildPressReleaseHwpxZip(profile, draft);
  return zip.generateAsync({
    type: 'uint8array',
    mimeType: HWPX_MIMETYPE,
  });
}

export async function buildPressReleaseHwpxBlob(
  profile: SchoolPressProfile,
  draft: PressReleaseDraft,
): Promise<Blob> {
  const bytes = await buildPressReleaseHwpxBytes(profile, draft);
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
 * Bundles the .hwpx Press Release, all privacy-redacted safe JPEGs, captions/alt guide,
 * and Homepage HTML into a single ready-to-submit ZIP archive.
 */
export async function buildSafePressKitZipBlob(
  profile: SchoolPressProfile,
  pressKit: PressKitPackage,
  photos: AuditedPhoto[],
): Promise<Blob> {
  const bundle = new JSZip();
  const safeBaseName = sanitizeFileSlug(`${profile.schoolName}_보도자료_${pressKit.pressRelease.headline.slice(0, 22)}`);

  // 1. Official .hwpx press release
  const hwpxBytes = await buildPressReleaseHwpxBytes(profile, pressKit.pressRelease);
  bundle.file(`${safeBaseName}.hwpx`, hwpxBytes);

  // 2. Redacted safe photos (photo_01_safe.jpg ...)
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
      `  - 초상권·개인정보 가림 처리: ${appliedCount}개 영역 적용됨`,
      `  - 보도자료 캡션: ${matchedCaption?.caption ?? photo.captionDraft}`,
      `  - 웹접근성 alt 대체텍스트: ${matchedCaption?.altText ?? photo.altText}`,
      '',
    );
  });

  bundle.file('사진_캡션_및_대체텍스트_안내.txt', captionGuideLines.join('\n'));
  bundle.file(
    '홈페이지_포토뉴스_HTML.html',
    buildHomepageNewsHtml(pressKit.homepageNews, photos),
  );
  bundle.file(
    '학부모_알림장_및_SNS_문구.txt',
    [
      '[하이클래스 / e알리미 학부모 알림장]',
      `제목: ${pressKit.parentSns.hiclassTitle}`,
      '',
      pressKit.parentSns.hiclassBody,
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
