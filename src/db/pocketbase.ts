import PocketBase from 'pocketbase';

const DEFAULT_POCKETBASE_URL = 'http://127.0.0.1:8090';

let pbClient: PocketBase | null = null;
let pbReady = false;
let pbInitPromise: Promise<boolean> | null = null;

export function getPocketBaseUrl(): string {
  const raw = (process.env['POCKETBASE_URL'] || DEFAULT_POCKETBASE_URL).trim();
  return raw.replace(/\/+$/, '');
}

export function isPocketBaseReady(): boolean {
  return pbReady && pbClient !== null;
}

export function getPocketBaseClient(): PocketBase | null {
  return pbReady ? pbClient : null;
}

function baseKeyDataFields() {
  return [
    {
      name: 'record_key',
      type: 'text',
      required: true,
    },
    {
      name: 'data',
      type: 'json',
      required: false,
      maxSize: 20_000_000,
    },
  ];
}

function buildCollectionDefinitions() {
  return [
    {
      name: 'portal_state',
      type: 'base',
      listRule: null,
      viewRule: null,
      createRule: null,
      updateRule: null,
      deleteRule: null,
      fields: [
        { name: 'state_key', type: 'text', required: true },
        { name: 'payload', type: 'json', required: false, maxSize: 50_000_000 },
      ],
      indexes: ['CREATE UNIQUE INDEX IF NOT EXISTS idx_portal_state_key ON portal_state (state_key)'],
    },
    {
      name: 'portal_users',
      type: 'base',
      listRule: null,
      viewRule: null,
      createRule: null,
      updateRule: null,
      deleteRule: null,
      fields: [
        { name: 'record_key', type: 'text', required: true },
        { name: 'email', type: 'text', required: false },
        { name: 'role', type: 'text', required: false },
        { name: 'full_name', type: 'text', required: false },
        { name: 'data', type: 'json', required: false, maxSize: 2_000_000 },
      ],
      indexes: ['CREATE UNIQUE INDEX IF NOT EXISTS idx_portal_users_key ON portal_users (record_key)'],
    },
    {
      name: 'grades',
      type: 'base',
      listRule: null,
      viewRule: null,
      createRule: null,
      updateRule: null,
      deleteRule: null,
      fields: [
        { name: 'record_key', type: 'text', required: true },
        { name: 'student_id', type: 'text', required: false },
        { name: 'class_id', type: 'text', required: false },
        { name: 'subject', type: 'text', required: false },
        { name: 'data', type: 'json', required: false, maxSize: 5_000_000 },
      ],
      indexes: ['CREATE UNIQUE INDEX IF NOT EXISTS idx_grades_key ON grades (record_key)'],
    },
    {
      name: 'attendance',
      type: 'base',
      listRule: null,
      viewRule: null,
      createRule: null,
      updateRule: null,
      deleteRule: null,
      fields: [
        { name: 'record_key', type: 'text', required: true },
        { name: 'student_id', type: 'text', required: false },
        { name: 'class_id', type: 'text', required: false },
        { name: 'date', type: 'text', required: false },
        { name: 'status', type: 'text', required: false },
        { name: 'data', type: 'json', required: false, maxSize: 2_000_000 },
      ],
      indexes: ['CREATE UNIQUE INDEX IF NOT EXISTS idx_attendance_key ON attendance (record_key)'],
    },
    {
      name: 'schedule',
      type: 'base',
      listRule: null,
      viewRule: null,
      createRule: null,
      updateRule: null,
      deleteRule: null,
      fields: [
        { name: 'record_key', type: 'text', required: true },
        { name: 'class_id', type: 'text', required: false },
        { name: 'day', type: 'text', required: false },
        { name: 'data', type: 'json', required: false, maxSize: 2_000_000 },
      ],
      indexes: ['CREATE UNIQUE INDEX IF NOT EXISTS idx_schedule_key ON schedule (record_key)'],
    },
    {
      name: 'chat',
      type: 'base',
      listRule: null,
      viewRule: null,
      createRule: null,
      updateRule: null,
      deleteRule: null,
      fields: [
        { name: 'record_key', type: 'text', required: true },
        { name: 'sender_id', type: 'text', required: false },
        { name: 'recipient_id', type: 'text', required: false },
        { name: 'created_at_str', type: 'text', required: false },
        { name: 'data', type: 'json', required: false, maxSize: 2_000_000 },
      ],
      indexes: ['CREATE UNIQUE INDEX IF NOT EXISTS idx_chat_key ON chat (record_key)'],
    },
    {
      name: 'news',
      type: 'base',
      listRule: null,
      viewRule: null,
      createRule: null,
      updateRule: null,
      deleteRule: null,
      fields: [
        { name: 'record_key', type: 'text', required: true },
        { name: 'title', type: 'text', required: false },
        { name: 'date', type: 'text', required: false },
        { name: 'data', type: 'json', required: false, maxSize: 5_000_000 },
      ],
      indexes: ['CREATE UNIQUE INDEX IF NOT EXISTS idx_news_key ON news (record_key)'],
    },
    {
      name: 'exams',
      type: 'base',
      listRule: null,
      viewRule: null,
      createRule: null,
      updateRule: null,
      deleteRule: null,
      fields: [
        { name: 'record_key', type: 'text', required: true },
        { name: 'class_id', type: 'text', required: false },
        { name: 'subject', type: 'text', required: false },
        { name: 'date', type: 'text', required: false },
        { name: 'data', type: 'json', required: false, maxSize: 2_000_000 },
      ],
      indexes: ['CREATE UNIQUE INDEX IF NOT EXISTS idx_exams_key ON exams (record_key)'],
    },
    {
      name: 'proctoring_records',
      type: 'base',
      listRule: null,
      viewRule: null,
      createRule: null,
      updateRule: null,
      deleteRule: null,
      fields: [
        { name: 'record_key', type: 'text', required: true },
        { name: 'quiz_id', type: 'text', required: false },
        { name: 'student_id', type: 'text', required: false },
        { name: 'class_id', type: 'text', required: false },
        { name: 'b2_key', type: 'text', required: false },
        { name: 'video_expired', type: 'bool', required: false },
        { name: 'data', type: 'json', required: false, maxSize: 5_000_000 },
      ],
      indexes: [
        'CREATE UNIQUE INDEX IF NOT EXISTS idx_proctoring_records_key ON proctoring_records (record_key)',
      ],
    },
    {
      name: 'portal_files_meta',
      type: 'base',
      listRule: null,
      viewRule: null,
      createRule: null,
      updateRule: null,
      deleteRule: null,
      fields: baseKeyDataFields(),
      indexes: [
        'CREATE UNIQUE INDEX IF NOT EXISTS idx_portal_files_meta_key ON portal_files_meta (record_key)',
      ],
    },
  ];
}

