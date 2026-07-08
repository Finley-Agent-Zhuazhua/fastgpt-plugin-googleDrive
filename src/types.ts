export type FetchLike = typeof fetch;

export type GoogleDriveClientOptions = {
  fetchFn?: FetchLike;
};

export type DriveFileSummary = {
  id: string;
  name?: string;
  mimeType?: string;
  webViewLink?: string;
  webContentLink?: string;
  size?: string;
  modifiedTime?: string;
  trashed?: boolean;
};

export type SearchFilesInput = {
  query?: string | null | undefined;
  nameContains?: string | null | undefined;
  mimeType?: string | null | undefined;
  folderId?: string | null | undefined;
  includeTrashed?: boolean | null | undefined;
  pageSize?: number | null | undefined;
  pageToken?: string | null | undefined;
};

export type UploadFileInput = {
  name: string;
  mimeType?: string | null | undefined;
  parentFolderId?: string | null | undefined;
  description?: string | null | undefined;
  contentText?: string | null | undefined;
  contentBase64?: string | null | undefined;
};

export type DownloadFileInput = {
  fileId: string;
  exportMimeType?: string | null | undefined;
  decodeText?: boolean | null | undefined;
};

export type CreateSharePermissionInput = {
  fileId: string;
  type: "user" | "group" | "domain" | "anyone";
  role: "reader" | "commenter" | "writer";
  emailAddress?: string | null | undefined;
  domain?: string | null | undefined;
  allowFileDiscovery?: boolean | null | undefined;
  sendNotificationEmail?: boolean | null | undefined;
};

export type PermissionSummary = {
  id: string;
  type?: string | undefined;
  role?: string | undefined;
  emailAddress?: string | undefined;
  domain?: string | undefined;
};
