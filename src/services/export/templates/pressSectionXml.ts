import type {
  AnnualReportDraft,
  CaseStudyDraft,
  PressReleaseDraft,
  PressReleaseTemplatePreset,
  SchoolPressProfile,
} from '../../../types/pressKit';
import type { EdufineApprovalDraft } from '../edufineDraftBuilder';
import { sanitizePersonalMobileNumbers } from '../../parsers/contactPiiGuard';
import type { EmbeddedHwpxImage } from './contentHpf';
import { sanitizeXmlText } from './xmlEscape';

const A4_CONTENT_WIDTH = 48190; // 210mm(59528) - left/right 20mm(5669*2)

export const TEMPLATE_PRESET_META: Record<
  PressReleaseTemplatePreset,
  { label: string; bannerTitle: string; subBanner: string }
> = {
  standard: {
    label: '전국 표준 교육청 보도자료',
    bannerTitle: '[ 보 도 자 료 ]',
    subBanner: '교육청·언론사 표준 서식',
  },
  gyeonggi: {
    label: '경기도교육청형 보도자료',
    bannerTitle: '[ 보 도 자 료 · 경기도교육청 학교소식 ]',
    subBanner: '자율·균형·미래 경기교육 현장 홍보',
  },
  seoul: {
    label: '서울특별시교육청형 보도자료',
    bannerTitle: '[ 보 도 자 료 · 서울교육 현장소식 ]',
    subBanner: '서울특별시교육청 학교 특색활동 보도',
  },
  busan: {
    label: '부산광역시교육청형 보도자료',
    bannerTitle: '[ 보 도 자 료 · 부산교육 소식 ]',
    subBanner: '부산광역시교육청 단위학교 홍보',
  },
};

function paraXml(text: string, paraPrIDRef: number, charPrIDRef: number, id: number): string {
  return `  <hp:p id="${id}" paraPrIDRef="${paraPrIDRef}" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0">
    <hp:run charPrIDRef="${charPrIDRef}">
      <hp:t>${sanitizeXmlText(text)}</hp:t>
    </hp:run>
  </hp:p>`;
}

function inlinePictureXml(img: EmbeddedHwpxImage, picId: number, maxWidthHwp = 14800): string {
  const safeW = Math.max(1, img.widthPx || 960);
  const safeH = Math.max(1, img.heightPx || 640);
  const widthHwp = maxWidthHwp;
  const heightHwp = Math.max(3000, Math.round((safeH / safeW) * widthHwp));
  const orgWidth = safeW * 75;
  const orgHeight = safeH * 75;

  return `<hp:pic id="${picId}" zOrder="0" numberingType="PICTURE" textWrap="TOP_AND_BOTTOM" textFlow="BOTH_SIDES" lock="0" dropcapstyle="None" href="" groupLevel="0" instid="${picId}" reverse="0">
                  <hp:offset x="0" y="0"/>
                  <hp:orgSz width="${orgWidth}" height="${orgHeight}"/>
                  <hp:curSz width="${widthHwp}" height="${heightHwp}"/>
                  <hp:flip horizontal="0" vertical="0"/>
                  <hp:rotationInfo angle="0" centerX="${Math.round(widthHwp / 2)}" centerY="${Math.round(heightHwp / 2)}" rotateimage="1"/>
                  <hp:renderingInfo>
                    <hc:transMatrix e1="1" e2="0" e3="0" e4="0" e5="1" e6="0"/>
                    <hc:scaMatrix e1="1" e2="0" e3="0" e4="0" e5="1" e6="0"/>
                    <hc:rotMatrix e1="1" e2="0" e3="0" e4="0" e5="1" e6="0"/>
                  </hp:renderingInfo>
                  <hc:img binaryItemIDRef="${sanitizeXmlText(img.id)}" bright="0" contrast="0" effect="REAL_PIC" alpha="0"/>
                  <hp:imgRect>
                    <hc:pt0 x="0" y="0"/>
                    <hc:pt1 x="${orgWidth}" y="0"/>
                    <hc:pt2 x="${orgWidth}" y="${orgHeight}"/>
                    <hc:pt3 x="0" y="${orgHeight}"/>
                  </hp:imgRect>
                  <hp:imgClip left="0" right="${orgWidth}" top="0" bottom="${orgHeight}"/>
                  <hp:inMargin left="0" right="0" top="0" bottom="0"/>
                  <hp:imgDim dimwidth="${orgWidth}" dimheight="${orgHeight}"/>
                  <hp:effects/>
                  <hp:sz width="${widthHwp}" widthRelTo="ABSOLUTE" height="${heightHwp}" heightRelTo="ABSOLUTE" protect="0"/>
                  <hp:pos treatAsChar="1" affectLSpacing="0" flowWithText="1" allowOverlap="0" holdAnchorAndSO="0" vertRelTo="PARA" horzRelTo="COLUMN" vertAlign="TOP" horzAlign="CENTER" vertOffset="0" horzOffset="0"/>
                  <hp:outMargin left="0" right="0" top="120" bottom="120"/>
                </hp:pic>`;
}

