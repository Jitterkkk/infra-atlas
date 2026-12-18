/* Contas de IPv4 usadas pelo simulador. */

export function ehIP(s: string): boolean {
  const p = s.split('.');
  return p.length === 4 && p.every((x) => /^\d{1,3}$/.test(x) && Number(x) <= 255);
}

export function paraNumero(ip: string): number {
  return ip.split('.').reduce((n, x) => n * 256 + Number(x), 0);
}

export function paraIP(n: number): string {
  return [24, 16, 8, 0].map((d) => Math.floor(n / 2 ** d) % 256).join('.');
}

export function mascaraDe(prefixo: number): string {
  return paraIP(prefixo === 0 ? 0 : (2 ** 32 - 2 ** (32 - prefixo)));
}

/** "255.255.255.0" → 24. Devolve null se não for uma máscara válida. */
export function prefixoDe(mascara: string): number | null {
  if (!ehIP(mascara)) return null;
  const bits = paraNumero(mascara).toString(2).padStart(32, '0');
  if (!/^1*0*$/.test(bits)) return null;
  return bits.indexOf('0') === -1 ? 32 : bits.indexOf('0');
}

export function redeDe(ip: string, prefixo: number): string {
  const n = paraNumero(ip);
  const bloco = 2 ** (32 - prefixo);
  return paraIP(n - (n % bloco));
}

export function mesmaRede(a: string, b: string, prefixo: number): boolean {
  return redeDe(a, prefixo) === redeDe(b, prefixo);
}

/** "192.168.1.1/24" → { ip, prefixo } */
export function lerCidr(s: string): { ip: string; prefixo: number } | null {
  const m = /^(\d+\.\d+\.\d+\.\d+)\/(\d{1,2})$/.exec(s.trim());
  if (!m || !ehIP(m[1]) || Number(m[2]) > 32) return null;
  return { ip: m[1], prefixo: Number(m[2]) };
}

export function ehPrivado(ip: string): boolean {
  const [a, b] = ip.split('.').map(Number);
  return a === 10 || a === 127 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 169 && b === 254) || (a === 100 && b >= 64 && b <= 127);
}

export function noIntervalo(ip: string, inicio: string, fim: string): boolean {
  const n = paraNumero(ip);
  return n >= paraNumero(inicio) && n <= paraNumero(fim);
}

/** IP "público" de exemplo para um nome da internet (faixa de documentação 198.51.100.0/24). */
export function ipPublicoDoNome(nome: string): string {
  let h = 0;
  for (const c of nome.toLowerCase()) h = (h * 31 + c.charCodeAt(0)) % 200;
  return `198.51.100.${h + 20}`;
}
