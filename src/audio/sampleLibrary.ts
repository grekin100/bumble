export type StoredSample = {
  id: string
  name: string
  type: string
  size: number
  addedAt: number
  blob: Blob
}

const DB_NAME = 'bumble-local-library'
const STORE_NAME = 'samples'
const DB_VERSION = 1

function openLibrary(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this browser'))
      return
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' })
        store.createIndex('addedAt', 'addedAt')
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('Could not open sample library'))
  })
}

export async function saveSample(file: File): Promise<StoredSample> {
  const db = await openLibrary()
  const sample: StoredSample = {
    id: typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `sample-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    name: file.name,
    type: file.type || 'application/octet-stream',
    size: file.size,
    addedAt: Date.now(),
    blob: file,
  }
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite')
    transaction.objectStore(STORE_NAME).put(sample)
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error ?? new Error('Could not save sample'))
    transaction.onabort = () => reject(transaction.error ?? new Error('Sample save was cancelled'))
  })
  db.close()
  return sample
}

export async function listSamples(): Promise<StoredSample[]> {
  const db = await openLibrary()
  const samples = await new Promise<StoredSample[]>((resolve, reject) => {
    const request = db.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).getAll()
    request.onsuccess = () => resolve((request.result as StoredSample[]).sort((a, b) => b.addedAt - a.addedAt))
    request.onerror = () => reject(request.error ?? new Error('Could not read sample library'))
  })
  db.close()
  return samples
}

export async function removeSample(id: string): Promise<void> {
  const db = await openLibrary()
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite')
    transaction.objectStore(STORE_NAME).delete(id)
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error ?? new Error('Could not remove sample'))
  })
  db.close()
}
