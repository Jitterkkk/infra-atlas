/*
 * Servidor físico do laboratório: as 8 gavetas de disco, os volumes RAID da
 * controladora, as duas fontes e a controladora de gerência (BMC) da marca
 * fictícia Atlas ("Atlas RMC"), que tem rede e página web próprias.
 *
 * O estado de cada volume sai dos discos que estão nas gavetas: tirar um disco
 * bom de um RAID 5 já degradado derruba o volume (e a unidade some do Windows),
 * colocar um disco novo na gaveta certa começa o rebuild, e o rebuild anda com
 * o relógio da controladora.
 *
 * Este arquivo não importa acoes.ts (o finalizar de lá chama avancarHardware).
 */
import { clonar, disp, recalcular } from './rede';
import type { Chassi, DiscoFisico, Dispositivo, EtapaAnimacao, EventoHardware, EventoLab, LinhaSaida, Rede, Resultado, VolumeRaid } from './tipos';
import { atualizarZabbix } from './zabbix';

const L = (texto: string, tipo?: LinhaSaida['tipo']): LinhaSaida => ({ texto, tipo });

export type EstadoVolume = 'online' | 'degradado' | 'offline';
export type Saude = 'ok' | 'aviso' | 'critico';

const TOLERANCIA: Record<VolumeRaid['nivel'], number> = { 'RAID 1': 1, 'RAID 5': 1, 'RAID 6': 2, 'RAID 10': 1 };

/** Quanto o rebuild anda: 3% a cada ação (30 s no relógio) e 24% por hora de espera. */
const REBUILD_POR_ACAO = 3;
const REBUILD_POR_HORA = 24;

/* ============ Leitura do estado ============ */

export function servidorDoBmc(r: Rede, bmcId: string): Dispositivo | undefined {
  const b = r.dispositivos.find((d) => d.id === bmcId)?.bmc;
  return b ? r.dispositivos.find((d) => d.id === b.de) : undefined;
}

export function bmcDoServidor(r: Rede, srvId: string): Dispositivo | undefined {
  return r.dispositivos.find((d) => d.bmc?.de === srvId);
}

export function estadoVolume(c: Chassi, v: VolumeRaid): EstadoVolume {
  const bons = v.baias.filter((b) => {
    const d = c.baias[b];
    return d && d.volume === v.id && d.estado === 'online';
  }).length;
  const faltam = v.baias.length - bons;
  if (faltam === 0) return 'online';
  return faltam <= TOLERANCIA[v.nivel] ? 'degradado' : 'offline';
}

export function volumeDaBaia(c: Chassi, baia: number): VolumeRaid | undefined {
  return c.volumes.find((v) => v.baias.includes(baia));
}

export function emRebuild(c: Chassi, v: VolumeRaid): { baia: number; disco: DiscoFisico } | undefined {
  for (const b of v.baias) {
    const d = c.baias[b];
    if (d && d.estado === 'rebuild' && d.volume === v.id) return { baia: b, disco: d };
  }
  return undefined;
}

export function saudeArmazenamento(c: Chassi): Saude {
  const estados = c.volumes.map((v) => estadoVolume(c, v));
  if (estados.includes('offline') || c.baias.some((d) => d?.estado === 'falha')) return 'critico';
  if (estados.includes('degradado') || c.baias.some((d) => d?.estado === 'estrangeiro')) return 'aviso';
  return 'ok';
}

export function saudeEnergia(c: Chassi): Saude {
  return c.fontes.every((f) => f.cabo) ? 'ok' : 'aviso';
}

export function saudeGeral(c: Chassi): Saude {
  const s = [saudeArmazenamento(c), saudeEnergia(c)];
  return s.includes('critico') ? 'critico' : s.includes('aviso') ? 'aviso' : 'ok';
}

export const NOME_ESTADO_DISCO: Record<DiscoFisico['estado'], string> = {
  online: 'Online',
  falha: 'Failed',
  rebuild: 'Rebuilding',
  estrangeiro: 'Foreign',
  pronto: 'Ready',
};

export const NOME_ESTADO_VOLUME: Record<EstadoVolume, string> = { online: 'Online', degradado: 'Degraded', offline: 'Offline' };

/** "2.4 TB", "558 GB" (como as controladoras mostram). */
export function tamanho(gb: number): string {
  return gb >= 1000 ? `${(gb / 1000).toFixed(gb % 1000 ? 1 : 0)} TB` : `${gb} GB`;
}

/* ============ Relógio, log e sincronia com o Windows ============ */

