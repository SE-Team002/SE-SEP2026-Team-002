import { apiClient } from './client';

export function normalizeUploadEndpoint(uploadUrl: string): string {
  if (uploadUrl.startsWith('/api/v1/')) {
    return uploadUrl.slice('/api/v1'.length);
  }
  if (uploadUrl.startsWith('/api/')) {
    return uploadUrl.slice('/api'.length);
  }
  return uploadUrl;
}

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
