/**
 * Fixes multer's latin1-decoded UTF-8 filenames so Cyrillic and other non-ASCII names stay intact.
 */
export function decodeUploadFilename(rawName: string): string {
  try {
    const decoded = Buffer.from(rawName, 'latin1').toString('utf8');
    // Keep decoded only if it does not introduce replacement characters when original was valid
    if (!decoded.includes('\uFFFD')) {
      return decoded;
    }
    return rawName;
  } catch {
    return rawName;
  }
}

/**
 * Builds an RFC 5987 Content-Disposition header supporting UTF-8 filenames.
 */
export function contentDispositionHeader(fileName: string): string {
  const fallback = fileName.replace(/[^\x20-\x7E]/g, '_').replace(/["\\]/g, '_') || 'download';
  const encoded = encodeURIComponent(fileName).replace(/['()]/g, escape).replace(/\*/g, '%2A');
  return `attachment; filename="${fallback}"; filename*=UTF-8''${encoded}`;
}
