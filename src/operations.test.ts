import { afterEach, describe, expect, it, vi } from "vitest";
import { createSharePermission, downloadFile, searchFiles, uploadFile } from "./operations";
import { createSharePermissionInputSchema, uploadFileInputSchema } from "./schemas";

const ACCESS_TOKEN = "test-oauth-token";

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
    },
  });
}

function textResponse(data: string, mimeType = "text/plain"): Response {
  return new Response(data, {
    status: 200,
    headers: {
      "Content-Type": mimeType,
    },
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Google Drive schemas", () => {
  it("requires exactly one upload content source", () => {
    expect(() => uploadFileInputSchema.parse({ name: "empty.txt" })).toThrow(/exactly one/);
    expect(() => uploadFileInputSchema.parse({ name: "bad.txt", contentText: "a", contentBase64: "Yg==" })).toThrow(/exactly one/);
    expect(uploadFileInputSchema.parse({ name: "ok.txt", contentText: "" }).contentText).toBe("");
  });

  it("validates share permission target fields", () => {
    expect(() => createSharePermissionInputSchema.parse({ fileId: "file", type: "user", role: "reader" })).toThrow(/emailAddress/);
    expect(() => createSharePermissionInputSchema.parse({ fileId: "file", type: "domain", role: "reader" })).toThrow(/domain/);
    expect(() => createSharePermissionInputSchema.parse({ fileId: "file", type: "anyone", role: "reader", domain: "example.com" })).toThrow(/anyone/);
  });
});

describe("Google Drive operations", () => {
  it("formats search results", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(jsonResponse({
      nextPageToken: "next",
      files: [
        {
          id: "file-1",
          name: "Doc",
          mimeType: "text/plain",
          webViewLink: "https://drive.google.com/file/d/file-1/view",
          size: "12",
          modifiedTime: "2026-07-08T00:00:00Z",
          trashed: false,
        },
      ],
    }));

    await expect(searchFiles({ accessToken: ACCESS_TOKEN, nameContains: "Doc" })).resolves.toEqual({
      success: true,
      files: [
        {
          id: "file-1",
          name: "Doc",
          mimeType: "text/plain",
          webViewLink: "https://drive.google.com/file/d/file-1/view",
          size: "12",
          modifiedTime: "2026-07-08T00:00:00Z",
          trashed: false,
        },
      ],
      returnedCount: 1,
      nextPageToken: "next",
    });
  });

  it("formats uploaded file metadata", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(jsonResponse({
      id: "file-2",
      name: "upload.txt",
      mimeType: "text/plain",
      webContentLink: "https://drive.google.com/uc?id=file-2",
    }));

    await expect(uploadFile({
      accessToken: ACCESS_TOKEN,
      name: "upload.txt",
      mimeType: "text/plain",
      contentText: "hello",
    })).resolves.toEqual({
      success: true,
      file: {
        id: "file-2",
        name: "upload.txt",
        mimeType: "text/plain",
        webContentLink: "https://drive.google.com/uc?id=file-2",
      },
    });
  });

  it("returns downloaded content as base64 and optional text", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(textResponse("hello", "text/plain"));

    await expect(downloadFile({
      accessToken: ACCESS_TOKEN,
      fileId: "file-3",
      decodeText: true,
    })).resolves.toEqual({
      success: true,
      fileId: "file-3",
      mimeType: "text/plain",
      sizeBytes: 5,
      contentBase64: "aGVsbG8=",
      contentText: "hello",
    });
  });

  it("formats created share permissions", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(jsonResponse({
      id: "perm-1",
      type: "domain",
      role: "reader",
      domain: "example.com",
    }));

    await expect(createSharePermission({
      accessToken: ACCESS_TOKEN,
      fileId: "file-4",
      type: "domain",
      role: "reader",
      domain: "example.com",
      allowFileDiscovery: false,
    })).resolves.toEqual({
      success: true,
      permissionId: "perm-1",
      type: "domain",
      role: "reader",
      domain: "example.com",
    });
  });
});
