import { afterEach, describe, expect, it, vi } from "vitest";
import { buildDriveQuery, DRIVE_API_BASE, DRIVE_UPLOAD_BASE, escapeDriveQueryString, GoogleDriveClient } from "./client";

const ACCESS_TOKEN = "test-oauth-token";

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
    },
  });
}

function binaryResponse(data: string, mimeType = "text/plain"): Response {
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

describe("Google Drive client", () => {
  it("requires an access token secret", () => {
    expect(() => new GoogleDriveClient("   ")).toThrow(/accessToken/);
  });

  it("builds Drive query filters safely", () => {
    expect(escapeDriveQueryString("O'Reilly\\Docs")).toBe("O\\'Reilly\\\\Docs");
    expect(buildDriveQuery({
      query: "mimeType != 'application/vnd.google-apps.folder'",
      nameContains: "Report",
      mimeType: "application/pdf",
      folderId: "folder123",
    })).toBe("(mimeType != 'application/vnd.google-apps.folder') and name contains 'Report' and mimeType = 'application/pdf' and 'folder123' in parents and trashed = false");
  });

  it("searches files using fixed Google Drive API host and bearer auth", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({ files: [], nextPageToken: "next" }));
    const client = new GoogleDriveClient(ACCESS_TOKEN, { fetchFn: fetchMock });

    await client.searchFiles({ nameContains: "Plan", pageSize: 5, includeTrashed: false });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    const parsed = new URL(String(url));
    expect(`${parsed.origin}${parsed.pathname}`).toBe(`${DRIVE_API_BASE}/files`);
    expect(parsed.searchParams.get("pageSize")).toBe("5");
    expect(parsed.searchParams.get("q")).toBe("name contains 'Plan' and trashed = false");
    expect(init?.method).toBe("GET");
    expect((init?.headers as Record<string, string>).Authorization).toBe(`Bearer ${ACCESS_TOKEN}`);
  });

  it("uploads multipart content to the fixed upload host", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({ id: "file-1", name: "note.txt", mimeType: "text/plain" }));
    const client = new GoogleDriveClient(ACCESS_TOKEN, { fetchFn: fetchMock });

    await client.uploadFile({ name: "note.txt", mimeType: "text/plain", parentFolderId: "folder-1", contentText: "hello" });

    const [url, init] = fetchMock.mock.calls[0] ?? [];
    const parsed = new URL(String(url));
    expect(`${parsed.origin}${parsed.pathname}`).toBe(`${DRIVE_UPLOAD_BASE}/files`);
    expect(parsed.searchParams.get("uploadType")).toBe("multipart");
    expect(init?.method).toBe("POST");
    expect((init?.headers as Record<string, string>)["X-Upload-Content-Type"]).toBe("text/plain");
    const bodyText = await (init?.body as Blob).text();
    expect(bodyText).toContain('"name":"note.txt"');
    expect(bodyText).toContain('"parents":["folder-1"]');
    expect(bodyText).toContain("hello");
  });

  it("downloads media and exports Workspace files", async () => {
    const fetchMock = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(binaryResponse("plain file", "text/plain"))
      .mockResolvedValueOnce(binaryResponse("sheet,csv", "text/csv"));
    const client = new GoogleDriveClient(ACCESS_TOKEN, { fetchFn: fetchMock });

    await client.downloadFile({ fileId: "file-1" });
    await client.downloadFile({ fileId: "sheet-1", exportMimeType: "text/csv" });

    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(`${DRIVE_API_BASE}/files/file-1?alt=media&supportsAllDrives=true`);
    expect(String(fetchMock.mock.calls[1]?.[0])).toBe(`${DRIVE_API_BASE}/files/sheet-1/export?mimeType=text%2Fcsv`);
  });

  it("creates sharing permissions without endpoint overrides", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({ id: "perm-1", type: "user", role: "reader", emailAddress: "user@example.com" }));
    const client = new GoogleDriveClient(ACCESS_TOKEN, { fetchFn: fetchMock });

    await client.createSharePermission({
      fileId: "file-1",
      type: "user",
      role: "reader",
      emailAddress: "user@example.com",
      sendNotificationEmail: false,
    });

    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(String(url)).toBe(`${DRIVE_API_BASE}/files/file-1/permissions?fields=id%2Ctype%2Crole%2CemailAddress%2Cdomain&supportsAllDrives=true&sendNotificationEmail=false`);
    expect(JSON.parse(String(init?.body))).toEqual({ type: "user", role: "reader", emailAddress: "user@example.com" });
  });

  it("throws helpful API errors", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({ error: { message: "insufficient scope" } }, 403));
    const client = new GoogleDriveClient(ACCESS_TOKEN, { fetchFn: fetchMock });

    await expect(client.searchFiles({})).rejects.toThrow("insufficient scope");
  });
});
