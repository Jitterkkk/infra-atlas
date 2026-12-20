/*
 * O motor das missões: guarda a rede e os eventos, e a cada ação confere se a
 * missão atual foi cumprida (e as seguintes também, se o estado já as cumpre).
 */
import { executarSsh, iniciarSsh, promptSsh } from './nuvem';
import { recalcular } from './rede';
import { executarRouterOS, promptRouterOS } from './routeros';
import { executarWindows, promptWindows } from './windows';
import { atualizarZabbix, executarProxy, promptProxy } from './zabbix';
import { executarSwitch, promptSwitch } from './switch';
import type { Dispositivo, EventoLab, Laboratorio, Rede, Resultado, Tela } from './tipos';

export interface EstadoLab {
  rede: Rede;
  eventos: EventoLab[];
  /** Posição em `eventos` onde a missão atual começou. */
  inicio: number;
  /** Índice da missão atual (= missoes.length quando terminou). */
  atual: number;
}

export function iniciarLab(lab: Laboratorio): EstadoLab {
  const rede = lab.rede();
  recalcular(rede);
  atualizarZabbix(rede, false);
  return { rede, eventos: [], inicio: 0, atual: 0 };
}

/** Junta o resultado de uma ação ao estado e avança as missões cumpridas. Devolve também quais missões acabaram agora. */
export function aplicar(lab: Laboratorio, estado: EstadoLab, res: Resultado): { estado: EstadoLab; concluidas: string[] } {
  const eventos = [...estado.eventos, ...res.eventos];
  let { atual, inicio } = estado;
  const concluidas: string[] = [];
  while (atual < lab.missoes.length) {
    const m = lab.missoes[atual];
    let ok = false;
    try {
      ok = m.feito({ rede: res.rede, eventos, recentes: eventos.slice(inicio) });
    } catch {
      ok = false;
    }
    if (!ok) break;
    concluidas.push(m.id);
    atual++;
    inicio = eventos.length;
  }
  return { estado: { rede: res.rede, eventos, inicio, atual }, concluidas };
}

export const temTerminal = (d: Dispositivo) =>
  d.sistema === 'windows' || d.sistema === 'windows-server' || d.sistema === 'routeros' || d.sistema === 'switch-gerenciavel' || (d.sistema === 'linux' && !d.vm);

/** Roda uma linha no terminal do equipamento (Windows ou RouterOS). No Windows, o `ssh` entra na VM Linux da nuvem. */
export function rodarComando(rede: Rede, d: Dispositivo, linha: string, contexto: string[] = []): Resultado & { contexto: string[] } {
  if (d.sistema === 'routeros') return executarRouterOS(rede, d.id, linha, contexto);
  if (d.sistema === 'switch-gerenciavel') return executarSwitch(rede, d.id, linha, contexto);
  if (d.sistema === 'linux' && !d.vm) return executarProxy(rede, d.id, linha);
  if (contexto[0]?.startsWith('ssh')) return executarSsh(rede, d.id, linha, contexto);
  if (/^ssh(\s|$)/i.test(linha.trim())) return iniciarSsh(rede, d.id, linha);
  return { ...executarWindows(rede, d.id, linha), contexto };
}

/** O que aparece antes do cursor: PowerShell, RouterOS ou o shell da VM (no SSH). */
export function promptDe(rede: Rede, d: Dispositivo, contexto: string[]): string {
  if (d.sistema === 'routeros') return promptRouterOS(d, contexto);
  if (d.sistema === 'switch-gerenciavel') return promptSwitch(d, contexto);
  if (d.sistema === 'linux' && !d.vm) return promptProxy(d);
  if (contexto[0]?.startsWith('ssh')) return promptSsh(rede, contexto);
  return promptWindows(d);
}

export function estiloTerminal(d: Dispositivo, contexto: string[]): 'windows' | 'routeros' | 'linux' | 'console' {
  if (d.sistema === 'routeros') return 'routeros';
  if (d.sistema === 'switch-gerenciavel') return 'console';
  if (d.sistema === 'linux') return 'linux';
  return contexto[0]?.startsWith('ssh') ? 'linux' : 'windows';
}

/** Telas de um equipamento: as do laboratório ou um padrão pelo tipo. */
export function telasDe(lab: Laboratorio, d: Dispositivo): Tela[] {
  const definidas = lab.telas[d.id];
  if (definidas?.length) return definidas;
  if (d.gerenciavel) return ['portas', 'terminal'];
  if (d.tipo === 'switch') return ['portas'];
  if (d.tipo === 'internet') return ['provedor'];
  if (d.sistema === 'roteador-web') return ['traseira'];
  if (d.sistema === 'celular') return ['celular'];
  if (d.roteador) return ['winbox'];
  if (d.nuvem) return ['vpc'];
  if (d.vm) return ['vm'];
  if (d.tipo === 'impressora') return ['painel'];
  return temTerminal(d) ? ['terminal'] : ['painel'];
}
