import type {
  InputSchemaMetaType,
  OutputSchemaMetaType,
  SecretSchemaMetaType,
} from "@fastgpt-plugin/sdk-factory";
import z from "zod";

const fileIdSchema = z.string().min(1).max(512).meta({
  title: "File ID",
  description: "Google Drive file ID.",
  toolDescription: "Google Drive file ID.",
} satisfies InputSchemaMetaType);

const mimeTypeSchema = z.string().min(1).max(255).meta({
  title: "MIME type",
  description: "MIME type, for example text/plain or application/pdf.",
  toolDescription: "MIME type string.",
} satisfies InputSchemaMetaType);

export const googleDriveSecretSchema = z.object({
  accessToken: z.string().min(1).meta({
    title: "Google OAuth access token",
    description: "OAuth 2.0 bearer token for Google Drive API. Store it as a secret and grant only the scopes needed for the requested actions.",
    isSecret: true,
  } satisfies SecretSchemaMetaType),
});

export const searchFilesInputSchema = z.object({
  query: z.string().min(1).max(1024).optional().nullable().meta({
    title: "Drive query",
    description: "Optional raw Google Drive files.list q expression. Additional filters are ANDed with this query.",
    toolDescription: "Google Drive search q expression.",
  } satisfies InputSchemaMetaType),
  nameContains: z.string().min(1).max(255).optional().nullable().meta({
    title: "Name contains",
    description: "Optional file name text to search for.",
    toolDescription: "Search files whose name contains this text.",
  } satisfies InputSchemaMetaType),
  mimeType: mimeTypeSchema.optional().nullable(),
  folderId: z.string().min(1).max(512).optional().nullable().meta({
    title: "Folder ID",
    description: "Optional parent folder ID to restrict the search.",
    toolDescription: "Only search files in this parent folder.",
  } satisfies InputSchemaMetaType),
  includeTrashed: z.boolean().optional().nullable().meta({
    title: "Include trashed",
    description: "Whether to include trashed files. Defaults to false.",
    toolDescription: "Include trashed files. Defaults to false.",
  } satisfies InputSchemaMetaType),
  pageSize: z.number().int().min(1).max(100).optional().nullable().meta({
    title: "Page size",
    description: "Maximum files to return, from 1 to 100. Defaults to 10.",
    toolDescription: "Maximum number of files to return.",
  } satisfies InputSchemaMetaType),
  pageToken: z.string().min(1).max(2048).optional().nullable().meta({
    title: "Page token",
    description: "Optional Google Drive nextPageToken for pagination.",
    toolDescription: "Pagination token from a previous searchFiles result.",
  } satisfies InputSchemaMetaType),
});

export const uploadFileInputSchema = z.object({
  name: z.string().min(1).max(255).meta({
    title: "File name",
    description: "Name for the uploaded Drive file.",
    toolDescription: "Name for the uploaded Google Drive file.",
  } satisfies InputSchemaMetaType),
  mimeType: mimeTypeSchema.optional().nullable(),
  parentFolderId: z.string().min(1).max(512).optional().nullable().meta({
    title: "Parent folder ID",
    description: "Optional Drive folder ID to upload into.",
    toolDescription: "Optional parent folder ID.",
  } satisfies InputSchemaMetaType),
  description: z.string().max(4096).optional().nullable().meta({
    title: "Description",
    description: "Optional file description.",
    toolDescription: "Optional Drive file description.",
  } satisfies InputSchemaMetaType),
  contentText: z.string().optional().nullable().meta({
    title: "Text content",
    description: "Text content to upload. Provide exactly one of contentText or contentBase64.",
    toolDescription: "Text content to upload.",
  } satisfies InputSchemaMetaType),
  contentBase64: z.string().min(1).optional().nullable().meta({
    title: "Base64 content",
    description: "Base64-encoded binary content to upload. Provide exactly one of contentText or contentBase64.",
    toolDescription: "Base64-encoded file content.",
  } satisfies InputSchemaMetaType),
}).refine(
  (input) => [typeof input.contentText === "string", typeof input.contentBase64 === "string"].filter(Boolean).length === 1,
  "Provide exactly one of contentText or contentBase64.",
);

export const downloadFileInputSchema = z.object({
  fileId: fileIdSchema,
  exportMimeType: mimeTypeSchema.optional().nullable().meta({
    title: "Export MIME type",
    description: "Required for Google Workspace files such as Docs/Sheets/Slides. Leave empty for binary Drive files.",
    toolDescription: "MIME type for exporting Google Workspace files.",
  } satisfies InputSchemaMetaType),
  decodeText: z.boolean().optional().nullable().meta({
    title: "Decode text",
    description: "Whether to include UTF-8 contentText in the output in addition to base64. Defaults to false.",
    toolDescription: "Also return UTF-8 text when true.",
  } satisfies InputSchemaMetaType),
});

