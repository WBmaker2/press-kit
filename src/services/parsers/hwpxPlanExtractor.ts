import JSZip from 'jszip';

export interface ExtractedHwpxPlan {
  fileName: string;
  sectionCount: number;
  text: string;
  detectedTitle?: string;
}

/**
 * Extract readable plain text (paragraphs & tables) from a Korean .hwpx (OWPML ZIP) document.
 * Runs 100% locally in the browser using JSZip.
 */
export async function extractTextFromHwpxBuffer(
  buffer: ArrayBuffer | Uint8Array,
  fileName = 'plan.hwpx',
): Promise<ExtractedHwpxPlan> {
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

  const detectedTitle = cleaned.find((line) => line.length >= 4 && line.length <= 80);

  return {
    fileName,
    sectionCount: sectionPaths.length,
    text: cleaned.join('\n'),
    detectedTitle,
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
          // Skip nested paragraphs inside tables if parent already visited? No, walk direct text nodes of <hp:t> owned by this <hp:p>
          const textParts: string[] = [];
          const descendants = Array.from(p.getElementsByTagName('*'));
          for (const node of descendants) {
            if (node.localName === 't' && node.closest('p, hp\\:p') === p) {
              if (node.textContent) textParts.push(node.textContent);
            } else if (node.localName === 't') {
              // Check direct parent <hp:run> whose parent is p
              const runParent = node.parentElement?.parentElement;
              if (runParent === p && node.textContent) {
                textParts.push(node.textContent);
              }
            }
          }
          // Fallback if closest() didn't match namespaced hp:p
          if (textParts.length === 0) {
            for (const child of Array.from(p.children)) {
              if (child.localName === 'run') {
                for (const runChild of Array.from(child.children)) {
                  if (runChild.localName === 't' && runChild.textContent) {
                    textParts.push(runChild.textContent);
                  }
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

  // Regex fallback for non-DOM environments or malformed XML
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
