# Google Drive FastGPT Plugin

A FastGPT community toolset for common Google Drive file workflows.

## Tools

- `searchFiles` — search Drive files by Google Drive query, name text, MIME type, or parent folder.
- `uploadFile` — upload text or base64 content with file metadata.
- `downloadFile` — download binary file content, or export Google Workspace files to a requested MIME type.
- `createSharePermission` — create a Drive sharing permission for a user, group, domain, or anyone link.

## Credentials

Configure the plugin secret `accessToken` with an OAuth 2.0 access token that has the minimum Drive scopes needed for the tools you call, such as `https://www.googleapis.com/auth/drive.file` or a read-only Drive scope for search/download-only use.

The plugin uses fixed Google Drive API hosts (`www.googleapis.com` and `www.googleapis.com/upload`) and does not accept endpoint overrides from user input.

## Development

```bash
pnpm install --ignore-workspace
pnpm run type-check
pnpm test
pnpm build
pnpm check
pnpm run pack
```