async function ensureCollections(pb: PocketBase): Promise<void> {
  const existing = await pb.collections.getFullList({ requestKey: null });
  const existingNames = new Set(existing.map((c) => c.name));

  for (const def of buildCollectionDefinitions()) {
    if (existingNames.has(def.name)) continue;
    try {
      await pb.collections.create(def as Record<string, unknown>, { requestKey: null });
      console.info(`[POCKETBASE] Kolleksiya yaradıldı: ${def.name}`);
    } catch (err) {
      console.warn(
        `[POCKETBASE] Kolleksiya yaradılmadı (${def.name}):`,
        err instanceof Error ? err.message : String(err)
      );
    }
  }
}

async function authenticateSuperuser(pb: PocketBase): Promise<boolean> {
  const email = (process.env['ADMIN_EMAIL'] || process.env['SEED_ADMIN_EMAIL'] || '').trim();
  const password = (process.env['ADMIN_PASSWORD'] || process.env['SEED_ADMIN_PASSWORD'] || '').trim();
  if (!email || !password) {
    console.warn(
      '[POCKETBASE] ADMIN_EMAIL / ADMIN_PASSWORD təyin olunmayıb — kolleksiyaların yaradılması üçün superuser girişi tələb olunur.'
    );
    return false;
  }

  try {
    await pb.collection('_superusers').authWithPassword(email, password, { requestKey: null });
    return true;
  } catch (err) {
    console.warn(
      '[POCKETBASE] Superuser girişi uğursuz oldu:',
      err instanceof Error ? err.message : String(err)
    );
    return false;
  }
}

/**
 * Connects to local PocketBase (http://127.0.0.1:8090), authenticates as superuser,
 * checks required collections, and creates any missing collections automatically.
 * If PocketBase is unreachable (e.g., local preview without Docker), returns false
 * so the portal gracefully falls back to local JSON storage.
 */