function tableCellXml(options: {
  colAddr: number;
  rowAddr: number;
  colSpan?: number;
  rowSpan?: number;
  width: number;
  height: number;
  borderFillIDRef: number;
  text: string;
  paraPrIDRef: number;
  charPrIDRef: number;
  subListId: number;
  embeddedImage?: EmbeddedHwpxImage;
  picId?: number;
}): string {
  const {
    colAddr,
    rowAddr,
    colSpan = 1,
    rowSpan = 1,
    width,
    height,
    borderFillIDRef,
    text,
    paraPrIDRef,
    charPrIDRef,
    subListId,
    embeddedImage,
    picId = 5000,
  } = options;

  const picContent = embeddedImage
    ? `\n                ${inlinePictureXml(embeddedImage, picId, Math.max(8000, width - 800))}`
    : '';

  return `        <hp:tc name="" header="0" hasMargin="1" protect="0" editable="0" dirty="0" borderFillIDRef="${borderFillIDRef}">
          <hp:subList id="${subListId}" textDirection="HORIZONTAL" lineWrap="BREAK" vertAlign="CENTER" linkListIDRef="0" linkListNextIDRef="0" textWidth="0" textHeight="0" hasTextRef="0" hasNumRef="0">
            <hp:p id="0" paraPrIDRef="${paraPrIDRef}" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0">
              <hp:run charPrIDRef="${charPrIDRef}">${picContent}
                <hp:t>${sanitizeXmlText(text)}</hp:t>
              </hp:run>
            </hp:p>
          </hp:subList>
          <hp:cellAddr colAddr="${colAddr}" rowAddr="${rowAddr}"/>
          <hp:cellSpan colSpan="${colSpan}" rowSpan="${rowSpan}"/>
          <hp:cellSz width="${width}" height="${height}"/>
          <hp:cellMargin left="220" right="220" top="140" bottom="140"/>
        </hp:tc>`;
}