function registrar(c: Chassi, sev: EventoHardware['sev'], msg: string) {
  c.log.unshift({ hora: c.relogio, dia: c.dia, sev, msg });
}

function fotoVolumes(c: Chassi): Record<string, EstadoVolume> {
  return Object.fromEntries(c.volumes.map((v) => [v.id, estadoVolume(c, v)]));
}

/** Escreve no log as mudanças de estado dos volumes desde a foto. */
function registrarVolumes(c: Chassi, antes: Record<string, EstadoVolume>) {
  for (const v of c.volumes) {
    const agora = estadoVolume(c, v);
    if (agora === antes[v.id]) continue;
    registrar(c, agora === 'online' ? 'info' : 'critico', `Virtual disk ${v.id} (${v.nome}) state changed to ${NOME_ESTADO_VOLUME[agora]}.`);
  }
}

/** Liga ou desliga o servidor conforme as fontes, e tira/devolve no Windows a unidade de um volume parado. */
function sincronizar(r: Rede) {
  for (const d of r.dispositivos) {
    const c = d.chassi;
    if (!c) continue;
    const energia = c.fontes.some((f) => f.cabo);
    d.ligado = energia;
    const b = bmcDoServidor(r, d.id);
    if (b) b.ligado = energia;
    if (!d.servidor) continue;
    for (const v of c.volumes) {
      const parado = estadoVolume(c, v) === 'offline';
      const i = d.servidor.discos.findIndex((x) => x.letra === v.letra);
      if (parado && i >= 0) v.guardado = d.servidor.discos.splice(i, 1)[0];
      if (!parado && v.guardado) {
        d.servidor.discos.push(v.guardado);
        d.servidor.discos.sort((a, b2) => a.letra.localeCompare(b2.letra));
        v.guardado = undefined;
      }
    }
  }
}

/** O tempo passa na controladora: o rebuild anda. Chamado a cada ação do laboratório. */
export function avancarHardware(r: Rede, segundos = 30): EventoLab[] {
  const ev: EventoLab[] = [];
  for (const d of r.dispositivos) {
    const c = d.chassi;
    if (!c) continue;
    c.relogio += segundos;
    if (!d.ligado) continue;
    const antes = fotoVolumes(c);
    c.baias.forEach((disco, baia) => {
      if (!disco || disco.estado !== 'rebuild') return;
      const passo = segundos <= 60 ? REBUILD_POR_ACAO : Math.round((segundos / 3600) * REBUILD_POR_HORA);
      disco.progresso = Math.min(100, (disco.progresso ?? 0) + passo);
      if (disco.progresso >= 100) {
        disco.estado = 'online';
        disco.progresso = undefined;
        registrar(c, 'info', `Rebuild completed on Disk ${baia} in Bay ${baia}.`);
        ev.push({ tipo: 'rebuild-fim', disp: d.id, alvo: String(baia), ok: true });
      }
    });
    registrarVolumes(c, antes);
  }
  sincronizar(r);
  return ev;
}

function fim(r: Rede, saida: LinhaSaida[] = [], eventos: EventoLab[] = [], animacao: EtapaAnimacao[] = []): Resultado {
  const hw = avancarHardware(r);
  const rec = recalcular(r);
  const zb = atualizarZabbix(r);
  return { rede: r, saida, eventos: [...eventos, ...hw, ...rec.eventos, ...zb], animacao: [...animacao, ...rec.animacao] };
}

/* ============ Ações na página da controladora ============ */

export const USUARIO_BMC = 'admin';

export function entrarNoBmc(r0: Rede, bmcId: string, usuario: string, temSenha: boolean): Resultado & { ok: boolean } {
  const r = clonar(r0);
  const b = disp(r, bmcId);
  const ok = usuario.trim().toLowerCase() === b.bmc!.usuario && temSenha;
  return { ...fim(r, [], [{ tipo: 'bmc-login', disp: bmcId, ok }]), ok };
}

export function verBmc(r0: Rede, bmcId: string, secao: string): Resultado {
  const r = clonar(r0);
  return fim(r, [], [{ tipo: 'bmc-tela', disp: bmcId, alvo: secao }]);
}