export const createSharePermissionInputSchema = z.object({
  fileId: fileIdSchema,
  type: z.enum(["user", "group", "domain", "anyone"]).meta({
    title: "Permission type",
    description: "Drive permission target type.",
    toolDescription: "Share target type: user, group, domain, or anyone.",
  } satisfies InputSchemaMetaType),
  role: z.enum(["reader", "commenter", "writer"]).meta({
    title: "Role",
    description: "Drive permission role.",
    toolDescription: "Permission role: reader, commenter, or writer.",
  } satisfies InputSchemaMetaType),
  emailAddress: z.string().email().optional().nullable().meta({
    title: "Email address",
    description: "Required for user or group permissions.",
    toolDescription: "Email address for user/group sharing.",
  } satisfies InputSchemaMetaType),
  domain: z.string().min(1).max(255).optional().nullable().meta({
    title: "Domain",
    description: "Required for domain permissions.",
    toolDescription: "Domain name for domain-wide sharing.",
  } satisfies InputSchemaMetaType),
  allowFileDiscovery: z.boolean().optional().nullable().meta({
    title: "Allow file discovery",
    description: "Whether the file can be discovered by the permission target. Mostly relevant for domain/anyone permissions.",
    toolDescription: "Allow discovery for this permission.",
  } satisfies InputSchemaMetaType),
  sendNotificationEmail: z.boolean().optional().nullable().meta({
    title: "Send notification email",
    description: "Whether Google should send notification email for user/group shares. Defaults to false.",
    toolDescription: "Send Google Drive share notification email.",
  } satisfies InputSchemaMetaType),
}).superRefine((input, ctx) => {
  if ((input.type === "user" || input.type === "group") && !input.emailAddress) {
    ctx.addIssue({ code: "custom", message: "emailAddress is required for user or group permissions." });
  }
  if (input.type === "domain" && !input.domain) {
    ctx.addIssue({ code: "custom", message: "domain is required for domain permissions." });
  }
  if (input.type === "anyone" && (input.emailAddress || input.domain)) {
    ctx.addIssue({ code: "custom", message: "anyone permissions must not include emailAddress or domain." });
  }
});

const driveFileOutputSchema = z.object({
  id: z.string().meta({ title: "File ID" } satisfies OutputSchemaMetaType),
  name: z.string().optional().meta({ title: "Name" } satisfies OutputSchemaMetaType),
  mimeType: z.string().optional().meta({ title: "MIME type" } satisfies OutputSchemaMetaType),
  webViewLink: z.string().optional().meta({ title: "Web view link" } satisfies OutputSchemaMetaType),
  webContentLink: z.string().optional().meta({ title: "Web content link" } satisfies OutputSchemaMetaType),
  size: z.string().optional().meta({ title: "Size" } satisfies OutputSchemaMetaType),
  modifiedTime: z.string().optional().meta({ title: "Modified time" } satisfies OutputSchemaMetaType),
  trashed: z.boolean().optional().meta({ title: "Trashed" } satisfies OutputSchemaMetaType),
});

export const searchFilesOutputSchema = z.object({
  success: z.literal(true).meta({ title: "Success" } satisfies OutputSchemaMetaType),
  files: z.array(driveFileOutputSchema).meta({ title: "Files" } satisfies OutputSchemaMetaType),
  returnedCount: z.number().int().nonnegative().meta({ title: "Returned count" } satisfies OutputSchemaMetaType),
  nextPageToken: z.string().optional().meta({ title: "Next page token" } satisfies OutputSchemaMetaType),
});

export const uploadFileOutputSchema = z.object({
  success: z.literal(true).meta({ title: "Success" } satisfies OutputSchemaMetaType),
  file: driveFileOutputSchema.meta({ title: "File" } satisfies OutputSchemaMetaType),
});

export const downloadFileOutputSchema = z.object({
  success: z.literal(true).meta({ title: "Success" } satisfies OutputSchemaMetaType),
  fileId: z.string().meta({ title: "File ID" } satisfies OutputSchemaMetaType),
  mimeType: z.string().optional().meta({ title: "MIME type" } satisfies OutputSchemaMetaType),
  sizeBytes: z.number().int().nonnegative().meta({ title: "Size bytes" } satisfies OutputSchemaMetaType),
  contentBase64: z.string().meta({ title: "Content base64" } satisfies OutputSchemaMetaType),
  contentText: z.string().optional().meta({ title: "Content text" } satisfies OutputSchemaMetaType),
});

export const createSharePermissionOutputSchema = z.object({
  success: z.literal(true).meta({ title: "Success" } satisfies OutputSchemaMetaType),
  permissionId: z.string().meta({ title: "Permission ID" } satisfies OutputSchemaMetaType),
  type: z.string().optional().meta({ title: "Type" } satisfies OutputSchemaMetaType),
  role: z.string().optional().meta({ title: "Role" } satisfies OutputSchemaMetaType),
  emailAddress: z.string().optional().meta({ title: "Email address" } satisfies OutputSchemaMetaType),
  domain: z.string().optional().meta({ title: "Domain" } satisfies OutputSchemaMetaType),
});

export type GoogleDriveSecrets = z.output<typeof googleDriveSecretSchema>;
export type SearchFilesInputSchema = z.output<typeof searchFilesInputSchema>;
export type UploadFileInputSchema = z.output<typeof uploadFileInputSchema>;
export type DownloadFileInputSchema = z.output<typeof downloadFileInputSchema>;
export type CreateSharePermissionInputSchema = z.output<typeof createSharePermissionInputSchema>;
export type SearchFilesOutput = z.output<typeof searchFilesOutputSchema>;
export type UploadFileOutput = z.output<typeof uploadFileOutputSchema>;
export type DownloadFileOutput = z.output<typeof downloadFileOutputSchema>;
export type CreateSharePermissionOutput = z.output<typeof createSharePermissionOutputSchema>;
