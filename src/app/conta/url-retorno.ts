export function validarUrlDeRetorno(url: string | null): string | null {
  if (!url?.startsWith('/') || url.startsWith('//')) return null;
  if (url.startsWith('/entrar') || url.startsWith('/criar-conta')) return null;
  return url;
}