/** Liga (ou apaga, com null) o LED azul de identificação de uma gaveta. */
export function piscarDisco(r0: Rede, srvId: string, baia: number | null): Resultado {
  const r = clonar(r0);
  const c = disp(r, srvId).chassi!;
  if (c.piscando !== undefined) registrar(c, 'info', `Identify LED on Disk ${c.piscando} in Bay ${c.piscando} turned off.`);
  c.piscando = baia ?? undefined;
  if (baia !== null) registrar(c, 'info', `Identify LED on Disk ${baia} in Bay ${baia} turned on.`);
  const d = baia === null ? null : c.baias[baia];
  return fim(r, [], [{ tipo: 'bmc-piscar', disp: srvId, alvo: baia === null ? '' : String(baia), texto: d?.estado ?? 'vazia', ok: baia !== null }]);
}

/** Espera o tempo passar (o rebuild de disco grande leva horas). */
export function esperarHoras(r0: Rede, srvId: string, horas: number): Resultado {
  const r = clonar(r0);
  const ev = avancarHardware(r, horas * 3600 - 30);
  return fim(r, [], [{ tipo: 'esperar', disp: srvId, alvo: String(horas) }, ...ev]);
}

/** Importa (ou limpa) a configuração estrangeira: disco que voltou para a gaveta com dados de um volume. */
export function configEstrangeira(r0: Rede, srvId: string, acao: 'importar' | 'limpar'): Resultado {
  const r = clonar(r0);
  const c = disp(r, srvId).chassi!;
  const antes = fotoVolumes(c);
  let n = 0;
  c.baias.forEach((d, baia) => {
    if (!d || d.estado !== 'estrangeiro') return;
    n++;
    const v = c.volumes.find((x) => x.id === d.volume);
    if (acao === 'importar' && v && v.baias.includes(baia)) d.estado = 'online';
    else {
      d.estado = 'pronto';
      d.volume = undefined;
    }
  });
  if (n) registrar(c, 'info', acao === 'importar' ? 'Foreign configuration imported.' : 'Foreign configuration cleared.');
  registrarVolumes(c, antes);
  return fim(r, [], [{ tipo: 'bmc-estrangeiro', disp: srvId, alvo: acao, ok: n > 0 }]);
}

/* ============ Ações na frente e na traseira do servidor ============ */

/** Puxa o disco da gaveta. Num volume já degradado, tirar um disco bom derruba o volume. */
export function tirarDisco(r0: Rede, srvId: string, baia: number): Resultado {
  const r = clonar(r0);
  const c = disp(r, srvId).chassi!;
  const d = c.baias[baia];
  if (!d) return fim(r);
  if (c.naMao) return fim(r, [], [{ tipo: 'disco-mao-cheia', disp: srvId }]);
  const antes = fotoVolumes(c);
  const v = volumeDaBaia(c, baia);
  const eraBom = d.estado === 'online' || d.estado === 'rebuild';
  c.baias[baia] = null;
  c.naMao = d;
  if (c.piscando === baia) c.piscando = undefined;
  registrar(c, eraBom ? 'critico' : 'aviso', `Disk ${baia} in Bay ${baia} was removed.`);
  if (d.estado === 'rebuild') registrar(c, 'critico', `Rebuild failed on Disk ${baia} in Bay ${baia}.`);
  registrarVolumes(c, antes);
  const depois = v ? estadoVolume(c, v) : 'online';
  return fim(r, [], [{ tipo: 'disco-tirar', disp: srvId, alvo: String(baia), texto: `${d.estado}|${depois}`, ok: !(eraBom && depois === 'offline') }]);
}

/** Põe na gaveta vazia o disco que está na mão ou um novo da caixa. */
export function colocarDisco(r0: Rede, srvId: string, baia: number, origem: 'mao' | 'caixa'): Resultado {
  const r = clonar(r0);
  const c = disp(r, srvId).chassi!;
  if (c.baias[baia]) return fim(r);
  const d = origem === 'mao' ? c.naMao : c.caixa.shift();
  if (!d) return fim(r);
  if (origem === 'mao') c.naMao = null;
  const antes = fotoVolumes(c);
  const v = volumeDaBaia(c, baia);
  c.baias[baia] = d;
  registrar(c, 'info', `Disk ${baia} in Bay ${baia} was inserted.`);
  const estadoVol = v ? antes[v.id] : 'online';
  if (d.estado === 'falha') {
    registrar(c, 'critico', `Disk ${baia} in Bay ${baia} failed.`);
  } else if (d.volume && v && d.volume === v.id && estadoVol === 'offline') {
    // o volume parou com a saída deste disco: ele volta como configuração estrangeira
    d.estado = 'estrangeiro';
    registrar(c, 'aviso', `Foreign configuration detected on Disk ${baia} in Bay ${baia}.`);
  } else if (v && estadoVol === 'degradado') {
    // gaveta de um volume degradado: a controladora reconstrói neste disco (novo ou o que saiu)
    d.estado = 'rebuild';
    d.volume = v.id;
    d.progresso = 0;
    registrar(c, 'info', `Rebuild started on Disk ${baia} in Bay ${baia}.`);
  } else if (d.volume) {
    d.estado = 'estrangeiro';
    registrar(c, 'aviso', `Foreign configuration detected on Disk ${baia} in Bay ${baia}.`);
  } else {
    d.estado = 'pronto';
  }
  registrarVolumes(c, antes);
  return fim(r, [], [{ tipo: 'disco-colocar', disp: srvId, alvo: String(baia), texto: d.estado, ok: d.estado !== 'falha' }]);
}

