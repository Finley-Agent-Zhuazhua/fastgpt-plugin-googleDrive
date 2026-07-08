import { Buffer } from "node:buffer";
import { formatDriveFile, formatPermission, GoogleDriveClient } from "./client";
import type {
  CreateSharePermissionInputSchema,
  CreateSharePermissionOutput,
  DownloadFileInputSchema,
  DownloadFileOutput,
  GoogleDriveSecrets,
  SearchFilesInputSchema,
  SearchFilesOutput,
  UploadFileInputSchema,
  UploadFileOutput,
} from "./schemas";

export async function searchFiles(input: SearchFilesInputSchema & GoogleDriveSecrets): Promise<SearchFilesOutput> {
  const client = new GoogleDriveClient(input.accessToken);
  const response = await client.searchFiles(input);
  const files = Array.isArray(response.files) ? response.files.map(formatDriveFile) : [];
  const output: SearchFilesOutput = {
    success: true,
    files,
    returnedCount: files.length,
  };
  if (typeof response.nextPageToken === "string" && response.nextPageToken.length > 0) {
    output.nextPageToken = response.nextPageToken;
  }
  return output;
}

export async function uploadFile(input: UploadFileInputSchema & GoogleDriveSecrets): Promise<UploadFileOutput> {
  const client = new GoogleDriveClient(input.accessToken);
  const response = await client.uploadFile(input);
  return {
    success: true,
    file: formatDriveFile(response),
  };
}

export async function downloadFile(input: DownloadFileInputSchema & GoogleDriveSecrets): Promise<DownloadFileOutput> {
  const client = new GoogleDriveClient(input.accessToken);
  const response = await client.downloadFile(input);
  const output: DownloadFileOutput = {
    success: true,
    fileId: input.fileId,
    sizeBytes: response.bytes.byteLength,
    contentBase64: Buffer.from(response.bytes).toString("base64"),
  };
  if (response.mimeType) {
    output.mimeType = response.mimeType;
  }
  if (input.decodeText) {
    output.contentText = new TextDecoder().decode(response.bytes);
  }
  return output;
}

export async function createSharePermission(input: CreateSharePermissionInputSchema & GoogleDriveSecrets): Promise<CreateSharePermissionOutput> {
  const client = new GoogleDriveClient(input.accessToken);
  const permission = formatPermission(await client.createSharePermission(input));
  const output: CreateSharePermissionOutput = {
    success: true,
    permissionId: permission.id,
  };
  if (permission.type) {
    output.type = permission.type;
  }
  if (permission.role) {
    output.role = permission.role;
  }
  if (permission.emailAddress) {
    output.emailAddress = permission.emailAddress;
  }
  if (permission.domain) {
    output.domain = permission.domain;
  }
  return output;
}
