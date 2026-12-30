import type { PressReleaseDraft, SchoolPressProfile } from '../../../types/pressKit';
import { sanitizePersonalMobileNumbers } from '../../parsers/contactPiiGuard';
import { sanitizeXmlText } from './xmlEscape';

const A4_CONTENT_WIDTH = 48190; // 210mm(59528) - left/right 20mm(5669*2)

function paraXml(text: string, paraPrIDRef: number, charPrIDRef: number, id: number): string {
  return `  <hp:p id="${id}" paraPrIDRef="${paraPrIDRef}" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0">
    <hp:run charPrIDRef="${charPrIDRef}">
      <hp:t>${sanitizeXmlText(text)}</hp:t>
    </hp:run>
  </hp:p>`;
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
  } = options;
  return `        <hp:tc name="" header="0" hasMargin="1" protect="0" editable="0" dirty="0" borderFillIDRef="${borderFillIDRef}">
          <hp:subList id="${subListId}" textDirection="HORIZONTAL" lineWrap="BREAK" vertAlign="CENTER" linkListIDRef="0" linkListNextIDRef="0" textWidth="0" textHeight="0" hasTextRef="0" hasNumRef="0">
            <hp:p id="0" paraPrIDRef="${paraPrIDRef}" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0">
              <hp:run charPrIDRef="${charPrIDRef}">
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

/**
 * Generates OWPML Contents/section0.xml formatted as an official Korean Education Office Press Release.
 * Automatically sanitizes personal 010 mobile numbers from contact info and body text.
 */
export function buildPressSectionXml(
  profile: SchoolPressProfile,
  draft: PressReleaseDraft,
): string {
  let pid = 100;
  const nextId = () => ++pid;

  const safeSchoolPhone = sanitizePersonalMobileNumbers(profile.schoolPhone, profile.schoolPhone);
  const safeContactInfo = `${profile.department} ${profile.contactRole} (☎ ${safeSchoolPhone})`;

  const colW1 = 9600;
  const colW2 = 14495;
  const colW3 = 9600;
  const colW4 = A4_CONTENT_WIDTH - colW1 - colW2 - colW3;

  // Header Banner Table: [ 보 도 자 료 ] + Metadata (배포일시 | 학교명 | 담당부서·연락처 | 사진유무)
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
  text: '[ 보 도 자 료 ]',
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
  text: `${safeContactInfo}  |  사진자료: ${draft.photoCaptions.length > 0 ? `있음(${draft.photoCaptions.length}매)` : '없음'}`,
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
  paragraphs.push(paraXml(sanitizePersonalMobileNumbers(draft.headline, safeSchoolPhone), 1, 2, nextId()));
  if (draft.subheadline.trim()) {
    paragraphs.push(
      paraXml(`- ${sanitizePersonalMobileNumbers(draft.subheadline, safeSchoolPhone)} -`, 1, 3, nextId()),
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

  // Photo captions table (<hp:tbl>)
  if (draft.photoCaptions.length > 0) {
    paragraphs.push(paraXml('', 0, 0, nextId()));
    paragraphs.push(paraXml('붙임  행사 현장 사진 자료 (초상권·개인정보 안전점검 완료)', 2, 4, nextId()));

    const c1 = 7000;
    const c2 = 13500;
    const c3 = A4_CONTENT_WIDTH - c1 - c2;

    const captionRows: string[] = [
      `        <hp:tr>
${tableCellXml({
  colAddr: 0,
  rowAddr: 0,
  width: c1,
  height: 1500,
  borderFillIDRef: 3,
  text: '연번',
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

    draft.photoCaptions.forEach((item, idx) => {
      const rowIdx = idx + 1;
      const baseSubId = 3100 + idx * 10;
      const safeCaption = sanitizePersonalMobileNumbers(item.caption, safeSchoolPhone);
      const safeAlt = sanitizePersonalMobileNumbers(item.altText, safeSchoolPhone);
      captionRows.push(`        <hp:tr>
${tableCellXml({
  colAddr: 0,
  rowAddr: rowIdx,
  width: c1,
  height: 1800,
  borderFillIDRef: 2,
  text: `사진 ${rowIdx}`,
  paraPrIDRef: 4,
  charPrIDRef: 6,
  subListId: baseSubId,
})}
${tableCellXml({
  colAddr: 1,
  rowAddr: rowIdx,
  width: c2,
  height: 1800,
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
  height: 1800,
  borderFillIDRef: 2,
  text: `${safeCaption} (대체텍스트: ${safeAlt})`,
  paraPrIDRef: 5,
  charPrIDRef: 6,
  subListId: baseSubId + 2,
})}
        </hp:tr>`);
    });

    const totalHeight = 1500 + draft.photoCaptions.length * 1800;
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

  // Official Korean document end marker
  paragraphs.push(paraXml('끝.', 1, 6, nextId()));

  // First paragraph embeds secPr (A4 portrait, top 20mm, bottom 15mm, left/right 20mm)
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
${paragraphs.join('\n')}
</hs:sec>
`;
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
