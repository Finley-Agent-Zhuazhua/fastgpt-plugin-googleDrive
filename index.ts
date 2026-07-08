import { createToolHandler, defineToolSet } from "@fastgpt-plugin/sdk-factory";
import { createSharePermission, downloadFile, searchFiles, uploadFile } from "./src/operations";
import {
  createSharePermissionInputSchema,
  createSharePermissionOutputSchema,
  downloadFileInputSchema,
  downloadFileOutputSchema,
  googleDriveSecretSchema,
  searchFilesInputSchema,
  searchFilesOutputSchema,
  uploadFileInputSchema,
  uploadFileOutputSchema,
  type GoogleDriveSecrets,
} from "./src/schemas";

function getSecrets(secrets: GoogleDriveSecrets | undefined): GoogleDriveSecrets {
  if (!secrets?.accessToken?.trim()) {
    throw new Error("Google Drive accessToken secret is required");
  }
  return secrets;
}

const searchFilesHandler = createToolHandler({
  inputSchema: searchFilesInputSchema,
  outputSchema: searchFilesOutputSchema,
  secretSchema: googleDriveSecretSchema,
  handler: async (input, ctx) => searchFiles({
    ...input,
    ...getSecrets(ctx.secrets),
  }),
});

const uploadFileHandler = createToolHandler({
  inputSchema: uploadFileInputSchema,
  outputSchema: uploadFileOutputSchema,
  secretSchema: googleDriveSecretSchema,
  handler: async (input, ctx) => uploadFile({
    ...input,
    ...getSecrets(ctx.secrets),
  }),
});

const downloadFileHandler = createToolHandler({
  inputSchema: downloadFileInputSchema,
  outputSchema: downloadFileOutputSchema,
  secretSchema: googleDriveSecretSchema,
  handler: async (input, ctx) => downloadFile({
    ...input,
    ...getSecrets(ctx.secrets),
  }),
});

const createSharePermissionHandler = createToolHandler({
  inputSchema: createSharePermissionInputSchema,
  outputSchema: createSharePermissionOutputSchema,
  secretSchema: googleDriveSecretSchema,
  handler: async (input, ctx) => createSharePermission({
    ...input,
    ...getSecrets(ctx.secrets),
  }),
});

const toolSet = defineToolSet({
  manifest: {
    pluginId: "googleDrive",
    name: {
      en: "Google Drive",
      "zh-CN": "Google Drive",
    },
    description: {
      en: "Search, upload, download, and share Google Drive files.",
      "zh-CN": "搜索、上传、下载和共享 Google Drive 文件。",
    },
    version: "0.1.0",
    versionDescription: {
      en: "Initial version with file search, upload, download/export, and permission sharing tools.",
      "zh-CN": "初始版本，支持文件搜索、上传、下载/导出和共享权限创建。",
    },
    toolDescription:
      "Google Drive toolset for file search, text/base64 uploads, file downloads or Workspace exports, and sharing permissions using fixed Google Drive API endpoints.",
    tutorialUrl: "https://developers.google.com/drive/api/guides/about-sdk",
    tags: ["tools", "productivity"],
    permission: [],
  },
  secretSchema: googleDriveSecretSchema,
  children: [
    {
      id: "searchFiles",
      name: {
        en: "Search Files",
        "zh-CN": "搜索文件",
      },
      description: {
        en: "Search Google Drive files by query, name, MIME type, or folder.",
        "zh-CN": "按查询、名称、MIME 类型或文件夹搜索 Google Drive 文件。",
      },
      toolDescription:
        "Search Google Drive files with Drive query filters, name text, MIME type, folder ID, pagination, and trashed-file controls.",
      handler: searchFilesHandler,
    },
    {
      id: "uploadFile",
      name: {
        en: "Upload File",
        "zh-CN": "上传文件",
      },
      description: {
        en: "Upload text or base64 content to Google Drive.",
        "zh-CN": "将文本或 base64 内容上传到 Google Drive。",
      },
      toolDescription:
        "Upload a Google Drive file using text or base64 content, optional MIME type, description, and parent folder ID.",
      handler: uploadFileHandler,
    },
    {
      id: "downloadFile",
      name: {
        en: "Download File",
        "zh-CN": "下载文件",
      },
      description: {
        en: "Download a Drive file, or export a Google Workspace file.",
        "zh-CN": "下载 Drive 文件，或导出 Google Workspace 文件。",
      },
      toolDescription:
        "Download binary Drive file content as base64, or export Google Docs/Sheets/Slides by providing exportMimeType.",
      handler: downloadFileHandler,
    },
    {
      id: "createSharePermission",
      name: {
        en: "Create Share Permission",
        "zh-CN": "创建共享权限",
      },
      description: {
        en: "Share a Google Drive file with a user, group, domain, or anyone link.",
        "zh-CN": "将 Google Drive 文件共享给用户、群组、域名或任何人链接。",
      },
      toolDescription:
        "Create a Google Drive permission with type, role, email/domain target, discovery, and notification options.",
      handler: createSharePermissionHandler,
    },
  ],
});

export default toolSet;
