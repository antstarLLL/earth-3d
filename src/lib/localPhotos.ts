const databaseName = "earth-3d-photos";
const detailsStore = "details";
const originalsStore = "originals";

export type LocalPhotoPlacement = {
  province: string;
  provinceCode: string;
  city: string;
  cityCode: string;
  date: string;
};

export type LocalPhotoRecord = LocalPhotoPlacement & {
  id: string;
  title: string;
  fileName: string;
  thumbnail: Blob;
  importedAt: number;
};

export type PreparedLocalPhoto = { record: LocalPhotoRecord; original: Blob };

let connection: Promise<IDBDatabase> | undefined;

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("当前浏览器无法使用本机照片库。"));
  }
  if (connection) return connection;

  const opening = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(detailsStore, { keyPath: "id" });
      request.result.createObjectStore(originalsStore);
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("请关闭占用照片库的其他页面后重试。"));
    request.onsuccess = () => {
      const db = request.result;
      if (connection !== opening) {
        db.close();
        return;
      }
      db.onclose = () => {
        if (connection === opening) connection = undefined;
      };
      db.onversionchange = () => {
        if (connection === opening) connection = undefined;
        db.close();
      };
      resolve(db);
    };
  });
  connection = opening;
  void opening.catch(() => {
    if (connection === opening) connection = undefined;
  });
  return opening;
}

function readRequest<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function listLocalPhotoRecords(): Promise<LocalPhotoRecord[]> {
  const db = await openDatabase();
  return readRequest(db.transaction(detailsStore).objectStore(detailsStore).getAll());
}

export async function readLocalPhoto(id: string): Promise<Blob> {
  const db = await openDatabase();
  const original = await readRequest(db.transaction(originalsStore).objectStore(originalsStore).get(id));
  if (!original) throw new Error("找不到照片原件。");
  return original;
}

async function writePhotos(change: (details: IDBObjectStore, originals: IDBObjectStore) => void) {
  const db = await openDatabase();
  return new Promise<void>((resolve, reject) => {
    const transaction = db.transaction([detailsStore, originalsStore], "readwrite");
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new Error("照片操作已取消。"));
    try {
      change(transaction.objectStore(detailsStore), transaction.objectStore(originalsStore));
    } catch (error) {
      transaction.abort();
      reject(error);
    }
  });
}

export async function writeLocalPhotos(photos: PreparedLocalPhoto[]): Promise<void> {
  await writePhotos((details, originals) => {
    for (const { record, original } of photos) {
      details.add(record);
      originals.add(original, record.id);
    }
  });
}

export async function removeLocalPhoto(id: string): Promise<void> {
  await writePhotos((details, originals) => {
    details.delete(id);
    originals.delete(id);
  });
}

async function imageType(file: File) {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const matches = (prefix: number[], offset = 0) => prefix.every((byte, index) => bytes[index + offset] === byte);
  if (matches([0xff, 0xd8, 0xff])) return "image/jpeg";
  if (matches([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (matches([0x52, 0x49, 0x46, 0x46]) && matches([0x57, 0x45, 0x42, 0x50], 8)) return "image/webp";
  throw new Error("请选择 JPEG、PNG 或 WebP 图片。");
}

async function createThumbnail(original: Blob): Promise<Blob> {
  const source = URL.createObjectURL(original);
  try {
    const image = new Image();
    image.src = source;
    try {
      await image.decode();
    } catch {
      throw new Error("无法读取图片，文件可能已损坏。");
    }
    const maxEdge = 480;
    const scale = Math.min(1, maxEdge / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("无法生成照片缩略图。");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((thumbnail) => {
        if (thumbnail) resolve(thumbnail);
        else reject(new Error("无法生成照片缩略图。"));
      }, "image/webp", 0.82);
    });
  } finally {
    URL.revokeObjectURL(source);
  }
}

export async function prepareLocalPhoto(file: File, placement: LocalPhotoPlacement): Promise<PreparedLocalPhoto> {
  const type = await imageType(file);
  const original = file.slice(0, file.size, type);
  const thumbnail = await createThumbnail(original);
  const random = crypto.getRandomValues(new Uint8Array(16));
  const id = Array.from(random, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return {
    record: {
      ...placement,
      id,
      title: file.name.replace(/\.[^.]+$/, "").trim() || file.name,
      fileName: file.name,
      thumbnail,
      importedAt: Date.now(),
    },
    original,
  };
}

export type LocalPhotoBackupItem = LocalPhotoPlacement & {
  id: string;
  title: string;
  fileName: string;
  importedAt: number;
  thumbnailDataUrl: string;
  originalDataUrl: string;
};

export type LocalPhotoBackupBundle = {
  schema: "tiangshu-travel-backup-v1";
  exportedAt: string;
  count: number;
  items: LocalPhotoBackupItem[];
};

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(reader.error ?? new Error("无法编码照片数据。"));
    reader.readAsDataURL(blob);
  });
}

async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl);
  return res.blob();
}

export async function exportLocalPhotoBackup(): Promise<LocalPhotoBackupBundle> {
  const list = await listLocalPhotoRecords();
  const items: LocalPhotoBackupItem[] = [];
  for (const rec of list) {
    const original = await readLocalPhoto(rec.id);
    items.push({
      id: rec.id,
      title: rec.title,
      fileName: rec.fileName,
      province: rec.province,
      provinceCode: rec.provinceCode,
      city: rec.city,
      cityCode: rec.cityCode,
      date: rec.date,
      importedAt: rec.importedAt,
      thumbnailDataUrl: await blobToDataUrl(rec.thumbnail),
      originalDataUrl: await blobToDataUrl(original),
    });
  }
  return {
    schema: "tiangshu-travel-backup-v1",
    exportedAt: new Date().toISOString(),
    count: items.length,
    items,
  };
}

export async function parseLocalPhotoBackup(
  file: File,
  existingIds: Set<string>,
): Promise<{ accepted: PreparedLocalPhoto[]; skipped: number }> {
  const text = await file.text();
  const parsed = JSON.parse(text) as Partial<LocalPhotoBackupBundle>;
  if (parsed?.schema !== "tiangshu-travel-backup-v1" || !Array.isArray(parsed.items)) {
    throw new Error("备份文件格式不正确，请选择天枢导出的 JSON 备份。");
  }

  const accepted: PreparedLocalPhoto[] = [];
  let skipped = 0;
  for (const item of parsed.items) {
    if (!item?.id || !item.originalDataUrl || !item.province || !item.city) {
      skipped += 1;
      continue;
    }
    if (existingIds.has(item.id)) {
      skipped += 1;
      continue;
    }
    const original = await dataUrlToBlob(item.originalDataUrl);
    const thumbnail = item.thumbnailDataUrl
      ? await dataUrlToBlob(item.thumbnailDataUrl)
      : await createThumbnail(original);
    accepted.push({
      record: {
        id: item.id,
        title: item.title || item.fileName || "未命名照片",
        fileName: item.fileName || `${item.id}.jpg`,
        province: item.province,
        provinceCode: item.provinceCode || "",
        city: item.city,
        cityCode: item.cityCode || "",
        date: item.date || "",
        importedAt: Number.isFinite(item.importedAt) ? item.importedAt : Date.now(),
        thumbnail,
      },
      original,
    });
  }
  return { accepted, skipped };
}