function wrapSectionXml(bodyParagraphs: string[]): string {
  const secPrHeader = `  <hp:p id="1" paraPrIDRef="0" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0">
    <hp:run charPrIDRef="0">
      <hp:secPr id="" textDirection="HORIZONTAL" spaceColumns="1134" tabStop="8000" outlineShapeIDRef="1" memoShapeIDRef="0" textVerticalWidthHead="0" masterPageCnt="0">
        <hp:grid lineGrid="0" charGrid="0" wonggojiFormat="0"/>
        <hp:startNum pageStartsOn="BOTH" page="0" pic="0" tbl="0" equation="0"/>
        <hp:visibility hideFirstHeader="0" hideFirstFooter="0" hideFirstMasterPage="0" border="SHOW_ALL" fill="SHOW_ALL" hideFirstPageNum="0" hideFirstEmptyLine="0" showLineNumber="0"/>
        <hp:pagePr landscape="WIDELY" width="59528" height="84188" gutterType="LEFT_ONLY">
          <hp:margin header="4252" footer="4252" gutter="0" left="5669" right="5669" top="5669" bottom="4252"/>
        </hp:pagePr>
        <hp:footNotePr/>
        <hp:endNotePr/>
        <hp:pageBorderFill type="BOTH" borderFillIDRef="1" textBorder="PAPER" headerInside="0" footerInside="0" fillArea="PAPER"/>
      </hp:secPr>
      <hp:t/>
    </hp:run>
  </hp:p>`;

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes" ?>
<hs:sec xmlns:ha="http://www.hancom.co.kr/hwpml/2011/app" xmlns:hp="http://www.hancom.co.kr/hwpml/2011/paragraph" xmlns:hp10="http://www.hancom.co.kr/hwpml/2016/paragraph" xmlns:hs="http://www.hancom.co.kr/hwpml/2011/section" xmlns:hc="http://www.hancom.co.kr/hwpml/2011/core" xmlns:hh="http://www.hancom.co.kr/hwpml/2011/head">
${secPrHeader}
${bodyParagraphs.join('\n')}
</hs:sec>
`;
}

/**
 * Generates OWPML Contents/section0.xml formatted as an official Korean Education Office Press Release.
 * Optionally embeds safe redacted JPEG images inside the attached photo caption table via <hp:pic>.
 */
export function buildPressSectionXml(
  profile: SchoolPressProfile,
  draft: PressReleaseDraft,
  options: {
    templatePreset?: PressReleaseTemplatePreset;
    embeddedImages?: EmbeddedHwpxImage[];
  } = {},
): string {
  let pid = 100;
  const nextId = () => ++pid;

  const presetKey = options.templatePreset ?? profile.defaultTemplatePreset ?? 'standard';
  const presetMeta = TEMPLATE_PRESET_META[presetKey] ?? TEMPLATE_PRESET_META.standard;
  const embeddedImages = options.embeddedImages ?? [];

  const safeSchoolPhone = sanitizePersonalMobileNumbers(profile.schoolPhone, profile.schoolPhone);
  const safeContactInfo = `${profile.department} ${profile.contactRole} (☎ ${safeSchoolPhone})`;

  const colW1 = 9600;
  const colW2 = 14495;
  const colW3 = 9600;
  const colW4 = A4_CONTENT_WIDTH - colW1 - colW2 - colW3;

  const bannerTableXml = `  <hp:p id="${nextId()}" paraPrIDRef="1" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0">
    <hp:run charPrIDRef="0">
      <hp:tbl id="1001" zOrder="0" numberingType="TABLE" textWrap="TOP_AND_BOTTOM" textFlow="BOTH_SIDES" lock="0" dropcapstyle="None" pageBreak="CELL" repeatHeader="0" rowCnt="3" colCnt="4" cellSpacing="0" borderFillIDRef="2" noAdjust="0">
        <hp:sz width="${A4_CONTENT_WIDTH}" widthRelTo="ABSOLUTE" height="6200" heightRelTo="ABSOLUTE" protect="0"/>
        <hp:pos treatAsChar="1" affectLSpacing="0" flowWithText="1" allowOverlap="0" holdAnchorAndSO="0" vertRelTo="PARA" horzRelTo="COLUMN" vertAlign="TOP" horzAlign="CENTER" vertOffset="0" horzOffset="0"/>
        <hp:outMargin left="0" right="0" top="0" bottom="400"/>
        <hp:inMargin left="220" right="220" top="140" bottom="140"/>
        <hp:tr>
${tableCellXml({
  colAddr: 0,
  rowAddr: 0,
  colSpan: 4,
  width: A4_CONTENT_WIDTH,
  height: 2800,
  borderFillIDRef: 4,
  text: presetMeta.bannerTitle,
  paraPrIDRef: 4,
  charPrIDRef: 1,
  subListId: 2001,
})}
        </hp:tr>
        <hp:tr>
${tableCellXml({
  colAddr: 0,
  rowAddr: 1,
  width: colW1,
  height: 1700,
  borderFillIDRef: 3,
  text: '배포일시',
  paraPrIDRef: 4,
  charPrIDRef: 5,
  subListId: 2002,
})}
${tableCellXml({
  colAddr: 1,
  rowAddr: 1,
  width: colW2,
  height: 1700,
  borderFillIDRef: 2,
  text: draft.releaseDate || '즉시 보도 가능',
  paraPrIDRef: 5,
  charPrIDRef: 6,
  subListId: 2003,
})}
${tableCellXml({
  colAddr: 2,
  rowAddr: 1,
  width: colW3,
  height: 1700,
  borderFillIDRef: 3,
  text: '학교명',
  paraPrIDRef: 4,
  charPrIDRef: 5,
  subListId: 2004,
})}
${tableCellXml({
  colAddr: 3,
  rowAddr: 1,
  width: colW4,
  height: 1700,
  borderFillIDRef: 2,
  text: `${profile.schoolName} (${profile.educationOffice})`,
  paraPrIDRef: 5,
  charPrIDRef: 6,
  subListId: 2005,
})}
        </hp:tr>
        <hp:tr>
${tableCellXml({
  colAddr: 0,
  rowAddr: 2,
  width: colW1,
  height: 1700,
  borderFillIDRef: 3,
  text: '담당 및 문의',
  paraPrIDRef: 4,
  charPrIDRef: 5,
  subListId: 2006,
})}
${tableCellXml({
  colAddr: 1,
  rowAddr: 2,
  colSpan: 3,
  width: A4_CONTENT_WIDTH - colW1,
  height: 1700,
  borderFillIDRef: 2,
  text: `${safeContactInfo}  |  사진자료: ${draft.photoCaptions.length > 0 ? `있음(${draft.photoCaptions.length}매${embeddedImages.length > 0 ? ', 본문 내장' : ''})` : '없음'}`,
  paraPrIDRef: 5,
  charPrIDRef: 6,
  subListId: 2007,
})}
        </hp:tr>
      </hp:tbl>
      <hp:t/>
    </hp:run>
  </hp:p>`;

  const paragraphs: string[] = [bannerTableXml];

  // Headline & Subheadline
  paragraphs.push(
    paraXml(sanitizePersonalMobileNumbers(draft.headline, safeSchoolPhone), 1, 2, nextId()),
  );
  if (draft.subheadline.trim()) {
    paragraphs.push(
      paraXml(
        `- ${sanitizePersonalMobileNumbers(draft.subheadline, safeSchoolPhone)} -`,
        1,
        3,
        nextId(),
      ),
    );
  }
  paragraphs.push(paraXml('', 0, 0, nextId()));

  // Lead paragraph
  paragraphs.push(
    paraXml(sanitizePersonalMobileNumbers(draft.leadParagraph, safeSchoolPhone), 0, 0, nextId()),
  );

  // Body sections (□ heading / ○ bullets)
  for (const section of draft.bodySections) {
    const cleanHeading = section.heading.replace(/^□\s*/, '').trim();
    paragraphs.push(
      paraXml(`□ ${sanitizePersonalMobileNumbers(cleanHeading, safeSchoolPhone)}`, 2, 4, nextId()),
    );
    for (const bullet of section.bullets) {
      const cleanBullet = bullet.replace(/^○\s*/, '').trim();
      paragraphs.push(
        paraXml(`○ ${sanitizePersonalMobileNumbers(cleanBullet, safeSchoolPhone)}`, 3, 0, nextId()),
      );
    }
  }

  // Quotes section
  if (draft.quotes.length > 0) {
    paragraphs.push(paraXml('□ 관계자 및 참여자 소감', 2, 4, nextId()));
    for (const q of draft.quotes) {
      const quoteLine = q.isPlaceholder
        ? `○ ${q.speaker}: ${q.quote}`
        : `○ ${q.speaker}은(는) “${sanitizePersonalMobileNumbers(q.quote, safeSchoolPhone)}”라고 밝혔다.`;
      paragraphs.push(paraXml(quoteLine, 3, 7, nextId()));
    }
  }

  // Closing note
  if (draft.closingNote.trim()) {
    paragraphs.push(paraXml('', 0, 0, nextId()));
    paragraphs.push(
      paraXml(sanitizePersonalMobileNumbers(draft.closingNote, safeSchoolPhone), 0, 0, nextId()),
    );
  }

  // Photo captions table (<hp:tbl>), optionally embedding safe JPEGs directly inside cells
  if (draft.photoCaptions.length > 0) {
    paragraphs.push(paraXml('', 0, 0, nextId()));
    paragraphs.push(
      paraXml(
        `붙임  행사 현장 사진 자료 (초상권·개인정보 안전점검 완료${embeddedImages.length > 0 ? ' · 안전사진 직접 내장' : ''})`,
        2,
        4,
        nextId(),
      ),
    );

    const hasEmbedded = embeddedImages.length > 0;
    const c1 = hasEmbedded ? 16500 : 7000;
    const c2 = hasEmbedded ? 10500 : 13500;
    const c3 = A4_CONTENT_WIDTH - c1 - c2;

    const captionRows: string[] = [
      `        <hp:tr>
${tableCellXml({
  colAddr: 0,
  rowAddr: 0,
  width: c1,
  height: 1500,
  borderFillIDRef: 3,
  text: hasEmbedded ? '안전점검 사진' : '연번',
  paraPrIDRef: 4,
  charPrIDRef: 5,
  subListId: 3000,
})}
${tableCellXml({
  colAddr: 1,
  rowAddr: 0,
  width: c2,
  height: 1500,
  borderFillIDRef: 3,
  text: '안전사진 파일명',
  paraPrIDRef: 4,
  charPrIDRef: 5,
  subListId: 3001,
})}
${tableCellXml({
  colAddr: 2,
  rowAddr: 0,
  width: c3,
  height: 1500,
  borderFillIDRef: 3,
  text: '사진 설명 (캡션 / 웹접근성 대체텍스트)',
  paraPrIDRef: 4,
  charPrIDRef: 5,
  subListId: 3002,
})}
        </hp:tr>`,
    ];

    let totalHeight = 1500;
    draft.photoCaptions.forEach((item, idx) => {
      const rowIdx = idx + 1;
      const baseSubId = 3100 + idx * 10;
      const safeCaption = sanitizePersonalMobileNumbers(item.caption, safeSchoolPhone);
      const safeAlt = sanitizePersonalMobileNumbers(item.altText, safeSchoolPhone);
      const embedded = embeddedImages[idx];
      const rowHeight = embedded ? 11500 : 1800;
      totalHeight += rowHeight;

      captionRows.push(`        <hp:tr>
${tableCellXml({
  colAddr: 0,
  rowAddr: rowIdx,
  width: c1,
  height: rowHeight,
  borderFillIDRef: 2,
  text: embedded ? '' : `사진 ${rowIdx}`,
  paraPrIDRef: 4,
  charPrIDRef: 6,
  subListId: baseSubId,
  embeddedImage: embedded,
  picId: 6000 + idx,
})}
${tableCellXml({
  colAddr: 1,
  rowAddr: rowIdx,
  width: c2,
  height: rowHeight,
  borderFillIDRef: 2,
  text: item.fileName,
  paraPrIDRef: 5,
  charPrIDRef: 6,
  subListId: baseSubId + 1,
})}
${tableCellXml({
  colAddr: 2,
  rowAddr: rowIdx,
  width: c3,
  height: rowHeight,
  borderFillIDRef: 2,
  text: `${safeCaption} (대체텍스트: ${safeAlt})`,
  paraPrIDRef: 5,
  charPrIDRef: 6,
  subListId: baseSubId + 2,
})}
        </hp:tr>`);
    });

    const captionTableXml = `  <hp:p id="${nextId()}" paraPrIDRef="0" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0">
    <hp:run charPrIDRef="0">
      <hp:tbl id="1002" zOrder="0" numberingType="TABLE" textWrap="TOP_AND_BOTTOM" textFlow="BOTH_SIDES" lock="0" dropcapstyle="None" pageBreak="CELL" repeatHeader="1" rowCnt="${draft.photoCaptions.length + 1}" colCnt="3" cellSpacing="0" borderFillIDRef="2" noAdjust="0">
        <hp:sz width="${A4_CONTENT_WIDTH}" widthRelTo="ABSOLUTE" height="${totalHeight}" heightRelTo="ABSOLUTE" protect="0"/>
        <hp:pos treatAsChar="1" affectLSpacing="0" flowWithText="1" allowOverlap="0" holdAnchorAndSO="0" vertRelTo="PARA" horzRelTo="COLUMN" vertAlign="TOP" horzAlign="CENTER" vertOffset="0" horzOffset="0"/>
        <hp:outMargin left="0" right="0" top="150" bottom="300"/>
        <hp:inMargin left="220" right="220" top="140" bottom="140"/>
${captionRows.join('\n')}
      </hp:tbl>
      <hp:t/>
    </hp:run>
  </hp:p>`;
    paragraphs.push(captionTableXml);
  }

  paragraphs.push(paraXml('끝.', 1, 6, nextId()));
  return wrapSectionXml(paragraphs);
}

/**
 * Generates OWPML section XML for Education Office Best-Practice Case Study (우수사례 원고).
 */
export function buildCaseStudySectionXml(
  profile: SchoolPressProfile,
  caseStudy: CaseStudyDraft,
): string {
  let pid = 500;
  const nextId = () => ++pid;
  const safePhone = sanitizePersonalMobileNumbers(profile.schoolPhone, profile.schoolPhone);

  const paragraphs: string[] = [
    paraXml(`[ ${profile.educationOffice} 학교 특색교육 우수사례 원고 ]`, 1, 1, nextId()),
    paraXml(sanitizePersonalMobileNumbers(caseStudy.title, safePhone), 1, 2, nextId()),
    paraXml(`- ${sanitizePersonalMobileNumbers(caseStudy.subtitle, safePhone)} -`, 1, 3, nextId()),
    paraXml(
      `작성기관: ${profile.schoolName} ${profile.department} (${profile.contactRole}, ☎ ${safePhone})`,
      1,
      6,
      nextId(),
    ),
    paraXml('', 0, 0, nextId()),
    paraXml('1. 추진 배경 및 교육적 필요성', 2, 4, nextId()),
    paraXml(sanitizePersonalMobileNumbers(caseStudy.background, safePhone), 0, 0, nextId()),
    paraXml('2. 단계별 운영 과정 및 실천 내용', 2, 4, nextId()),
    ...caseStudy.processSteps.flatMap((step, i) => [
      paraXml(`□ ${i + 1}단계: ${sanitizePersonalMobileNumbers(step.phase, safePhone)}`, 2, 4, nextId()),
      paraXml(`○ ${sanitizePersonalMobileNumbers(step.description, safePhone)}`, 3, 0, nextId()),
    ]),
    paraXml('3. 학생 배움과 성장 변화', 2, 4, nextId()),
    paraXml(sanitizePersonalMobileNumbers(caseStudy.studentGrowth, safePhone), 0, 0, nextId()),
    paraXml('4. 운영 성과 및 향후 확산 제언', 2, 4, nextId()),
    paraXml(
      sanitizePersonalMobileNumbers(caseStudy.outcomesAndSuggestions, safePhone),
      0,
      0,
      nextId(),
    ),
    paraXml('끝.', 1, 6, nextId()),
  ];

  return wrapSectionXml(paragraphs);
}

/**
 * Generates OWPML section XML for Annual School Feature Program Performance Report (연간 성과보고서).
 */
export function buildAnnualReportSectionXml(report: AnnualReportDraft): string {
  let pid = 800;
  const nextId = () => ++pid;

  const c1 = 9000;
  const c2 = 13000;
  const c3 = 14190;
  const c4 = A4_CONTENT_WIDTH - c1 - c2 - c3;

  const rows: string[] = [
    `        <hp:tr>
${tableCellXml({ colAddr: 0, rowAddr: 0, width: c1, height: 1500, borderFillIDRef: 3, text: '운영 시기', paraPrIDRef: 4, charPrIDRef: 5, subListId: 7001 })}
${tableCellXml({ colAddr: 1, rowAddr: 0, width: c2, height: 1500, borderFillIDRef: 3, text: '특색활동명', paraPrIDRef: 4, charPrIDRef: 5, subListId: 7002 })}
${tableCellXml({ colAddr: 2, rowAddr: 0, width: c3, height: 1500, borderFillIDRef: 3, text: '핵심 활동 내용', paraPrIDRef: 4, charPrIDRef: 5, subListId: 7003 })}
${tableCellXml({ colAddr: 3, rowAddr: 0, width: c4, height: 1500, borderFillIDRef: 3, text: '주요 성과', paraPrIDRef: 4, charPrIDRef: 5, subListId: 7004 })}
        </hp:tr>`,
  ];

  report.featuredPrograms.forEach((prog, idx) => {
    const base = 7100 + idx * 10;
    rows.push(`        <hp:tr>
${tableCellXml({ colAddr: 0, rowAddr: idx + 1, width: c1, height: 2200, borderFillIDRef: 2, text: prog.eventDate, paraPrIDRef: 4, charPrIDRef: 6, subListId: base })}
${tableCellXml({ colAddr: 1, rowAddr: idx + 1, width: c2, height: 2200, borderFillIDRef: 2, text: prog.programTitle, paraPrIDRef: 5, charPrIDRef: 5, subListId: base + 1 })}
${tableCellXml({ colAddr: 2, rowAddr: idx + 1, width: c3, height: 2200, borderFillIDRef: 2, text: prog.keyActivities, paraPrIDRef: 5, charPrIDRef: 6, subListId: base + 2 })}
${tableCellXml({ colAddr: 3, rowAddr: idx + 1, width: c4, height: 2200, borderFillIDRef: 2, text: prog.outcomes, paraPrIDRef: 5, charPrIDRef: 6, subListId: base + 3 })}
        </hp:tr>`);
  });

  const tableXml = `  <hp:p id="${nextId()}" paraPrIDRef="0" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0">
    <hp:run charPrIDRef="0">
      <hp:tbl id="1005" zOrder="0" numberingType="TABLE" textWrap="TOP_AND_BOTTOM" textFlow="BOTH_SIDES" lock="0" dropcapstyle="None" pageBreak="CELL" repeatHeader="1" rowCnt="${report.featuredPrograms.length + 1}" colCnt="4" cellSpacing="0" borderFillIDRef="2" noAdjust="0">
        <hp:sz width="${A4_CONTENT_WIDTH}" widthRelTo="ABSOLUTE" height="${1500 + report.featuredPrograms.length * 2200}" heightRelTo="ABSOLUTE" protect="0"/>
        <hp:pos treatAsChar="1" affectLSpacing="0" flowWithText="1" allowOverlap="0" holdAnchorAndSO="0" vertRelTo="PARA" horzRelTo="COLUMN" vertAlign="TOP" horzAlign="CENTER" vertOffset="0" horzOffset="0"/>
        <hp:outMargin left="0" right="0" top="150" bottom="300"/>
        <hp:inMargin left="220" right="220" top="140" bottom="140"/>
${rows.join('\n')}
      </hp:tbl>
      <hp:t/>
    </hp:run>
  </hp:p>`;

  const mediaSection: string[] = [];
  if (report.mediaCoverageList && report.mediaCoverageList.length > 0) {
    mediaSection.push(paraXml('3. 대외 언론·교육청 보도 실적', 2, 4, nextId()));
    report.mediaCoverageList.forEach((m, idx) => {
      mediaSection.push(
        paraXml(
          `○ ${idx + 1}) [${m.mediaName}] ${m.eventTitle} (${m.publishedDate})${m.url ? ` — ${m.url}` : ''}`,
          3,
          0,
          nextId(),
        ),
      );
    });
  }

  const nextNum = mediaSection.length > 0 ? 4 : 3;
  const paragraphs: string[] = [
    paraXml(`[ ${report.academicYear} ${report.schoolName} 특색교육 운영 성과보고서 ]`, 1, 1, nextId()),
    paraXml(report.reportTitle, 1, 2, nextId()),
    paraXml(`소속: ${report.educationOffice} ${report.schoolName}`, 1, 6, nextId()),
    paraXml('', 0, 0, nextId()),
    paraXml('1. 연간 운영 총평', 2, 4, nextId()),
    paraXml(report.executiveSummary, 0, 0, nextId()),
    paraXml('2. 주요 특색교육활동 추진 실적 요약', 2, 4, nextId()),
    tableXml,
    ...mediaSection,
    paraXml(`${nextNum}. 종합 교육적 성과`, 2, 4, nextId()),
    paraXml(report.overallImpact, 0, 0, nextId()),
    paraXml(`${nextNum + 1}. 차년도 발전 및 환류 계획`, 2, 4, nextId()),
    paraXml(report.nextYearPlan, 0, 0, nextId()),
    paraXml('끝.', 1, 6, nextId()),
  ];

  return wrapSectionXml(paragraphs);
}

/**
 * Generates OWPML section XML for K-Edufine Internal Approval Draft (내부결재 기안문).
 */
export function buildEdufineDraftSectionXml(
  profile: SchoolPressProfile,
  edufine: EdufineApprovalDraft,
): string {
  let pid = 950;
  const nextId = () => ++pid;

  const bodyLines = edufine.bodyText.split('\n');
  const paragraphs: string[] = [
    paraXml(`[ ${profile.schoolName} 내부결재 기안문 (K-에듀파인 붙임/참조용) ]`, 1, 1, nextId()),
    paraXml(`제목: ${edufine.documentTitle}`, 2, 2, nextId()),
    paraXml(`기안부서: ${profile.department} (${profile.contactRole})`, 2, 6, nextId()),
    paraXml('', 0, 0, nextId()),
    ...bodyLines.map((line) => paraXml(line, line.startsWith('  ') ? 3 : 0, 0, nextId())),
  ];

  return wrapSectionXml(paragraphs);
}

export function buildPreviewPlainText(
  profile: SchoolPressProfile,
  draft: PressReleaseDraft,
): string {
  const lines = [
    '[ 보 도 자 료 ]',
    `배포일시: ${draft.releaseDate} | 학교명: ${profile.schoolName} (${profile.educationOffice})`,
    `담당: ${profile.department} ${profile.contactRole} (${sanitizePersonalMobileNumbers(profile.schoolPhone, profile.schoolPhone)})`,
    '',
    draft.headline,
    draft.subheadline ? `- ${draft.subheadline} -` : '',
    '',
    draft.leadParagraph,
    '',
    ...draft.bodySections.flatMap((s) => [
      `□ ${s.heading}`,
      ...s.bullets.map((b) => `  ○ ${b}`),
    ]),
    '',
    ...draft.quotes.map((q) => `○ ${q.speaker}: ${q.quote}`),
    '',
    draft.closingNote,
    '끝.',
  ];
  return lines.filter((l) => l !== undefined).join('\n');
}
