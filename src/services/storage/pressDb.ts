import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { SavedPressRecord, SchoolPressProfile } from '../../types/pressKit';

interface PressKitDB extends DBSchema {
  profile: {
    key: string;
    value: SchoolPressProfile;
  };
  records: {
    key: string;
    value: SavedPressRecord;
    indexes: { 'by-savedAt': string };
  };
}

const DB_NAME = 'press-kit-studio-db';
const DB_VERSION = 1;
const PROFILE_KEY = 'default-school-profile';
const API_KEY_STORAGE_KEY = 'presskit_gemini_api_key';

export const DEFAULT_SCHOOL_PROFILE: SchoolPressProfile = {
  schoolName: '한빛초등학교',
  educationOffice: '경기도교육청',
  slogan: '배움과 나눔으로 함께 성장하는 행복한 학교',
  department: '교무기획부',
  contactRole: '홍보담당 교사',
  schoolPhone: '031-000-0000',
  homepageUrl: 'https://hanbit-e.goesn.kr',
  defaultTemplatePreset: 'standard',
};

let dbPromise: Promise<IDBPDatabase<PressKitDB>> | null = null;

function getDb(): Promise<IDBPDatabase<PressKitDB>> {
  if (!dbPromise) {
    dbPromise = openDB<PressKitDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('profile')) {
          db.createObjectStore('profile');
        }
        if (!db.objectStoreNames.contains('records')) {
          const store = db.createObjectStore('records', { keyPath: 'id' });
          store.createIndex('by-savedAt', 'savedAt');
        }
      },
    });
  }
  return dbPromise;
}

export function loadApiKey(): string {
  try {
    return localStorage.getItem(API_KEY_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveApiKey(apiKey: string): void {
  try {
    const trimmed = apiKey.trim();
    if (!trimmed) {
      localStorage.removeItem(API_KEY_STORAGE_KEY);
    } else {
      localStorage.setItem(API_KEY_STORAGE_KEY, trimmed);
    }
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export async function loadSchoolProfile(): Promise<SchoolPressProfile> {
  try {
    const db = await getDb();
    const stored = await db.get('profile', PROFILE_KEY);
    return stored ? { ...DEFAULT_SCHOOL_PROFILE, ...stored } : DEFAULT_SCHOOL_PROFILE;
  } catch {
    return DEFAULT_SCHOOL_PROFILE;
  }
}

export async function saveSchoolProfile(profile: SchoolPressProfile): Promise<void> {
  const db = await getDb();
  await db.put('profile', profile, PROFILE_KEY);
}

export async function savePressRecord(record: SavedPressRecord): Promise<void> {
  const db = await getDb();
  await db.put('records', record);
}

export async function listPressRecords(limit = 30): Promise<SavedPressRecord[]> {
  try {
    const db = await getDb();
    const all = await db.getAllFromIndex('records', 'by-savedAt');
    return all.reverse().slice(0, limit);
  } catch {
    return [];
  }
}

export async function deletePressRecord(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('records', id);
}

/**
 * Serializes a SavedPressRecord (or array) to a portable .presskit.json backup string
 * for handover between teachers or moving from mobile capture to desktop editing.
 */
export function serializeRecordBackup(record: SavedPressRecord): string {
  return JSON.stringify(
    {
      format: 'presskit-backup',
      version: 2,
      exportedAt: new Date().toISOString(),
      record,
    },
    null,
    2,
  );
}

export function parseRecordBackup(jsonText: string): SavedPressRecord {
  const parsed = JSON.parse(jsonText) as { format?: string; record?: SavedPressRecord };
  const candidate = parsed.format === 'presskit-backup' && parsed.record ? parsed.record : (parsed as unknown as SavedPressRecord);
  if (!candidate || !candidate.pressKit || !candidate.pressKit.pressRelease) {
    throw new Error('유효한 PressKit 백업 파일(.presskit.json)이 아닙니다.');
  }
  return {
    ...candidate,
    id: candidate.id || `rec-imported-${Date.now()}`,
    savedAt: candidate.savedAt || new Date().toISOString(),
  };
}
