import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import JSZip from 'jszip';

const PORT = 4174;
const PREVIEW_URL = `http://127.0.0.1:${PORT}/`;
const SCREENSHOT_DIR = process.env.E2E_SCREENSHOT_DIR || '';

async function waitForServer(url, retries = 30) {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Preview server did not start at ${url}`);
}

async function run() {
  const server = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], {
    stdio: 'ignore',
    env: process.env,
  });

  const browser = await chromium.launch({ headless: true });
  const errors = [];

  try {
    await waitForServer(PREVIEW_URL);
    const context = await browser.newContext({
      viewport: { width: 1366, height: 900 },
      acceptDownloads: true,
    });
    const page = await context.newPage();

    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });

    await page.goto(PREVIEW_URL, { waitUntil: 'networkidle' });

    // 1. Verify Voice Interview Recorder & Settings modal (API key guide link + Test button)
    await page.getByText('현장 소감 음성 녹음·전사').waitFor();
    await page.getByRole('button', { name: /API 키 설정 필요|브랜드 · API 키/ }).click();
    const issueLink = page.getByRole('link', { name: /Gemini API 키 발급받기/ });
    await issueLink.waitFor();
    const href = await issueLink.getAttribute('href');
    if (href !== 'https://aistudio.google.com/apikey') {
      throw new Error(`Unexpected API key guide href: ${href}`);
    }
    const testBtn = page.getByRole('button', { name: '연결 테스트' });
    if (!(await testBtn.isDisabled())) {
      throw new Error('Expected 연결 테스트 button disabled when API key is empty');
    }
    await page.getByLabel(/Gemini API Key/).fill('AIzaSyTestKeySample12345');
    if (await testBtn.isDisabled()) {
      throw new Error('Expected 연결 테스트 button enabled after typing an API key');
    }
    if (SCREENSHOT_DIR) {
      await page.screenshot({ path: join(SCREENSHOT_DIR, 'v3-settings-apikey.png') });
    }
    await page.getByLabel(/Gemini API Key/).fill('');
    await page.getByRole('button', { name: '설정 창 닫기' }).click();

    // 2. Load Demo Scenario -> Step 2 Privacy Editor (Brightness boost, watermark, sticker)
    await page.getByRole('button', { name: '체험 샘플 불러오기' }).click();
    await page.getByRole('heading', { name: /초상권·개인정보 안전 신호등/ }).waitFor();
    await page.getByRole('button', { name: '어두운 사진 밝기 보정' }).click();
    await page.getByLabel('학교 워터마크').check();
    await page.getByRole('button', { name: '스티커', exact: true }).click();
    await page.getByRole('button', { name: '탐지 위험 일괄 가림' }).click();
    await page.waitForTimeout(250);
    if (SCREENSHOT_DIR) {
      await page.screenshot({ path: join(SCREENSHOT_DIR, 'v3-01-privacy-boost.png') });
    }

    // 3. Step 3: Quality Audit Panel + K-Edufine Approval Draft + Photo-Embedded HWPX
    await page.getByRole('button', { name: /3\. 5채널 홍보 스튜디오/ }).click();
    await page.getByText(/보도품질 검수 \d+점/).waitFor();
    if (SCREENSHOT_DIR) {
      await page.screenshot({ path: join(SCREENSHOT_DIR, 'v3-02-quality-studio.png') });
    }

    // K-Edufine internal approval draft modal & .hwpx download
    await page.getByRole('button', { name: 'K-에듀파인 기안문' }).click();
    await page.getByRole('heading', { name: /K-에듀파인 내부결재 기안문/ }).waitFor();
    const [edufineDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: '내부결재 기안문 .hwpx' }).click(),
    ]);
    const edufineBytes = readFileSync(await edufineDownload.path());
    const edufineZip = await JSZip.loadAsync(edufineBytes);
    if (!edufineZip.file('Contents/section0.xml')) {
      throw new Error('K-Edufine HWPX missing section0.xml');
    }
    await page.getByRole('button', { name: '기안문 창 닫기' }).click();
    console.log('K-Edufine HWPX verified:', edufineDownload.suggestedFilename());

    // 4. Tab 5: Card News inline slide customization & School A4 Poster PNG download
    await page.getByRole('tab', { name: /카드뉴스·A4포스터/ }).click();
    await page.getByAltText(/카드뉴스 4번 슬라이드/).waitFor({ timeout: 10000 });
    await page.getByRole('button', { name: '편집' }).first().click();
    await page.getByLabel('카드 제목').fill('한빛초 탄소중립 생태 텃밭 커스텀 표지');
    await page.waitForTimeout(300);
    if (SCREENSHOT_DIR) {
      await page.screenshot({ path: join(SCREENSHOT_DIR, 'v3-03-cardnews-editor.png') });
    }

    const [posterDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: '교내 게시용 A4 포스터 PNG' }).click(),
    ]);
    console.log('School A4 Poster PNG verified:', posterDownload.suggestedFilename());

    // 5. History Performance Dashboard: Save, Register Media Article Link, Export Annual Report HWPX
    await page.getByRole('button', { name: '보관함 저장' }).click();
    await page.waitForTimeout(350);
    await page.getByRole('button', { name: /성과 아카이브 \(1\)/ }).click();
    await page.getByRole('heading', { name: /학교 홍보 성과 아카이브/ }).waitFor();
    await page.getByRole('button', { name: '기사 링크 추가' }).click();
    await page.getByPlaceholder('매체명 (예: 경기일보)').fill('경기교육일보');
    await page.getByPlaceholder('보도 기사 URL (https://...)').fill('https://example.com/news/2026');
    await page.getByRole('button', { name: '실적 등록' }).click();
    await page.getByText('경기교육일보').waitFor();
    if (SCREENSHOT_DIR) {
      await page.screenshot({ path: join(SCREENSHOT_DIR, 'v3-04-performance-dashboard.png') });
    }

    await page.getByRole('button', { name: '전체 선택' }).click();
    const [annualDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: /연간 성과보고서 \(\.hwpx\)/ }).click(),
    ]);
    const annualZip = await JSZip.loadAsync(readFileSync(await annualDownload.path()));
    const annualXml = await annualZip.file('Contents/section0.xml').async('string');
    if (!annualXml.includes('경기교육일보')) {
      throw new Error('Annual report HWPX missing registered media coverage');
    }
    console.log('Annual Report with Media Coverage verified:', annualDownload.suggestedFilename());

    if (errors.length > 0) {
      throw new Error(`Console/page errors:\n${errors.join('\n')}`);
    }

    console.log('ALL V3.0 E2E CHECKS PASSED WITH 0 ERRORS');
  } finally {
    await browser.close();
    server.kill('SIGTERM');
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
