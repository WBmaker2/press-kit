export interface ExtractedHwpxPlan {
  fileName: string;
  sectionCount: number;
  text: string;
  detectedTitle?: string;
  detectedDate?: string;
  detectedLocation?: string;
  detectedParticipants?: string;
}

/**
 * Locally extracts event metadata fields (date, location, participants) from Korean plan text.
 */
export function extractEventMetadataFromPlanText(text: string): {
  detectedTitle?: string;
  detectedDate?: string;
  detectedLocation?: string;
  detectedParticipants?: string;
} {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  const detectedTitle = lines.find(
    (line) =>
      line.length >= 4 &&
      line.length <= 80 &&
      !/^(?:1\.|가\.|일시|장소|대상|목적|추진|개요)/.test(line),
  );

  let detectedDate: string | undefined;
  let detectedLocation: string | undefined;
  let detectedParticipants: string | undefined;

  for (const line of lines) {
    // Combined "일시 및 장소: 2026. 10. 15.(목) ... / 본교 생태 텃밭"
    const combinedMatch = line.match(/(?:일시\s*(?:및|\/)\s*장소)\s*[:：]\s*(.+)/);
    if (combinedMatch) {
      const parts = combinedMatch[1].split('/').map((s) => s.trim());
      if (!detectedDate && parts[0]) detectedDate = parts[0];
      if (!detectedLocation && parts[1]) detectedLocation = parts[1];
      continue;
    }

    if (!detectedDate) {
      const dateMatch = line.match(/(?:일\s*시|날\s*짜|기\s*간)\s*[:：]\s*(.+)/);
      if (dateMatch) {
        detectedDate = dateMatch[1].trim();
        continue;
      }
    }

    if (!detectedLocation) {
      const locMatch = line.match(/(?:장\s*소|운영\s*장소)\s*[:：]\s*(.+)/);
      if (locMatch) {
        detectedLocation = locMatch[1].trim();
        continue;
      }
    }

    if (!detectedParticipants) {
      const partMatch = line.match(/(?:대\s*상|참여\s*대상|참가\s*인원|인\s*원)\s*[:：]\s*(.+)/);
      if (partMatch) {
        detectedParticipants = partMatch[1].trim();
      }
    }
  }

  return {
    detectedTitle,
    detectedDate,
    detectedLocation,
    detectedParticipants,
  };
}

/**
 * Extract readable plain text (paragraphs & tables) from a Korean .hwpx (OWPML ZIP) document.
 * Dynamically imports JSZip to keep initial app bundle lightweight.
 */
export async function extractTextFromHwpxBuffer(
  buffer: ArrayBuffer | Uint8Array,
  fileName = 'plan.hwpx',
): Promise<ExtractedHwpxPlan> {
  const { default: JSZip } = await import('jszip');
  const zip = await JSZip.loadAsync(buffer);

  const sectionPaths = Object.keys(zip.files)
    .filter((name) => /^Contents\/section\d+\.xml$/i.test(name))
    .sort((a, b) => {
      const numA = parseInt(a.match(/(\d+)/)?.[1] ?? '0', 10);
      const numB = parseInt(b.match(/(\d+)/)?.[1] ?? '0', 10);
      return numA - numB;
    });

  if (sectionPaths.length === 0) {
    throw new Error('유효한 .hwpx 문서가 아닙니다. (Contents/section0.xml 누락)');
  }

  const allLines: string[] = [];

  for (const path of sectionPaths) {
    const xml = await zip.files[path].async('string');
    const lines = parseOwpmlSectionXml(xml);
    allLines.push(...lines);
  }

  const cleaned = allLines
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  const text = cleaned.join('\n');
  const meta = extractEventMetadataFromPlanText(text);

  return {
    fileName,
    sectionCount: sectionPaths.length,
    text,
    ...meta,
  };
}

export async function extractTextFromHwpxFile(file: File): Promise<ExtractedHwpxPlan> {
  const buffer = await file.arrayBuffer();
  return extractTextFromHwpxBuffer(buffer, file.name);
}

/**
 * Parses OWPML XML paragraphs (<hp:p> ... <hp:t>text</hp:t> ...) safely via DOMParser with regex fallback.
 */
export function parseOwpmlSectionXml(xml: string): string[] {
  if (typeof DOMParser !== 'undefined') {
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(xml, 'application/xml');
      const parseError = doc.getElementsByTagName('parsererror');
      if (parseError.length === 0) {
        const paragraphs = Array.from(doc.getElementsByTagName('*')).filter(
          (el) => el.localName === 'p',
        );
        const lines: string[] = [];
        for (const p of paragraphs) {
          const textParts: string[] = [];
          for (const child of Array.from(p.children)) {
            if (child.localName === 'run') {
              for (const runChild of Array.from(child.children)) {
                if (runChild.localName === 't' && runChild.textContent) {
                  textParts.push(runChild.textContent);
                }
              }
            }
          }
          const line = textParts.join('').trim();
          if (line) lines.push(line);
        }
        if (lines.length > 0) return lines;
      }
    } catch {
      // Fallback to regex parser below
    }
  }

  const lines: string[] = [];
  const pMatches = xml.match(/<(?:hp:)?p\b[^>]*>[\s\S]*?<\/(?:hp:)?p>/g) ?? [];
  for (const pBlock of pMatches) {
    const tMatches = [...pBlock.matchAll(/<(?:hp:)?t\b[^>]*>([\s\S]*?)<\/(?:hp:)?t>/g)];
    const line = tMatches.map((m) => decodeXmlEntities(m[1])).join('').trim();
    if (line) lines.push(line);
  }
  return lines;
}

function decodeXmlEntities(input: string): string {
  return input
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}
