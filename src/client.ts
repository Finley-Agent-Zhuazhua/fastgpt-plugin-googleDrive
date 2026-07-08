import { Buffer } from "node:buffer";
import type {
  CreateSharePermissionInput,
  DownloadFileInput,
  DriveFileSummary,
  GoogleDriveClientOptions,
  PermissionSummary,
  SearchFilesInput,
  UploadFileInput,
} from "./types";

export const DRIVE_API_BASE = "https://www.googleapis.com/drive/v3";
export const DRIVE_UPLOAD_BASE = "https://www.googleapis.com/upload/drive/v3";

const FILE_FIELDS = "id,name,mimeType,webViewLink,webContentLink,size,modifiedTime,trashed";

export class GoogleDriveClient {
  private readonly accessToken: string;
  private readonly fetchFn: typeof fetch;

  constructor(accessToken: string, options: GoogleDriveClientOptions = {}) {
    const trimmed = accessToken.trim();
    if (!trimmed) {
      throw new Error("Google Drive accessToken secret is required");
    }
    this.accessToken = trimmed;
    this.fetchFn = options.fetchFn ?? fetch;
  }

  async searchFiles(input: SearchFilesInput): Promise<Record<string, unknown>> {
    const url = this.apiUrl("/files");
    url.searchParams.set("fields", `nextPageToken,files(${FILE_FIELDS})`);
    url.searchParams.set("pageSize", String(input.pageSize ?? 10));
    url.searchParams.set("supportsAllDrives", "true");
    url.searchParams.set("includeItemsFromAllDrives", "true");
    const query = buildDriveQuery(input);
    if (query) {
      url.searchParams.set("q", query);
    }
    if (input.pageToken) {
      url.searchParams.set("pageToken", input.pageToken);
    }
    return this.requestJson("GET", url);
  }

  async uploadFile(input: UploadFileInput): Promise<Record<string, unknown>> {
    const metadata: Record<string, unknown> = {
      name: input.name,
    };
    copyString(metadata, "mimeType", input.mimeType);
    copyString(metadata, "description", input.description);
    if (input.parentFolderId) {
      metadata.parents = [input.parentFolderId];
    }

    const mediaType = input.mimeType ?? (typeof input.contentText === "string" ? "text/plain" : "application/octet-stream");
    const bytes = typeof input.contentText === "string"
      ? Buffer.from(input.contentText, "utf8")
      : Buffer.from(input.contentBase64 ?? "", "base64");
    const boundary = `fastgpt-google-drive-${Date.now().toString(36)}`;
    const body = new Blob([
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n`,
      new Uint8Array(bytes),
      `\r\n--${boundary}--\r\n`,
    ], { type: `multipart/related; boundary=${boundary}` });

    const url = this.uploadUrl("/files");
    url.searchParams.set("uploadType", "multipart");
    url.searchParams.set("fields", FILE_FIELDS);
    return this.requestJson("POST", url, body, {
      "Content-Type": `multipart/related; boundary=${boundary}`,
      "X-Upload-Content-Type": mediaType,
    });
  }

  async downloadFile(input: DownloadFileInput): Promise<{ bytes: Uint8Array; mimeType?: string }> {
    const path = input.exportMimeType
      ? `/files/${encodeURIComponent(input.fileId)}/export`
      : `/files/${encodeURIComponent(input.fileId)}`;
    const url = this.apiUrl(path);
    if (input.exportMimeType) {
      url.searchParams.set("mimeType", input.exportMimeType);
    } else {
      url.searchParams.set("alt", "media");
      url.searchParams.set("supportsAllDrives", "true");
    }
    return this.requestBytes("GET", url);
  }

  async createSharePermission(input: CreateSharePermissionInput): Promise<Record<string, unknown>> {
    const url = this.apiUrl(`/files/${encodeURIComponent(input.fileId)}/permissions`);
    url.searchParams.set("fields", "id,type,role,emailAddress,domain");
    url.searchParams.set("supportsAllDrives", "true");
    url.searchParams.set("sendNotificationEmail", String(input.sendNotificationEmail ?? false));

    const body: Record<string, unknown> = {
      type: input.type,
      role: input.role,
    };
    copyString(body, "emailAddress", input.emailAddress);
    copyString(body, "domain", input.domain);
    if (typeof input.allowFileDiscovery === "boolean") {
      body.allowFileDiscovery = input.allowFileDiscovery;
    }
    return this.requestJson("POST", url, JSON.stringify(body), {
      "Content-Type": "application/json",
    });
  }

  private apiUrl(pathname: string): URL {
    return new URL(`${DRIVE_API_BASE}${pathname}`);
  }

  private uploadUrl(pathname: string): URL {
    return new URL(`${DRIVE_UPLOAD_BASE}${pathname}`);
  }

  private async requestJson(method: "GET" | "POST", url: URL, body?: BodyInit, extraHeaders: Record<string, string> = {}): Promise<Record<string, unknown>> {
    const init: RequestInit = {
      method,
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${this.accessToken}`,
        ...extraHeaders,
      },
    };
    if (body !== undefined) {
      init.body = body;
    }
    const response = await this.fetchFn(url, init);
    const text = await response.text();
    const parsed = text ? parseJson(text, url.pathname) : {};
    if (!response.ok) {
      throw new Error(`Google Drive API ${method} ${url.pathname} failed: ${extractErrorMessage(parsed, response.statusText)}`);
    }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error(`Google Drive API ${method} ${url.pathname} returned a non-object response`);
    }
    return parsed as Record<string, unknown>;
  }

  private async requestBytes(method: "GET", url: URL): Promise<{ bytes: Uint8Array; mimeType?: string }> {
    const response = await this.fetchFn(url, {
      method,
      headers: {
        Authorization: `Bearer ${this.accessToken}`,
      },
    });
    const buffer = new Uint8Array(await response.arrayBuffer());
    if (!response.ok) {
      const errorText = new TextDecoder().decode(buffer);
      let parsed: unknown = {};
      if (errorText) {
        try {
          parsed = JSON.parse(errorText) as unknown;
        } catch {
          parsed = { message: errorText };
        }
      }
      throw new Error(`Google Drive API ${method} ${url.pathname} failed: ${extractErrorMessage(parsed, response.statusText)}`);
    }
    const mimeType = response.headers.get("Content-Type") ?? undefined;
    return mimeType ? { bytes: buffer, mimeType } : { bytes: buffer };
  }
}

