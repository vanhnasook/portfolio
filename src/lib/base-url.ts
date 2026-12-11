/**
 * Resolves root-relative paths against Astro's configured `BASE_URL` so the app
 * works both at `/` (Node SSR) and under `/portfolio/` (GitHub Pages subpath).
 */
export function withBase(
  targetPath: string,
  baseUrl: string = typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL
    ? import.meta.env.BASE_URL
    : '/'
): string {
  if (!targetPath || !targetPath.startsWith('/') || targetPath.startsWith('//')) {
    return targetPath;
  }
  const normalizedBase = baseUrl === '/' ? '' : baseUrl.replace(/\/+$/, '');
  if (!normalizedBase) {
    return targetPath;
  }
  if (
    targetPath === normalizedBase ||
    targetPath.startsWith(`${normalizedBase}/`) ||
    targetPath.startsWith(`${normalizedBase}#`) ||
    targetPath.startsWith(`${normalizedBase}?`)
  ) {
    return targetPath;
  }
  return `${normalizedBase}${targetPath}`;
}
