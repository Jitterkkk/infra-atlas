/*
 * Visita técnica: a energia do rack (o que está no nobreak e o que está na régua
 * da parede, e o teste de queda de luz) e o scanner de rede do notebook do técnico.
 */
import { finalizar } from './acoes';
import { mesmaRede } from './ip';
import { clonar, disp, naTempestade, portaAberta, rastrear } from './rede';
import type { Dispositivo, Rede, Resultado } from './tipos';

/* ============ Energia ============ */

/** O que precisa continuar ligado numa queda de luz para a empresa não parar. */
export const essencial = (d: Dispositivo) => ['switch', 'roteador', 'modem', 'servidor'].includes(d.tipo);

/** Quem consome energia no rack (tem tomada definida). */
export const naEnergia = (r: Rede) => r.dispositivos.filter((d) => d.tomada);

export function cargaNobreak(r: Rede) {
  const nb = r.nobreak!;
  const ligados = naEnergia(r).filter((d) => d.tomada === 'nobreak');
  const w = ligados.reduce((s, d) => s + (d.watts ?? 0), 0);
  // a impressora laser puxa muito mais quando esquenta o fusor para imprimir
  const pico = ligados.reduce((s, d) => s + (d.pico ?? d.watts ?? 0), 0);
  return {
    ligados,
    w,
    pct: Math.round((w / nb.watts) * 100),
    pico,
    picoPct: Math.round((pico / nb.watts) * 100),
    autonomiaMin: w ? Math.round((nb.bateriaWh / w) * 60) : 0,
  };
}

export function mudarTomada(r0: Rede, id: string, tomada: 'nobreak' | 'parede'): Resultado {
  const r = clonar(r0);
  const d = disp(r, id);
  d.tomada = tomada;
  return finalizar(r, [], [{ tipo: 'tomada', disp: id, texto: tomada, ok: !(tomada === 'nobreak' && d.pico) }]);
}

/** Desligar o disjuntor por um minuto: quem fica de pé? */
export function testarQueda(r0: Rede): Resultado {
  const r = clonar(r0);
  const c = cargaNobreak(r);
  const sobrecarga = c.picoPct > 100;
  const caiu = naEnergia(r)
    .filter((d) => d.tomada === 'parede' || sobrecarga)
    .filter((d) => d.tipo !== 'notebook')
    .map((d) => d.nome);
  r.nobreak!.teste = { caiu, sobrecarga, autonomiaMin: c.autonomiaMin };
  const essenciaisDePe = naEnergia(r).filter(essencial).every((d) => !caiu.includes(d.nome));
  return finalizar(r, [], [{ tipo: 'queda-teste', ok: essenciaisDePe && !sobrecarga, alvo: sobrecarga ? 'sobrecarga' : '', texto: caiu.join(', '), n: c.autonomiaMin }]);
}

/* ============ Scanner de rede ============ */

export interface Achado {
  ip: string;
  nome: string;
  mac: string;
  portas: number[];
  tipo: string;
  eu: boolean;
}

const PORTAS = [22, 80, 443, 445, 3389, 9100];

function tipoProvavel(d: Dispositivo, portas: number[]): string {
  if (portas.includes(9100)) return 'Impressora';
  if (d.roteador) return 'Roteador (painel web)';
  if (portas.includes(3389)) return d.servidor ? 'Servidor Windows' : 'Computador Windows';
  if (portas.includes(80) || portas.includes(443)) return 'Equipamento com painel web';
  if (d.sistema === 'windows') return 'Computador Windows';
  return 'Desconhecido';
}

/** Varre a rede do computador: quem responde, com nome, MAC e portas abertas. */
export function varrer(r: Rede, deId: string): { faixa: string; achados: Achado[] } {
  const o = disp(r, deId);
  const meu = o.ip?.ip;
  if (!meu || o.ip?.apipa || o.ip?.prefixo === undefined) return { faixa: '', achados: [] };
  const base = meu.split('.').slice(0, 3).join('.');
  const faixa = `${base}.1 - ${base}.254`;
  const achados: Achado[] = [];
  for (const d of r.dispositivos) {
    const ip = d.roteador ? d.roteador.enderecos.find((e) => mesmaRede(e.ip, meu, o.ip!.prefixo!))?.ip : d.ip?.ip;
    if (!ip || !mesmaRede(ip, meu, o.ip.prefixo) || !d.ligado) continue;
    const eu = d.id === deId;
    if (!eu && !rastrear(r, deId, ip).ok) continue;
    const portas = eu ? [] : PORTAS.filter((p) => portaAberta(r, d.id, p));
    achados.push({ ip, nome: d.roteador?.identidade ?? d.nome, mac: d.mac.toUpperCase().replace(/:/g, '-'), portas, tipo: eu ? 'Este computador' : tipoProvavel(d, portas), eu });
  }
  achados.sort((a, b) => Number(a.ip.split('.')[3]) - Number(b.ip.split('.')[3]));
  return { faixa, achados };
}

export function escanear(r0: Rede, deId: string): Resultado {
  const r = clonar(r0);
  const { achados } = varrer(r, deId);
  const outros = achados.filter((a) => !a.eu).length;
  return finalizar(r, [], [{ tipo: 'scanner', disp: deId, ok: outros > 0, n: outros, texto: naTempestade(r, deId) ? 'tempestade' : undefined }]);
}

/* ============ Rack ============ */

/** Olhar uma peça do rack de perto (o switch, o nobreak, a bandeja...). */
export function verRack(r0: Rede, id: string, peca: string): Resultado {
  const r = clonar(r0);
  return finalizar(r, [], [{ tipo: 'rack-ver', disp: id, texto: peca, ok: !naTempestade(r, id) }]);
}
