import fs from "fs/promises";
import path from "path";

/** 源码在 api/lib/，打包后是单文件 dist/boot.js，两种情况都要落到仓库根下的 data/ */
const APP_ROOT =
  path.basename(import.meta.dirname) === "dist"
    ? path.resolve(import.meta.dirname, "..")
    : path.resolve(import.meta.dirname, "../..");

export const DATA_ROOT = path.join(APP_ROOT, "data");
export const UPLOADS_ROOT = path.join(DATA_ROOT, "uploads");
export const AVATAR_DIR = path.join(UPLOADS_ROOT, "avatars");
export const CONTENT_IMAGES_DIR = path.join(UPLOADS_ROOT, "content-images");
export const CONTENT_DIAGRAMS_DIR = path.join(UPLOADS_ROOT, "content-diagrams");

export async function ensureUploadDirs() {
  await fs.mkdir(AVATAR_DIR, { recursive: true });
  await fs.mkdir(CONTENT_IMAGES_DIR, { recursive: true });
}

/** 删除一个计划的全部配图 */
export async function removePlanUploads(planId: number) {
  await Promise.all(
    [CONTENT_IMAGES_DIR, CONTENT_DIAGRAMS_DIR].map((dir) =>
      fs.rm(path.join(dir, String(planId)), { recursive: true, force: true }),
    ),
  );
}

export function isFsPermissionError(error: unknown) {
  const code = (error as NodeJS.ErrnoException | undefined)?.code;
  return code === "EACCES" || code === "EPERM";
}