export function buildDriveQuery(input: SearchFilesInput): string {
  const parts: string[] = [];
  if (input.query) {
    parts.push(`(${input.query})`);
  }
  if (input.nameContains) {
    parts.push(`name contains '${escapeDriveQueryString(input.nameContains)}'`);
  }
  if (input.mimeType) {
    parts.push(`mimeType = '${escapeDriveQueryString(input.mimeType)}'`);
  }
  if (input.folderId) {
    parts.push(`'${escapeDriveQueryString(input.folderId)}' in parents`);
  }
  if (!input.includeTrashed) {
    parts.push("trashed = false");
  }
  return parts.join(" and ");
}

export function escapeDriveQueryString(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

export function formatDriveFile(value: unknown): DriveFileSummary {
  const record = readObject(value, "Google Drive file");
  const id = readString(record.id);
  if (!id) {
    throw new Error("Google Drive file missing id");
  }
  const output: DriveFileSummary = { id };
  copyString(output, "name", record.name);
  copyString(output, "mimeType", record.mimeType);
  copyString(output, "webViewLink", record.webViewLink);
  copyString(output, "webContentLink", record.webContentLink);
  copyString(output, "modifiedTime", record.modifiedTime);
  if (typeof record.size === "string" || typeof record.size === "number") {
    output.size = String(record.size);
  }
  if (typeof record.trashed === "boolean") {
    output.trashed = record.trashed;
  }
  return output;
}

export function formatPermission(value: unknown): PermissionSummary {
  const record = readObject(value, "Google Drive permission");
  const id = readString(record.id);
  if (!id) {
    throw new Error("Google Drive permission missing id");
  }
  const output: PermissionSummary = { id };
  copyString(output, "type", record.type);
  copyString(output, "role", record.role);
  copyString(output, "emailAddress", record.emailAddress);
  copyString(output, "domain", record.domain);
  return output;
}

function readObject(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`${label} must be an object`);
  }
  return value as Record<string, unknown>;
}

function readString(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function copyString(target: Record<string, unknown>, key: string, value: unknown): void {
  if (typeof value === "string" && value.length > 0) {
    target[key] = value;
  }
}

function parseJson(input: string, label: string): unknown {
  try {
    return JSON.parse(input) as unknown;
  } catch (error) {
    throw new Error(`Invalid JSON from Google Drive ${label}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

function extractErrorMessage(payload: unknown, fallback: string): string {
  if (payload && typeof payload === "object" && !Array.isArray(payload)) {
    const record = payload as Record<string, unknown>;
    if (typeof record.message === "string") {
      return record.message;
    }
    if (typeof record.error === "string") {
      return record.error;
    }
    if (record.error && typeof record.error === "object" && !Array.isArray(record.error)) {
      const errorRecord = record.error as Record<string, unknown>;
      if (typeof errorRecord.message === "string") {
        return errorRecord.message;
      }
    }
  }
  return fallback;
}