export async function initPocketBase(): Promise<boolean> {
  if (pbInitPromise) return pbInitPromise;

  pbInitPromise = (async () => {
    const url = getPocketBaseUrl();
    const client = new PocketBase(url);
    client.autoCancellation(false);

    try {
      const healthRes = await fetch(`${url}/api/health`, {
        signal: AbortSignal.timeout(2500),
      });
      if (!healthRes.ok) {
        throw new Error(`HTTP ${healthRes.status}`);
      }
    } catch {
      console.info(
        `[POCKETBASE] ${url} əlçatan deyil — avtomatik yerli JSON fallback rejimi aktiv edildi.`
      );
      pbClient = null;
      pbReady = false;
      return false;
    }

    const authed = await authenticateSuperuser(client);
    if (!authed) {
      pbClient = null;
      pbReady = false;
      return false;
    }

    try {
      await ensureCollections(client);
      pbClient = client;
      pbReady = true;
      console.info(`[POCKETBASE] Uğurla qoşuldu və kolleksiyalar hazırdır (${url}).`);
      return true;
    } catch (err) {
      console.warn(
        '[POCKETBASE] Başlatma xətası — yerli JSON fallback istifadə olunacaq:',
        err instanceof Error ? err.message : String(err)
      );
      pbClient = null;
      pbReady = false;
      return false;
    }
  })();

  return pbInitPromise;
}

export async function pbLoadMainState<T>(): Promise<T | null> {
  const pb = getPocketBaseClient();
  if (!pb) return null;
  try {
    const record = await pb
      .collection('portal_state')
      .getFirstListItem(`state_key = "main_store"`, { requestKey: null });
    return (record?.payload as T) ?? null;
  } catch {
    return null;
  }
}

export async function pbSaveMainState<T>(payload: T): Promise<void> {
  const pb = getPocketBaseClient();
  if (!pb) return;

  try {
    const existing = await pb
      .collection('portal_state')
      .getFirstListItem(`state_key = "main_store"`, { requestKey: null });
    await pb
      .collection('portal_state')
      .update(existing.id, { state_key: 'main_store', payload }, { requestKey: null });
  } catch {
    await pb
      .collection('portal_state')
      .create({ state_key: 'main_store', payload }, { requestKey: null });
  }
}

export async function pbSyncCollectionRecords<T extends { id: string }>(
  collectionName: string,
  items: T[],
  mapExtraFields: (item: T) => Record<string, unknown>
): Promise<void> {
  const pb = getPocketBaseClient();
  if (!pb) return;

  try {
    const existingList = await pb.collection(collectionName).getFullList({
      fields: 'id,record_key',
      requestKey: null,
    });
    const existingByKey = new Map<string, string>();
    for (const row of existingList) {
      if (typeof row.record_key === 'string') {
        existingByKey.set(row.record_key, row.id);
      }
    }

    const activeKeys = new Set<string>();
    for (const item of items) {
      const key = String(item.id);
      activeKeys.add(key);
      const body = {
        record_key: key,
        ...mapExtraFields(item),
        data: item,
      };
      const existingId = existingByKey.get(key);
      if (existingId) {
        await pb.collection(collectionName).update(existingId, body, { requestKey: null });
      } else {
        await pb.collection(collectionName).create(body, { requestKey: null });
      }
    }

    // Remove records that no longer exist in memory
    for (const [key, pbId] of existingByKey.entries()) {
      if (!activeKeys.has(key)) {
        await pb.collection(collectionName).delete(pbId, { requestKey: null }).catch(() => undefined);
      }
    }
  } catch (err) {
    console.warn(
      `[POCKETBASE] ${collectionName} sinxronizasiyası uğursuz oldu:`,
      err instanceof Error ? err.message : String(err)
    );
  }
}

export async function pbUpsertSingleRecord<T extends { id: string }>(
  collectionName: string,
  item: T,
  extraFields: Record<string, unknown>
): Promise<void> {
  const pb = getPocketBaseClient();
  if (!pb) return;

  const escapedKey = String(item.id).replace(/"/g, '\\"');
  const body = {
    record_key: String(item.id),
    ...extraFields,
    data: item,
  };

  try {
    const existing = await pb
      .collection(collectionName)
      .getFirstListItem(`record_key = "${escapedKey}"`, { requestKey: null });
    await pb.collection(collectionName).update(existing.id, body, { requestKey: null });
  } catch {
    await pb.collection(collectionName).create(body, { requestKey: null }).catch((err) => {
      console.warn(
        `[POCKETBASE] ${collectionName} yazıla bilmədi:`,
        err instanceof Error ? err.message : String(err)
      );
    });
  }
}

export async function pbDeleteSingleRecord(collectionName: string, recordKey: string): Promise<void> {
  const pb = getPocketBaseClient();
  if (!pb) return;
  const escapedKey = String(recordKey).replace(/"/g, '\\"');
  try {
    const existing = await pb
      .collection(collectionName)
      .getFirstListItem(`record_key = "${escapedKey}"`, { requestKey: null });
    await pb.collection(collectionName).delete(existing.id, { requestKey: null });
  } catch {
    // Record may not exist in PocketBase
  }
}
