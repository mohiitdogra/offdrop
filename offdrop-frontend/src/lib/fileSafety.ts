export const BUNDLE_CAUTION_MESSAGE =
  'This bundle might contain harmful files. Accept only if you trust the sender.';

export const BLOCKED_EXTENSIONS = [
  '.exe',
  '.bat',
  '.cmd',
  '.msi',
  '.msp',
  '.msix',
  '.appx',
  '.appxbundle',
  '.com',
  '.scr',
  '.pif',
  '.cpl',
  '.hta',
  '.ps1',
  '.psm1',
  '.psd1',
  '.ps1xml',
  '.vbs',
  '.vbe',
  '.jse',
  '.wsf',
  '.wsh',
  '.sh',
  '.bash',
  '.zsh',
  '.csh',
  '.ksh',
  '.command',
  '.run',
  '.reg',
  '.lnk',
  '.inf',
  '.scf',
  '.url',
  '.dll',
  '.sys',
  '.drv',
  '.ocx',
  '.ax',
] as const;

const BLOCKED_SET = new Set<string>(BLOCKED_EXTENSIONS);

const ARCHIVE_SET = new Set<string>([
  '.zip',
  '.rar',
  '.7z',
  '.tar',
  '.gz',
  '.tgz',
  '.bz2',
  '.xz',
  '.zst',
  '.cab',
  '.iso',
  '.img',
]);

const PACKAGE_SET = new Set<string>([
  '.apk',
  '.ipa',
  '.dmg',
  '.pkg',
  '.deb',
  '.rpm',
  '.appimage',
  '.jar',
  '.war',
]);

const MACRO_DOC_SET = new Set<string>([
  '.docm',
  '.xlsm',
  '.pptm',
  '.dotm',
  '.xlam',
]);

const SCRIPT_WEB_SET = new Set<string>([
  '.js',
  '.mjs',
  '.cjs',
  '.ts',
  '.tsx',
  '.jsx',
  '.py',
  '.rb',
  '.pl',
  '.php',
  '.html',
  '.htm',
  '.xhtml',
  '.svg',
  '.xml',
  '.sql',
  '.wasm',
  '.cs',
  '.java',
  '.c',
  '.cpp',
  '.h',
  '.go',
  '.rs',
  '.swift',
  '.kt',
]);

const SAFE_SET = new Set<string>([
  // Images (SVG excluded because it can embed scripts)
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.webp',
  '.avif',
  '.bmp',
  '.ico',
  '.tif',
  '.tiff',
  '.heic',
  '.heif',
  // Documents & plain notes
  '.pdf',
  '.txt',
  '.md',
  '.markdown',
  '.rtf',
  '.csv',
  '.tsv',
  '.log',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.ppt',
  '.pptx',
  '.odt',
  '.ods',
  '.odp',
  '.pages',
  '.numbers',
  '.key',
  '.epub',
  // Audio & video
  '.mp3',
  '.wav',
  '.ogg',
  '.flac',
  '.aac',
  '.m4a',
  '.opus',
  '.mp4',
  '.mov',
  '.webm',
  '.mkv',
  '.avi',
  '.m4v',
  // Passive data & fonts
  '.json',
  '.yaml',
  '.yml',
  '.toml',
  '.ttf',
  '.otf',
  '.woff',
  '.woff2',
]);

export function normalizeExtension(fileName: string): string {
  const trimmed = fileName.trim().replace(/[.\s]+$/, '');
  const lastSlash = Math.max(trimmed.lastIndexOf('/'), trimmed.lastIndexOf('\\'));
  const baseName = lastSlash >= 0 ? trimmed.slice(lastSlash + 1) : trimmed;
  const dotIndex = baseName.lastIndexOf('.');
  return dotIndex >= 0 ? baseName.slice(dotIndex).toLowerCase() : '';
}

export function isBlockedFile(fileName: string): { blocked: boolean; ext: string } {
  const ext = normalizeExtension(fileName);
  return { blocked: ext.length > 0 && BLOCKED_SET.has(ext), ext };
}

export interface FileSafetyResult {
  status: 'blocked' | 'caution' | 'safe';
  ext: string;
  reason: string | null;
}

export function assessFileSafety(
  fileName: string,
  contentType = '',
  backendCaution?: boolean,
  backendReason?: string | null
): FileSafetyResult {
  const ext = normalizeExtension(fileName);
  const mime = contentType.trim().toLowerCase();

  if (ext && BLOCKED_SET.has(ext)) {
    return { status: 'blocked', ext, reason: 'Blocked executable' };
  }

  if (
    ARCHIVE_SET.has(ext) ||
    mime === 'application/zip' ||
    mime === 'application/x-zip-compressed' ||
    mime === 'application/x-rar-compressed' ||
    mime === 'application/x-7z-compressed'
  ) {
    return { status: 'caution', ext, reason: backendReason || 'Archive' };
  }

  if (PACKAGE_SET.has(ext)) {
    return { status: 'caution', ext, reason: backendReason || 'Installer / Package' };
  }

  if (MACRO_DOC_SET.has(ext)) {
    return { status: 'caution', ext, reason: backendReason || 'Macro document' };
  }

  if (
    SCRIPT_WEB_SET.has(ext) ||
    mime === 'image/svg+xml' ||
    mime === 'text/html' ||
    mime === 'application/javascript' ||
    mime === 'text/javascript'
  ) {
    return { status: 'caution', ext, reason: backendReason || 'Code / Script' };
  }

  if (backendCaution) {
    return { status: 'caution', ext, reason: backendReason || 'Unverified format' };
  }

  if (ext && SAFE_SET.has(ext)) {
    return { status: 'safe', ext, reason: null };
  }

  return { status: 'caution', ext, reason: backendReason || 'Unverified format' };
}

export interface BundleSafetySummary {
  hasCaution: boolean;
  message: string | null;
  cautionFiles: Array<{ name: string; reason: string }>;
}

export function assessBundleSafety(
  files: Array<{
    originalFileName: string;
    contentType?: string;
    requiresCaution?: boolean;
    cautionReason?: string | null;
  }>,
  backendHasCaution?: boolean,
  backendCautionMessage?: string | null
): BundleSafetySummary {
  const cautionFiles: Array<{ name: string; reason: string }> = [];

  for (const file of files) {
    const assessment = assessFileSafety(
      file.originalFileName,
      file.contentType ?? '',
      file.requiresCaution,
      file.cautionReason
    );
    if (assessment.status === 'caution' || assessment.status === 'blocked') {
      cautionFiles.push({
        name: file.originalFileName,
        reason: assessment.reason ?? 'Unverified format',
      });
    }
  }

  const hasCaution = Boolean(backendHasCaution) || cautionFiles.length > 0;
  return {
    hasCaution,
    message: hasCaution ? backendCautionMessage || BUNDLE_CAUTION_MESSAGE : null,
    cautionFiles,
  };
}
