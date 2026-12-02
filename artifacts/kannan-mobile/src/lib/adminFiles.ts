import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { apiResponse } from './api';

const safeName = (name: string) => name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 160) || 'kannan-export';

async function exportResponse(path: string) {
  if (!path.startsWith('/admin/')) throw new Error('This is not an administrator export.');
  return apiResponse(path);
}

/** Preserve the uploaded reports and PDFs using a native share/save sheet. */
export async function download(path: string, filename: string) {
  const name = safeName(filename);
  if (Platform.OS === 'web') {
    const response = await exportResponse(path);
    const url = URL.createObjectURL(await response.blob());
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    return;
  }
  if (!await Sharing.isAvailableAsync()) throw new Error('File sharing is unavailable on this device.');
  const response = await exportResponse(path);
  const file = new File(Paths.cache, `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${name}`);
  try {
    file.create();
    file.write(new Uint8Array(await response.arrayBuffer()));
    await Sharing.shareAsync(file.uri, {
      mimeType: response.headers.get('content-type')?.split(';')[0] ?? 'application/octet-stream',
      dialogTitle: `Save or share ${name}`,
      ...(name.endsWith('.pdf') ? { UTI: 'com.adobe.pdf' } : {}),
    });
  } finally {
    if (file.exists) file.delete();
  }
}

export async function openPdf(path: string) {
  if (Platform.OS !== 'web') return download(path, 'kannan-document.pdf');
  // Open during the tap itself, before fetching, to avoid popup blocking.
  const tab = window.open('about:blank', '_blank');
  if (!tab) throw new Error('Allow popups to open this PDF, then try again.');
  try {
    const response = await exportResponse(path);
    const url = URL.createObjectURL(await response.blob());
    tab.location.href = url;
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (error) {
    tab.close();
    throw error;
  }
}
