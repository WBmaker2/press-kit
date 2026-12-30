import { sanitizeXmlText } from './xmlEscape';

export interface EmbeddedHwpxImage {
  id: string;
  href: string;
  mediaType: string;
  widthPx: number;
  heightPx: number;
}

export function buildContentHpfXml(
  title: string,
  author: string,
  createdIso: string,
  embeddedImages: EmbeddedHwpxImage[] = [],
): string {
  const safeTitle = sanitizeXmlText(title);
  const safeAuthor = sanitizeXmlText(author);
  const safeDate = sanitizeXmlText(createdIso);

  const imageManifestItems = embeddedImages
    .map(
      (img) =>
        `    <opf:item id="${sanitizeXmlText(img.id)}" href="${sanitizeXmlText(img.href)}" media-type="${sanitizeXmlText(img.mediaType)}" isEmbeded="1"/>`,
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes" ?>
<opf:package xmlns:ha="http://www.hancom.co.kr/hwpml/2011/app" xmlns:hp="http://www.hancom.co.kr/hwpml/2011/paragraph" xmlns:hp10="http://www.hancom.co.kr/hwpml/2016/paragraph" xmlns:hs="http://www.hancom.co.kr/hwpml/2011/section" xmlns:hc="http://www.hancom.co.kr/hwpml/2011/core" xmlns:hh="http://www.hancom.co.kr/hwpml/2011/head" xmlns:hhs="http://www.hancom.co.kr/hwpml/2011/history" xmlns:hm="http://www.hancom.co.kr/hwpml/2011/master-page" xmlns:hpf="http://www.hancom.co.kr/schema/2011/hpf" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:opf="http://www.idpf.org/2007/opf/" version="" unique-identifier="" id="">
  <opf:metadata>
    <opf:title>${safeTitle}</opf:title>
    <opf:language>ko</opf:language>
    <opf:meta name="creator" content="text">${safeAuthor}</opf:meta>
    <opf:meta name="subject" content="text">교육청·언론사 표준 보도자료</opf:meta>
    <opf:meta name="description" content="text">PressKit 학교 홍보 스튜디오 생성 문서</opf:meta>
    <opf:meta name="CreatedDate" content="text">${safeDate}</opf:meta>
    <opf:meta name="ModifiedDate" content="text">${safeDate}</opf:meta>
  </opf:metadata>
  <opf:manifest>
    <opf:item id="header" href="Contents/header.xml" media-type="application/xml"/>
    <opf:item id="section0" href="Contents/section0.xml" media-type="application/xml"/>
${imageManifestItems ? `${imageManifestItems}\n` : ''}  </opf:manifest>
  <opf:spine>
    <opf:itemref idref="header" linear="yes"/>
    <opf:itemref idref="section0" linear="yes"/>
  </opf:spine>
</opf:package>
`;
}