/** Guarda o disco que está na mão (o com defeito vai para a devolução da garantia). */
export function guardarDisco(r0: Rede, srvId: string): Resultado {
  const r = clonar(r0);
  const c = disp(r, srvId).chassi!;
  const d = c.naMao;
  if (!d) return fim(r);
  c.naMao = null;
  c.devolucao = [...(c.devolucao ?? []), d];
  return fim(r, [], [{ tipo: 'disco-guardar', disp: srvId, alvo: d.serie, ok: d.estado === 'falha' }]);
}

/** Liga ou desliga o cabo de energia de uma fonte (0 = fonte 1). */
export function caboFonte(r0: Rede, srvId: string, fonte: number): Resultado {
  const r = clonar(r0);
  const c = disp(r, srvId).chassi!;
  const f = c.fontes[fonte];
  const tinha = c.fontes.some((x) => x.cabo);
  f.cabo = !f.cabo;
  const n = fonte + 1;
  registrar(c, f.cabo ? 'info' : 'aviso', f.cabo ? `Power supply ${n} AC input restored.` : `Power supply ${n} lost AC input.`);
  const todas = c.fontes.every((x) => x.cabo);
  const nenhuma = !c.fontes.some((x) => x.cabo);
  if (nenhuma) registrar(c, 'critico', 'The system lost power: no power supply has AC input.');
  else if (todas) registrar(c, 'info', 'Power supply redundancy restored.');
  else if (f.cabo === false) registrar(c, 'aviso', 'Power supply redundancy is lost.');
  if (!tinha && f.cabo) registrar(c, 'info', 'The system was powered on.');
  return fim(r, [], [{ tipo: 'fonte-cabo', disp: srvId, alvo: String(n), ok: f.cabo, texto: nenhuma ? 'desligou' : todas ? 'redundante' : 'sem-redundancia' }]);
}

/* ============ Windows: o que ele vê da controladora ============ */

/** Get-PhysicalDisk num servidor com controladora: o Windows vê um disco por volume, não os discos de verdade. */
export function discosNoWindows(d: Dispositivo): LinhaSaida[] {
  const c = d.chassi!;
  const col = (t: string | number, n: number) => String(t).padEnd(n);
  const out = [
    L(''),
    L(`${col('Number', 7)}${col('FriendlyName', 22)}${col('SerialNumber', 34)}${col('MediaType', 12)}${col('CanPool', 8)}${col('OperationalStatus', 18)}${col('HealthStatus', 13)}${col('Usage', 13)}Size`),
    L(`${col('------', 7)}${col('------------', 22)}${col('------------', 34)}${col('---------', 12)}${col('-------', 8)}${col('-----------------', 18)}${col('------------', 13)}${col('-----', 13)}----`),
  ];
  c.volumes.forEach((v, i) => {
    const parado = estadoVolume(c, v) === 'offline';
    const gib = v.tamanhoGB * 0.9313;
    const tam = gib >= 1024 ? `${(gib / 1024).toFixed(2)} TB` : `${gib.toFixed(2)} GB`;
    out.push(
      L(
        `${col(i, 7)}${col(`${c.marca.toUpperCase()} RC340 Mini`, 22)}${col(`00${(0x5a3c + i * 0x1f).toString(16)}d4e19b7c2f00${i}2a6e8c41f0b7d3a9`.slice(0, 32), 34)}${col('Unspecified', 12)}${col('False', 8)}${col(parado ? 'Lost Communication' : 'OK', 18)}${col(parado ? 'Warning' : 'Healthy', 13)}${col('Auto-Select', 13)}${tam}`,
        parado ? 'erro' : undefined,
      ),
    );
  });
  out.push(L(''));
  return out;
}
