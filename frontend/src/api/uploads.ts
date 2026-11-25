import { apiClient } from './client';

/**
 * Convert a backend upload path (e.g. `/api/v1/uploads/resumes/...`) into
 * a path relative to `apiClient` (`baseURL` already includes `/api`).
 */
export function normalizeUploadEndpoint(uploadUrl: string): string {
  if (uploadUrl.startsWith('/api/v1/')) {
    return uploadUrl.slice('/api/v1'.length);
  }
  if (uploadUrl.startsWith('/api/')) {
    return uploadUrl.slice('/api'.length);
  }
  return uploadUrl;
}

/**
 * Fetch an access-controlled upload via Axios (attaching JWT Bearer token)
 * and trigger browser download or new-tab preview.
 */
export async function openAuthenticatedUpload(
  uploadUrl: string,
  options?: { download?: boolean; filename?: string }
) {
  const endpoint = normalizeUploadEndpoint(uploadUrl);
  const res = await apiClient.get(endpoint, {
    params: options?.download ? { download: '1' } : undefined,
    responseType: 'blob',
  });
  const blobUrl = URL.createObjectURL(res.data);

  if (options?.download) {
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = options.filename || 'attachment';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
  } else {
    window.open(blobUrl, '_blank', 'noopener,noreferrer');
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
  }
}
