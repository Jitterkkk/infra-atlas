/*
 * Desempenho de um servidor Windows no laboratório: os processos que o
 * Gerenciador de Tarefas mostra, as tarefas do Agendador de Tarefas e um
 * relógio que anda 60 s a cada ação. Quando o relógio passa pela hora de uma
 * tarefa, ela dispara e abre o programa dela, como no Windows de verdade.
 *
 * A CPU que cada processo usa sai do que ele pede: se a soma passa de 100%,
 * todos dividem a CPU (e o servidor fica lento para todo mundo).
 *
 * Este arquivo não importa acoes.ts (o finalizar de lá chama avancarDesempenho).
 */
import { avancarHardware } from './hardware';
import { clonar, disp, recalcular } from './rede';
import type { Desempenho, Dispositivo, EtapaAnimacao, EventoLab, GatilhoTarefa, LinhaSaida, ProcessoWin, Rede, RegraInstancia, Resultado, TarefaAgendada } from './tipos';
import { atualizarZabbix } from './zabbix';

const L = (texto: string, tipo?: LinhaSaida['tipo']): LinhaSaida => ({ texto, tipo });
const col = (s: string | number, n: number) => String(s).padEnd(n);
const dir = (s: string | number, n: number) => String(s).padStart(n);

/** Segundos que o relógio anda a cada ação. */
export const PASSO = 60;

/* ============ Relógio e datas ============ */

export const hhmmss = (seg: number) => {
  const s = ((Math.floor(seg) % 86400) + 86400) % 86400;
  return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map((x) => String(x).padStart(2, '0')).join(':');
};
export const hhmm = (seg: number) => hhmmss(seg).slice(0, 5);
const segDe = (hora: string) => {
  const [h, m] = hora.split(':').map(Number);
  return h * 3600 + m * 60;
};

function somarDias(dia: string, n: number): string {
  const [d, m, a] = dia.split('/').map(Number);
  const x = new Date(Date.UTC(a, m - 1, d + n));
  return `${String(x.getUTCDate()).padStart(2, '0')}/${String(x.getUTCMonth() + 1).padStart(2, '0')}/${x.getUTCFullYear()}`;
}

/** "15/12/2026 09:12:04" */
export function carimbo(de: Desempenho, seg = de.relogio): string {
  const dias = Math.floor(seg / 86400);
  return `${dias ? somarDias(de.dia, dias) : de.dia} ${hhmmss(seg - dias * 86400)}`;
}

/** Tempo ligado no formato do Gerenciador de Tarefas (d:hh:mm:ss). */
export function tempoLigado(de: Desempenho): string {
  const s = de.relogio - de.boot;
  return `${Math.floor(s / 86400)}:${hhmmss(s % 86400)}`;
}

/* ============ Leitura ============ */

export const caminhoDe = (t: TarefaAgendada) => `${t.pasta}${t.nome}`;

export function processosVisiveis(d: Dispositivo): ProcessoWin[] {
  const s = d.servidor!;
  return s.desempenho!.processos.filter((p) => !p.servico || s.servicos.find((x) => x.nome === p.servico)?.rodando);
}

export interface Uso {
  cpu: number;
  /** CPU de cada processo (pid → %). */
  porPid: Map<number, number>;
  memMB: number;
  memPct: number;
  discoPct: number;
  discoMBs: number;
  respostaMs: number;
  redeKbps: number;
  processos: number;
  threads: number;
  identificadores: number;
}

export function uso(d: Dispositivo): Uso {
  const de = d.servidor!.desempenho!;
  const lista = processosVisiveis(d);
  const pedida = lista.reduce((s, p) => s + p.cpu, 0);
  const fator = pedida > 100 ? 100 / pedida : 1;
  const porPid = new Map(lista.map((p) => [p.pid, Math.round(p.cpu * fator * 10) / 10]));
  const cpu = Math.min(100, Math.round(pedida));
  const memMB = 1350 + lista.reduce((s, p) => s + p.memMB, 0);
  const discoMBs = lista.reduce((s, p) => s + (p.discoMBs ?? 0), 0);
  const instancias = lista.filter((p) => p.tarefa).length;
  return {
    cpu,
    porPid,
    memMB,
    memPct: Math.round((memMB / (de.memGB * 1024)) * 100),
    discoMBs,
    discoPct: Math.min(100, Math.round(discoMBs * 1.6)),
    respostaMs: Math.round(2 + discoMBs * discoMBs * 0.12),
    redeKbps: cpu > 90 ? 96 : 410,
    processos: lista.length + 71,
    threads: 1320 + lista.length * 9 + instancias * 14,
    identificadores: 39850 + instancias * 310,
  };
}

/** Quanto o ERP demora para responder (s), pela CPU do servidor. */
export function respostaErp(d: Dispositivo): number {
  const c = uso(d).cpu;
  if (c >= 97) return 38.4;
  if (c >= 85) return 11.2;
  if (c >= 70) return 3.1;
  return 0.4;
}

export const instancias = (de: Desempenho, caminho: string) => de.processos.filter((p) => p.tarefa === caminho);

const estadoTarefa = (de: Desempenho, t: TarefaAgendada) => (!t.habilitada ? 'Desabilitado' : instancias(de, caminhoDe(t)).length ? 'Em execução' : 'Pronto');
const estadoPs = (de: Desempenho, t: TarefaAgendada) => (!t.habilitada ? 'Disabled' : instancias(de, caminhoDe(t)).length ? 'Running' : 'Ready');

/** Horas (s) em que a tarefa dispara no dia de hoje. */
function horarios(de: Desempenho, t: TarefaAgendada): number[] {
  const g = t.gatilho;
  if (g.tipo === 'uma-vez' && g.data !== de.dia) return [];
  const base = segDe(g.hora);
  if (!g.repetirMin) return [base];
  const out: number[] = [];
  for (let x = base; x < 86400; x += g.repetirMin * 60) out.push(x);
  return out;
}

export function proximaExecucao(de: Desempenho, t: TarefaAgendada): string {
  if (!t.habilitada) return 'N/D';
  const hoje = horarios(de, t).find((x) => x > de.relogio);
  if (hoje !== undefined) return carimbo(de, hoje);
  if (t.gatilho.tipo === 'diario') return `${somarDias(de.dia, 1)} ${t.gatilho.hora}:00`;
  return 'N/D';
}

export function descreverGatilho(g: GatilhoTarefa): string {
  const quando = g.tipo === 'diario' ? `Às ${g.hora} todos os dias` : `Às ${g.hora} em ${g.data}`;
  return g.repetirMin ? `${quando} - Após disparado, repetir a cada ${rotuloMinutos(g.repetirMin)} indefinidamente.` : quando;
}

export const rotuloMinutos = (m: number) => (m >= 60 ? `${m / 60} hora${m >= 120 ? 's' : ''}` : `${m} minutos`);

export const NOME_REGRA: Record<RegraInstancia, string> = {
  paralelo: 'Executar uma nova instância em paralelo',
  'nao-iniciar': 'Não iniciar uma nova instância',
  enfileirar: 'Enfileirar uma nova instância',
  parar: 'Parar a instância existente',
};
const REGRA_PS: Record<RegraInstancia, string> = { paralelo: 'Parallel', 'nao-iniciar': 'IgnoreNew', enfileirar: 'Queue', parar: 'StopExisting' };

/* ============ O tempo passa ============ */

function historicoTarefa(t: TarefaAgendada, hora: number, id: number, texto: string) {
  t.historico.unshift({ hora, id, texto });
  if (t.historico.length > 40) t.historico.length = 40;
}

function abrirInstancia(de: Desempenho, t: TarefaAgendada, quando: number) {
  const pid = de.proximoPid;
  de.proximoPid += 148;
  de.processos.push({
    pid,
    imagem: t.imagem,
    descricao: t.descricaoImagem,
    usuario: t.usuario,
    grupo: 'segundo-plano',
    cpu: t.cpu,
    memMB: t.memMB,
    discoMBs: 2.5,
    cpuSeg: 0,
    tarefa: caminhoDe(t),
    inicio: quando,
  });
  t.ultima = quando;
  t.resultado = '0x41301';
  historicoTarefa(t, quando, 100, 'Tarefa iniciada');
  historicoTarefa(t, quando, 129, `Processo de tarefa criado (PID ${pid})`);
  historicoTarefa(t, quando, 200, 'Ação iniciada');
}

function encerrarInstancias(de: Desempenho, t: TarefaAgendada, quando: number, motivo: 'fim' | 'parada') {
  const caminho = caminhoDe(t);
  const antes = de.processos.length;
  de.processos = de.processos.filter((p) => p.tarefa !== caminho);
  if (de.processos.length === antes) return;
  if (motivo === 'fim') {
    t.resultado = '0x0';
    historicoTarefa(t, quando, 201, 'Ação concluída');
    historicoTarefa(t, quando, 102, 'Tarefa concluída');
  } else {
    t.resultado = '0x41306';
    historicoTarefa(t, quando, 111, 'Tarefa encerrada');
  }
}

/** A tarefa dispara: abre o programa, a não ser que a regra de instâncias impeça. */
function disparar(de: Desempenho, t: TarefaAgendada, quando: number): boolean {
  const rodando = instancias(de, caminhoDe(t)).length > 0;
  if (rodando && (t.regra === 'nao-iniciar' || t.regra === 'enfileirar')) {
    historicoTarefa(t, quando, 322, 'Solicitação de inicialização ignorada, instância já em execução');
    return false;
  }
  if (rodando && t.regra === 'parar') encerrarInstancias(de, t, quando, 'parada');
  abrirInstancia(de, t, quando);
  return true;
}

/** O tempo passa no servidor: tarefas disparam, programas terminam, a CPU de cada um soma. */
export function avancarDesempenho(r: Rede, segundos = PASSO): EventoLab[] {
  const ev: EventoLab[] = [];
  for (const d of r.dispositivos) {
    const de = d.servidor?.desempenho;
    if (!de) continue;
    const t0 = de.relogio;
    const t1 = t0 + segundos;
    de.relogio = t1;
    if (!d.ligado) continue;
    // CPU somada de cada processo (coluna CPU(s) do Get-Process)
    const u = uso(d);
    for (const p of processosVisiveis(d)) p.cpuSeg += (segundos * de.nucleos * (u.porPid.get(p.pid) ?? 0)) / 100;
    for (const t of de.tarefas) {
      const caminho = caminhoDe(t);
      // programa sozinho termina no tempo dele; com outra cópia rodando, as duas travam no mesmo registro do banco
      const abertas = instancias(de, caminho);
      if (abertas.length === 1 && t1 - (abertas[0].inicio ?? t1) >= t.duracao) {
        encerrarInstancias(de, t, t1, 'fim');
        ev.push({ tipo: 'tarefa-terminou', disp: d.id, alvo: caminho });
      }
      if (!t.habilitada) continue;
      for (const h of horarios(de, t).filter((x) => x > t0 && x <= t1)) {
        const abriu = disparar(de, t, h);
        ev.push({ tipo: 'tarefa-disparou', disp: d.id, alvo: caminho, ok: abriu, n: instancias(de, caminho).length });
      }
    }
    de.historico.push(uso(d).cpu);
    if (de.historico.length > 40) de.historico.splice(0, de.historico.length - 40);
  }
  return ev;
}

function fim(r: Rede, saida: LinhaSaida[] = [], eventos: EventoLab[] = [], animacao: EtapaAnimacao[] = []): Resultado {
  const hw = avancarHardware(r);
  const de = avancarDesempenho(r);
  const rec = recalcular(r);
  const zb = atualizarZabbix(r);
  return { rede: r, saida, eventos: [...eventos, ...hw, ...de, ...rec.eventos, ...zb], animacao: [...animacao, ...rec.animacao] };
}

/* ============ Montar o servidor (para os arquivos de laboratório) ============ */

/** Um processo que já estava rodando quando o laboratório começa. */
export function processo(de: Pick<Desempenho, 'boot' | 'relogio' | 'nucleos'>, p: Omit<ProcessoWin, 'cpuSeg'> & { cpuSeg?: number }): ProcessoWin {
  const ligado = de.relogio - de.boot;
  return { ...p, cpuSeg: p.cpuSeg ?? Math.round(((ligado * de.nucleos * p.cpu) / 100) * 0.35 * 100) / 100 };
}

/** Coloca cópias do programa de uma tarefa como se tivessem começado nas horas dadas (HH:MM). */
export function instanciasAbertas(de: Desempenho, caminho: string, horas: string[]) {
  const t = de.tarefas.find((x) => caminhoDe(x) === caminho)!;
  for (const h of horas) abrirInstancia(de, t, segDe(h));
  // CPU já gasta por cada cópia até agora (todas dividindo a CPU)
  const n = instancias(de, caminho).length;
  for (const p of instancias(de, caminho)) p.cpuSeg = Math.round(((de.relogio - (p.inicio ?? de.relogio)) * de.nucleos * Math.min(t.cpu, 100 / n)) / 100 * 100) / 100;
  de.historico = Array.from({ length: 30 }, (_, i) => (i < 6 ? 58 + i * 7 : 100));
}

/* ============ Ações das telas (Gerenciador e Agendador de Tarefas) ============ */

function servidorDe(r: Rede, id: string) {
  const d = disp(r, id);
  return { d, de: d.servidor!.desempenho! };
}

export function verGerenciador(r0: Rede, id: string, aba: string, ordem?: string): Resultado {
  const r = clonar(r0);
  return fim(r, [], [{ tipo: 'tarefas-ver', disp: id, alvo: aba, texto: ordem }]);
}

/** O que acontece ao finalizar um processo (pelo botão ou pelo comando). */
function matar(d: Dispositivo, pid: number): { ok: boolean; erro?: string; p?: ProcessoWin } {
  const de = d.servidor!.desempenho!;
  const p = processosVisiveis(d).find((x) => x.pid === pid);
  if (!p) return { ok: false, erro: 'nao-existe' };
  if (p.critico) return { ok: false, erro: 'acesso', p };
  if (p.imagem === 'w3wp.exe') {
    // o IIS abre outro processo de trabalho na próxima requisição
    p.pid = de.proximoPid;
    de.proximoPid += 148;
    p.memMB = 190;
    p.cpuSeg = 0;
    return { ok: true, p };
  }
  de.processos = de.processos.filter((x) => x !== p);
  if (p.servico) {
    const s = d.servidor!.servicos.find((x) => x.nome === p.servico);
    if (s) {
      s.rodando = false;
      d.servidor!.eventos.unshift({ hora: hhmmss(de.relogio).slice(0, 8), id: 7034, nivel: 'Erro', fonte: 'Service Control Manager', mensagem: `O serviço ${s.exibicao} foi encerrado inesperadamente.` });
      // o SQL Agent depende do SQL Server
      if (s.nome === 'MSSQLSERVER') d.servidor!.servicos.filter((x) => x.nome === 'SQLSERVERAGENT').forEach((x) => (x.rodando = false));
    }
    // o processo volta quando o serviço subir de novo
    de.processos.push({ ...p, pid: de.proximoPid, cpuSeg: 0 });
    de.proximoPid += 148;
  }
  if (p.tarefa) {
    const t = de.tarefas.find((x) => caminhoDe(x) === p.tarefa);
    if (t && !instancias(de, p.tarefa).length) {
      t.resultado = '0x1';
      historicoTarefa(t, de.relogio, 111, 'Tarefa encerrada');
    }
  }
  return { ok: true, p };
}

export function finalizarProcesso(r0: Rede, id: string, pid: number): Resultado & { erro?: string } {
  const r = clonar(r0);
  const d = disp(r, id);
  const x = matar(d, pid);
  const res = fim(r, [], [{ tipo: 'processo-fim', disp: id, ok: x.ok, alvo: x.p?.imagem, n: pid, texto: x.p?.servico ?? x.erro }]);
  return { ...res, erro: x.erro };
}

export function verAgendador(r0: Rede, id: string, caminho?: string, aba?: string): Resultado {
  const r = clonar(r0);
  return fim(r, [], [{ tipo: 'agendador-ver', disp: id, alvo: caminho, texto: aba }]);
}

/** Finalizar (no Agendador) = parar todas as cópias da tarefa. */
export function pararTarefa(r0: Rede, id: string, caminho: string): Resultado {
  const r = clonar(r0);
  const { de } = servidorDe(r, id);
  const t = de.tarefas.find((x) => caminhoDe(x) === caminho)!;
  const n = instancias(de, caminho).length;
  encerrarInstancias(de, t, de.relogio, 'parada');
  return fim(r, [], [{ tipo: 'tarefa-parar', disp: id, alvo: caminho, n }]);
}

export function executarTarefa(r0: Rede, id: string, caminho: string): Resultado {
  const r = clonar(r0);
  const { de } = servidorDe(r, id);
  const t = de.tarefas.find((x) => caminhoDe(x) === caminho)!;
  const abriu = disparar(de, t, de.relogio);
  return fim(r, [], [{ tipo: 'tarefa-disparou', disp: id, alvo: caminho, ok: abriu, n: instancias(de, caminho).length, texto: 'manual' }]);
}

export function habilitarTarefa(r0: Rede, id: string, caminho: string, sim: boolean): Resultado {
  const r = clonar(r0);
  const { de } = servidorDe(r, id);
  const t = de.tarefas.find((x) => caminhoDe(x) === caminho)!;
  t.habilitada = sim;
  return fim(r, [], [{ tipo: 'tarefa-habilitar', disp: id, alvo: caminho, ok: sim }]);
}

export function mudarGatilho(r0: Rede, id: string, caminho: string, g: GatilhoTarefa): Resultado {
  const r = clonar(r0);
  const { de } = servidorDe(r, id);
  const t = de.tarefas.find((x) => caminhoDe(x) === caminho)!;
  t.gatilho = { ...g, repetirMin: g.repetirMin || undefined };
  return fim(r, [], [{ tipo: 'tarefa-gatilho', disp: id, alvo: caminho, texto: descreverGatilho(t.gatilho), ok: !t.gatilho.repetirMin }]);
}

export function mudarRegra(r0: Rede, id: string, caminho: string, regra: RegraInstancia): Resultado {
  const r = clonar(r0);
  const { de } = servidorDe(r, id);
  const t = de.tarefas.find((x) => caminhoDe(x) === caminho)!;
  t.regra = regra;
  return fim(r, [], [{ tipo: 'tarefa-regra', disp: id, alvo: caminho, texto: regra }]);
}

/* ============ Comandos (PowerShell e prompt) ============ */

const nomeProc = (p: ProcessoWin) => p.imagem.replace(/\.exe$/i, '');
const numero = (n: number, casas = 0) => n.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });

function linhaGetProcess(p: ProcessoWin, mostrarCpu = true): string {
  const handles = 140 + ((p.pid * 7) % 860) + Math.round(p.memMB / 8);
  const npm = 9 + (p.pid % 37);
  const ws = Math.round(p.memMB * 1024);
  const pm = Math.round(ws * 0.92);
  const cpu = mostrarCpu ? numero(p.cpuSeg, 2) : '';
  const si = p.usuario === 'Administrador' ? 2 : 0;
  return `${dir(handles, 7)} ${dir(npm, 7)} ${dir(pm, 8)} ${dir(ws, 10)} ${dir(cpu, 12)} ${dir(p.pid, 6)} ${dir(si, 3)} ${nomeProc(p)}`;
}

const CABECALHO_PROCESSOS = [
  L(''),
  L('Handles  NPM(K)    PM(K)      WS(K)      CPU(s)     Id  SI ProcessName'),
  L('-------  ------    -----      -----      ------     --  -- -----------'),
];

/** Junta os nomes com coringa (relatorio*, *sql*). */
function casa(padrao: string, nome: string): boolean {
  const re = new RegExp(`^${padrao.toLowerCase().replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.')}$`);
  return re.test(nome.toLowerCase());
}

/** Valor de "-Nome valor" com abreviação, como o PowerShell. */
function param(t: string[], ...nomes: string[]): string | undefined {
  for (let i = 1; i < t.length - 1; i++) {
    const x = t[i].toLowerCase();
    if (!x.startsWith('-') || x.length < 2) continue;
    if (nomes.some((n) => n.toLowerCase().startsWith(x.slice(1)))) return t[i + 1];
  }
  return undefined;
}
const tem = (t: string[], ...nomes: string[]) => t.some((x) => x.startsWith('-') && x.length > 1 && nomes.some((n) => n.toLowerCase().startsWith(x.slice(1).toLowerCase())));
function soltos(t: string[], comValor: string[]): string[] {
  const out: string[] = [];
  for (let i = 1; i < t.length; i++) {
    const x = t[i];
    if (x.startsWith('-') && x.length > 1) {
      if (comValor.some((n) => n.toLowerCase().startsWith(x.slice(1).toLowerCase()))) i++;
      continue;
    }
    out.push(x);
  }
  return out;
}

/** Divide a linha nos "|" que estão fora de aspas e parênteses. */
function etapas(linha: string): string[] {
  const out: string[] = [];
  let atual = '';
  let aspas: string | null = null;
  let nivel = 0;
  for (const ch of linha) {
    if (aspas) {
      if (ch === aspas) aspas = null;
      atual += ch;
      continue;
    }
    if (ch === '"' || ch === "'") aspas = ch;
    if (ch === '(') nivel++;
    if (ch === ')') nivel--;
    if (ch === '|' && nivel === 0) {
      out.push(atual.trim());
      atual = '';
      continue;
    }
    atual += ch;
  }
  out.push(atual.trim());
  return out;
}

type Separar = (linha: string) => string[];

function procurarProcessos(d: Dispositivo, t: string[]): { lista: ProcessoWin[]; erro?: LinhaSaida[] } {
  const todos = processosVisiveis(d);
  const ids = param(t, 'Id');
  if (ids) {
    const nums = ids.split(',').map((x) => Number(x.trim()));
    const lista = todos.filter((p) => nums.includes(p.pid));
    const faltam = nums.filter((n) => !lista.some((p) => p.pid === n));
    return { lista, erro: faltam.map((n) => L(`Get-Process : Não é possível localizar um processo com o identificador de processo ${n}.`, 'erro')) };
  }
  const nomes = (param(t, 'Name', 'ProcessName') ?? soltos(t, ['Name', 'Id', 'ComputerName'])[0])?.split(',').map((x) => x.trim()).filter(Boolean);
  if (!nomes?.length) return { lista: todos };
  const lista = todos.filter((p) => nomes.some((n) => casa(n, nomeProc(p))));
  const faltam = nomes.filter((n) => !n.includes('*') && !lista.some((p) => casa(n, nomeProc(p))));
  const erro = faltam.flatMap((n) => [
    L(`Get-Process : Não é possível localizar um processo com o nome "${n}". Verifique o nome do processo e chame o cmdlet novamente.`, 'erro'),
    ...(n.toLowerCase().endsWith('.exe') ? [L('No Get-Process o nome vai sem o .exe (ex.: Get-Process relatorio).', 'dica')] : []),
  ]);
  return { lista, erro };
}

function ordenar(lista: ProcessoWin[], etapa: string[]): ProcessoWin[] {
  const prop = (soltos(etapa, ['Property'])[0] ?? param(etapa, 'Property') ?? 'ProcessName').toLowerCase();
  const desc = tem(etapa, 'Descending');
  const chave = (p: ProcessoWin): number | string => {
    if (prop === 'cpu') return p.cpuSeg;
    if (['ws', 'workingset', 'workingset64', 'pm', 'privatememorysize', 'privatememorysize64'].includes(prop)) return p.memMB;
    if (prop === 'id') return p.pid;
    if (prop === 'handles') return p.pid;
    return nomeProc(p).toLowerCase();
  };
  const out = [...lista].sort((a, b) => {
    const x = chave(a);
    const y = chave(b);
    return (x < y ? -1 : x > y ? 1 : 0) * (desc ? -1 : 1);
  });
  return out;
}

function selecionar<T>(lista: T[], etapa: string[]): T[] {
  const primeiro = Number(param(etapa, 'First'));
  const ultimo = Number(param(etapa, 'Last'));
  if (primeiro) return lista.slice(0, primeiro);
  if (ultimo) return lista.slice(-ultimo);
  return lista;
}

function measure(n: number): LinhaSaida[] {
  return ['', `Count    : ${n}`, 'Average  :', 'Sum      :', 'Maximum  :', 'Minimum  :', 'Property :', ''].map((x) => L(x));
}

/** Get-Process com o que vier depois do "|": Sort-Object, Select-Object, Measure-Object e Stop-Process. */
function getProcess(r0: Rede, d0: Dispositivo, partes: string[][]): Resultado {
  const r = clonar(r0);
  const d = disp(r, d0.id);
  const { lista: achados, erro } = procurarProcessos(d, partes[0]);
  let lista = [...achados].sort((a, b) => nomeProc(a).toLowerCase().localeCompare(nomeProc(b).toLowerCase()));
  const extra: LinhaSaida[] = [];
  for (const etapa of partes.slice(1)) {
    const c = (etapa[0] ?? '').toLowerCase();
    if (c === 'sort-object' || c === 'sort') lista = ordenar(lista, etapa);
    else if (c === 'select-object' || c === 'select') lista = selecionar(lista, etapa);
    else if (c === 'measure-object' || c === 'measure') return fim(r, measure(lista.length), [{ tipo: 'processos', disp: d.id, texto: lista.map(nomeProc).join(','), n: lista.length }]);
    else if (c === 'stop-process' || c === 'kill' || c === 'spps') {
      const mortos = lista.map((p) => ({ p, x: matar(d, p.pid) }));
      const falhas = mortos.filter((m) => !m.x.ok).map((m) => L(`Stop-Process : Não é possível parar o processo "${nomeProc(m.p)} (${m.p.pid})" devido ao seguinte erro: Acesso negado`, 'erro'));
      return fim(r, falhas, mortos.filter((m) => m.x.ok).map((m) => ({ tipo: 'processo-fim', disp: d.id, ok: true, alvo: m.p.imagem, n: m.p.pid, texto: m.p.servico })));
    } else if (c === 'format-table' || c === 'ft' || c === 'out-string') continue;
    else extra.push(L(`(No laboratório, depois do "|" funcionam Sort-Object, Select-Object, Measure-Object e Stop-Process.)`, 'dica'));
  }
  const out = erro?.length && !lista.length ? erro : [...(erro ?? []), ...CABECALHO_PROCESSOS, ...lista.map((p) => L(linhaGetProcess(p, p.pid !== 0))), L(''), ...extra];
  const ordemCpu = partes.slice(1).some((e) => /^sort/i.test(e[0] ?? '') && /cpu/i.test(e.join(' ')));
  if (ordemCpu) out.push(L('Lembrete: CPU(s) é o tempo de CPU somado desde que o processo abriu, não o uso de agora. Para o uso de agora, veja o Gerenciador de Tarefas ou o Get-Counter.', 'dica'));
  return fim(r, out, [{ tipo: 'processos', disp: d.id, texto: lista.map(nomeProc).join(','), n: lista.length }]);
}

function stopProcess(r0: Rede, d0: Dispositivo, t: string[]): Resultado {
  const r = clonar(r0);
  const d = disp(r, d0.id);
  const nome = param(t, 'Name', 'ProcessName');
  const ids = param(t, 'Id') ?? (!nome ? soltos(t, ['Name', 'Id', 'ProcessName'])[0] : undefined);
  let alvos: ProcessoWin[] = [];
  const saida: LinhaSaida[] = [];
  if (nome) {
    const nomes = nome.split(',').map((x) => x.trim());
    alvos = processosVisiveis(d).filter((p) => nomes.some((n) => casa(n, nomeProc(p))));
    if (!alvos.length) {
      saida.push(L(`Stop-Process : Não é possível localizar um processo com o nome "${nome}". Verifique o nome do processo e chame o cmdlet novamente.`, 'erro'));
      if (nome.toLowerCase().endsWith('.exe')) saida.push(L('No Stop-Process o nome vai sem o .exe (ex.: Stop-Process -Name relatorio).', 'dica'));
    }
  } else if (ids) {
    for (const n of ids.split(',').map((x) => Number(x.trim()))) {
      const p = processosVisiveis(d).find((x) => x.pid === n);
      if (p) alvos.push(p);
      else saida.push(L(`Stop-Process : Não é possível localizar um processo com o identificador de processo ${n}.`, 'erro'));
    }
  } else {
    saida.push(L('Stop-Process : Informe o processo: Stop-Process -Name <nome> ou Stop-Process -Id <PID>.', 'erro'));
  }
  const ev: EventoLab[] = [];
  for (const p of alvos) {
    const x = matar(d, p.pid);
    if (x.ok) ev.push({ tipo: 'processo-fim', disp: d.id, ok: true, alvo: p.imagem, n: p.pid, texto: p.servico });
    else saida.push(L(`Stop-Process : Não é possível parar o processo "${nomeProc(p)} (${p.pid})" devido ao seguinte erro: Acesso negado`, 'erro'));
  }
  return fim(r, saida, ev);
}

function tasklist(r: Rede, d: Dispositivo, t: string[]): Resultado {
  const filtro = /imagename\s+eq\s+(\S+)/i.exec(t.join(' '))?.[1];
  const lista = processosVisiveis(d).filter((p) => !filtro || casa(filtro, p.imagem));
  if (!lista.length) return fim(clonar(r), [L('INFORMAÇÕES: Não há tarefas em execução que correspondam aos critérios especificados.')]);
  const out = [
    L(''),
    L('Nome da imagem                 PID Nome da sessão   Sessão#  Uso de memória'),
    L('========================= ======== ================ =========== ============'),
    L('Processo Ocioso do Sistema       0 Services                   0          8 K'),
    ...lista
      .sort((a, b) => a.pid - b.pid)
      .map((p) => {
        const sessao = p.usuario === 'Administrador' ? ['RDP-Tcp#3', 2] : ['Services', 0];
        return L(`${col(p.imagem.slice(0, 25), 25)} ${dir(p.pid, 8)} ${col(sessao[0], 16)} ${dir(sessao[1], 11)} ${dir(`${numero(Math.round(p.memMB * 1024))} K`, 12)}`);
      }),
    L(''),
  ];
  return fim(clonar(r), filtro ? out.filter((x) => !x.texto.startsWith('Processo Ocioso')) : out, [{ tipo: 'processos', disp: d.id, texto: lista.map(nomeProc).join(','), n: lista.length }]);
}

function taskkill(r0: Rede, d0: Dispositivo, t: string[]): Resultado {
  const r = clonar(r0);
  const d = disp(r, d0.id);
  const valor = (op: string) => {
    const i = t.findIndex((x) => x.toLowerCase() === op);
    return i >= 0 ? t[i + 1] : undefined;
  };
  const forca = t.some((x) => x.toLowerCase() === '/f');
  const img = valor('/im');
  const pid = valor('/pid');
  if (!img && !pid) return fim(r, [L('ERRO: sintaxe inválida. Nem /FI nem /PID nem /IM foram especificados.', 'erro'), L('Digite "TASKKILL /?" para obter detalhes sobre o uso.')]);
  const alvos = processosVisiveis(d).filter((p) => (img ? casa(img, p.imagem) : p.pid === Number(pid)));
  if (!alvos.length) return fim(r, [L(`ERRO: o processo "${img ?? pid}" não foi encontrado.`, 'erro')]);
  const out: LinhaSaida[] = [];
  const ev: EventoLab[] = [];
  for (const p of alvos) {
    if (!forca && p.grupo !== 'app') {
      out.push(L(`ERRO: o processo "${p.imagem}" com PID ${p.pid} não pôde ser finalizado.`, 'erro'), L('Motivo: Este processo só pode ser finalizado com força (com a opção /F).', 'erro'));
      continue;
    }
    const x = matar(d, p.pid);
    if (x.ok) {
      out.push(L(`ÊXITO: o processo "${p.imagem}" com PID ${p.pid} foi finalizado.`, 'ok'));
      ev.push({ tipo: 'processo-fim', disp: d.id, ok: true, alvo: p.imagem, n: p.pid, texto: p.servico });
    } else out.push(L(`ERRO: o processo "${p.imagem}" com PID ${p.pid} não pôde ser finalizado.`, 'erro'), L('Motivo: Acesso negado.', 'erro'));
  }
  return fim(r, out, ev);
}

/* ---- Get-Counter ---- */

const CONTADORES: { pt: string; en: string; valor: (d: Dispositivo) => number }[] = [
  { pt: '\\processador(_total)\\% tempo de processador', en: '\\processor(_total)\\% processor time', valor: (d) => Math.min(100, uso(d).cpu - 0.4 + Math.random() * 0.4) },
  { pt: '\\memória\\mbytes disponíveis', en: '\\memory\\available mbytes', valor: (d) => d.servidor!.desempenho!.memGB * 1024 - uso(d).memMB },
  { pt: '\\memória\\% bytes confirmados em uso', en: '\\memory\\% committed bytes in use', valor: (d) => uso(d).memPct + 4.3 },
  { pt: '\\disco físico(_total)\\% tempo de disco', en: '\\physicaldisk(_total)\\% disk time', valor: (d) => uso(d).discoPct },
];

function getCounter(r: Rede, d: Dispositivo, t: string[]): Resultado {
  const de = d.servidor!.desempenho!;
  const host = d.nome.toLowerCase();
  const pedidos = (param(t, 'Counter') ?? soltos(t, ['Counter', 'SampleInterval', 'MaxSamples', 'ComputerName'])[0] ?? '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
  const lista = pedidos.length ? pedidos : [CONTADORES[0].pt, CONTADORES[1].pt, CONTADORES[3].pt];
  const amostras = Math.min(5, Math.max(1, Number(param(t, 'MaxSamples')) || (tem(t, 'Continuous') ? 3 : 1)));
  const intervalo = Math.max(1, Number(param(t, 'SampleInterval')) || 1);
  const achados: { caminho: string; valor: (d: Dispositivo) => number }[] = [];
  for (const p of lista) {
    const c = CONTADORES.find((x) => x.pt === p);
    if (c) {
      achados.push({ caminho: c.pt, valor: c.valor });
      continue;
    }
    if (CONTADORES.some((x) => x.en === p)) {
      return fim(clonar(r), [
        L('Get-Counter : O caminho do contador especificado não pôde ser interpretado.', 'erro'),
        L('No Windows em português os contadores têm nome em português: Get-Counter "\\Processador(_Total)\\% tempo de processador".', 'dica'),
      ]);
    }
    return fim(clonar(r), [L(`Get-Counter : O contador especificado "${p}" não foi encontrado.`, 'erro'), L('Os que funcionam aqui: \\Processador(_Total)\\% tempo de processador, \\Memória\\Mbytes disponíveis, \\Memória\\% bytes confirmados em uso, \\Disco físico(_Total)\\% tempo de disco.', 'dica')]);
  }
  const out: LinhaSaida[] = [L(''), L(`${col('Timestamp', 26)}CounterSamples`), L(`${col('---------', 26)}--------------`)];
  for (let i = 0; i < amostras; i++) {
    achados.forEach((c, j) => {
      const v = c.valor(d);
      out.push(L(`${col(j === 0 ? carimbo(de, de.relogio + i * intervalo) : '', 26)}\\\\${host}${c.caminho} :`));
      out.push(L(`${' '.repeat(26)}${numero(v, 4)}`, c.caminho.includes('processador') && v > 90 ? 'erro' : undefined));
      out.push(L(''));
    });
  }
  return fim(clonar(r), out, [{ tipo: 'contador', disp: d.id, alvo: achados.map((x) => x.caminho).join(','), n: Math.round(uso(d).cpu) }]);
}

/* ---- Tarefas agendadas ---- */

function acharTarefas(de: Desempenho, t: string[]): TarefaAgendada[] {
  const nome = param(t, 'TaskName') ?? soltos(t, ['TaskName', 'TaskPath', 'Trigger', 'Settings', 'CimSession'])[0];
  let pasta = param(t, 'TaskPath');
  if (pasta) {
    pasta = pasta.replace(/\//g, '\\');
    if (!pasta.startsWith('\\')) pasta = `\\${pasta}`;
    if (!pasta.endsWith('\\') && !pasta.endsWith('*')) pasta = `${pasta}\\`;
  }
  return de.tarefas.filter((x) => (!nome || casa(nome, x.nome)) && (!pasta || casa(pasta.replace(/\\\*$/, '\\*'), x.pasta) || (pasta.endsWith('*') && casa(pasta, x.pasta))));
}

function tabelaTarefas(de: Desempenho, lista: TarefaAgendada[]): LinhaSaida[] {
  return [
    L(''),
    L(`${col('TaskPath', 47)}${col('TaskName', 34)}State`),
    L(`${col('--------', 47)}${col('--------', 34)}-----`),
    ...lista.map((x) => L(`${col(x.pasta, 47)}${col(x.nome, 34)}${estadoPs(de, x)}`, estadoPs(de, x) === 'Running' && instancias(de, caminhoDe(x)).length > 1 ? 'aviso' : undefined)),
    L(''),
  ];
}

function naoAchou(t: string[]): LinhaSaida[] {
  const nome = param(t, 'TaskName') ?? soltos(t, ['TaskName', 'TaskPath'])[0] ?? '';
  return [
    L(`${t[0]} : Nenhum objeto MSFT_ScheduledTask encontrado com a propriedade 'TaskName' igual a '${nome}'. Verifique o valor da propriedade e tente novamente.`, 'erro'),
    L('Confira o nome e a pasta com Get-ScheduledTask -TaskPath "\\ERP\\".', 'dica'),
  ];
}

const isoDe = (data: string, hora: string) => {
  const [d, m, a] = data.split('/');
  return `${a}-${m}-${d}T${hora}:00`;
};

function infoTarefa(de: Desempenho, x: TarefaAgendada): LinhaSaida[] {
  const proxima = proximaExecucao(de, x);
  return [
    L(`LastRunTime        : ${x.ultima !== undefined ? carimbo(de, x.ultima) : '30/11/1999 00:00:00'}`),
    L(`LastTaskResult     : ${parseInt(x.resultado, 16)}`),
    L(`NextRunTime        : ${proxima === 'N/D' ? '' : proxima}`),
    L('NumberOfMissedRuns : 0'),
    L(`TaskName           : ${x.nome}`),
    L(`TaskPath           : ${x.pasta}`),
    L('PSComputerName     :'),
    L(''),
  ];
}

/** (Get-ScheduledTask ...).Triggers / .Triggers.Repetition / .Settings.MultipleInstances */
function propriedadeTarefa(r: Rede, d: Dispositivo, dentro: string, prop: string, separar: Separar): Resultado {
  const de = d.servidor!.desempenho!;
  const lista = acharTarefas(de, separar(dentro));
  if (!lista.length) return fim(clonar(r), naoAchou(separar(dentro)));
  const out: LinhaSaida[] = [L('')];
  for (const x of lista) {
    const g = x.gatilho;
    if (prop === 'triggers') {
      out.push(
        L('Enabled            : True'),
        L('EndBoundary        :'),
        L('ExecutionTimeLimit :'),
        L('Id                 :'),
        L('Repetition         : MSFT_TaskRepetitionPattern'),
        L('RandomDelay        :'),
        L(`StartBoundary      : ${isoDe(g.data, g.hora)}`),
        ...(g.tipo === 'diario' ? [L('DaysInterval       : 1')] : []),
        L('PSComputerName     :'),
        L(''),
      );
    } else if (prop === 'triggers.repetition') {
      out.push(L('Duration          :'), L(`Interval          : ${g.repetirMin ? `PT${g.repetirMin}M` : ''}`, g.repetirMin ? 'aviso' : undefined), L('StopAtDurationEnd : False'), L('PSComputerName    :'), L(''));
    } else {
      out.pop();
      out.push(L(REGRA_PS[x.regra], x.regra === 'paralelo' ? 'aviso' : undefined));
    }
  }
  return fim(clonar(r), out, [{ tipo: 'agendador-ver', disp: d.id, alvo: lista.map(caminhoDe).join(','), texto: prop }]);
}

function lerHora(v: string): string | null {
  const s = v.trim().toLowerCase();
  let m = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(s);
  if (m && Number(m[1]) < 24 && Number(m[2]) < 60) return `${m[1].padStart(2, '0')}:${m[2]}`;
  m = /^(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/.exec(s);
  if (m && Number(m[1]) >= 1 && Number(m[1]) <= 12) {
    const h = (Number(m[1]) % 12) + (m[3] === 'pm' ? 12 : 0);
    return `${String(h).padStart(2, '0')}:${m[2] ?? '00'}`;
  }
  m = /^\d{1,2}\/\d{1,2}\/\d{4}\s+(\d{1,2}):(\d{2})/.exec(s);
  if (m) return `${m[1].padStart(2, '0')}:${m[2]}`;
  return null;
}

function setScheduledTask(r0: Rede, d0: Dispositivo, linha: string, separar: Separar): Resultado {
  const r = clonar(r0);
  const d = disp(r, d0.id);
  const de = d.servidor!.desempenho!;
  // tira os parênteses de -Trigger (...) e -Settings (...) antes de separar o resto
  const semParenteses = linha.replace(/\((?:[^()]|\([^()]*\))*\)/g, '_');
  const t = separar(semParenteses);
  const lista = acharTarefas(de, t);
  if (!lista.length) return fim(r, naoAchou(t));
  const ev: EventoLab[] = [];
  const gat = /-trigger\s*\(\s*new-scheduledtasktrigger\s+((?:[^()]|\([^()]*\))*)\)/i.exec(linha)?.[1];
  const conf = /-settings\s*\(\s*new-scheduledtasksettingsset\s+([^)]*)\)/i.exec(linha)?.[1];
  if (!gat && !conf) {
    return fim(r, [
      L('Set-ScheduledTask : Informe o que mudar: -Trigger (New-ScheduledTaskTrigger ...) ou -Settings (New-ScheduledTaskSettingsSet ...).', 'erro'),
      L('Ex.: Set-ScheduledTask -TaskPath "\\ERP\\" -TaskName "Relatorio fiscal" -Trigger (New-ScheduledTaskTrigger -Daily -At 23:00)', 'dica'),
    ]);
  }
  for (const x of lista) {
    if (gat) {
      const g = separar(`x ${gat.replace(/\(\s*new-timespan\s+-minutes\s+(\d+)\s*\)/i, '$1')}`);
      const at = param(g, 'At');
      const hora = at ? lerHora(at) : null;
      if (!hora) return fim(r, [L('New-ScheduledTaskTrigger : Não é possível validar o argumento no parâmetro \'At\'. Use uma hora como 23:00.', 'erro')]);
      const diario = tem(g, 'Daily');
      const umaVez = tem(g, 'Once');
      if (!diario && !umaVez) return fim(r, [L('New-ScheduledTaskTrigger : Não é possível resolver o conjunto de parâmetros. Use -Daily ou -Once (com -At).', 'erro')]);
      const rep = Number(param(g, 'RepetitionInterval')) || undefined;
      x.gatilho = { tipo: diario ? 'diario' : 'uma-vez', data: de.dia, hora, repetirMin: rep };
      ev.push({ tipo: 'tarefa-gatilho', disp: d.id, alvo: caminhoDe(x), texto: descreverGatilho(x.gatilho), ok: !rep });
    }
    if (conf) {
      const v = (param(separar(`x ${conf}`), 'MultipleInstances') ?? '').toLowerCase();
      const regra = (Object.entries(REGRA_PS).find(([, ps]) => ps.toLowerCase() === v)?.[0] ?? null) as RegraInstancia | null;
      if (!regra) return fim(r, [L('New-ScheduledTaskSettingsSet : Valor inválido para -MultipleInstances. Use Parallel, IgnoreNew, Queue ou StopExisting.', 'erro')]);
      x.regra = regra;
      ev.push({ tipo: 'tarefa-regra', disp: d.id, alvo: caminhoDe(x), texto: regra });
    }
  }
  return fim(r, tabelaTarefas(de, lista), ev);
}

function schtasks(r0: Rede, d0: Dispositivo, t: string[]): Resultado {
  const r = clonar(r0);
  const d = disp(r, d0.id);
  const de = d.servidor!.desempenho!;
  const op = (t[1] ?? '').toLowerCase();
  const valor = (o: string) => {
    const i = t.findIndex((x) => x.toLowerCase() === o);
    return i >= 0 ? t[i + 1] : undefined;
  };
  const tn = valor('/tn');
  const alvo = tn ? de.tarefas.find((x) => caminhoDe(x).toLowerCase() === (tn.startsWith('\\') ? tn : `\\${tn}`).toLowerCase()) : undefined;
  if (tn && !alvo) return fim(r, [L('ERRO: o sistema não pode encontrar o arquivo especificado.', 'erro'), L('Use o caminho completo da tarefa entre aspas: /TN "\\ERP\\Relatorio fiscal".', 'dica')]);
  if (op === '/query' || op === '') {
    const lista = alvo ? [alvo] : de.tarefas;
    const out: LinhaSaida[] = [];
    for (const pasta of [...new Set(lista.map((x) => x.pasta))]) {
      out.push(L(''), L(`Pasta: ${pasta.length > 1 ? pasta.slice(0, -1) : pasta}`), L(`${col('Nome da tarefa', 41)}${col('Próxima execução', 23)}Status`), L(`${'='.repeat(40)} ${'='.repeat(22)} ${'='.repeat(15)}`));
      for (const x of lista.filter((y) => y.pasta === pasta)) out.push(L(`${col(x.nome, 41)}${col(proximaExecucao(de, x), 23)}${estadoTarefa(de, x)}`));
    }
    out.push(L(''));
    return fim(r, out, [{ tipo: 'agendador-ver', disp: d.id, alvo: alvo ? caminhoDe(alvo) : undefined, texto: 'schtasks' }]);
  }
  if (!alvo) return fim(r, [L('ERRO: sintaxe inválida. A opção obrigatória /TN não foi especificada.', 'erro')]);
  const c = caminhoDe(alvo);
  if (op === '/end') {
    const n = instancias(de, c).length;
    encerrarInstancias(de, alvo, de.relogio, 'parada');
    return fim(r, [L(`ÊXITO: a tarefa agendada "${c}" foi finalizada com êxito.`, 'ok')], [{ tipo: 'tarefa-parar', disp: d.id, alvo: c, n }]);
  }
  if (op === '/run') {
    const abriu = disparar(de, alvo, de.relogio);
    return fim(r, [L(`ÊXITO: tentativa de executar a tarefa agendada "${c}".`, 'ok')], [{ tipo: 'tarefa-disparou', disp: d.id, alvo: c, ok: abriu, n: instancias(de, c).length, texto: 'manual' }]);
  }
  if (op === '/change') {
    const ev: EventoLab[] = [];
    if (t.some((x) => x.toLowerCase() === '/disable')) {
      alvo.habilitada = false;
      ev.push({ tipo: 'tarefa-habilitar', disp: d.id, alvo: c, ok: false });
    }
    if (t.some((x) => x.toLowerCase() === '/enable')) {
      alvo.habilitada = true;
      ev.push({ tipo: 'tarefa-habilitar', disp: d.id, alvo: c, ok: true });
    }
    const st = valor('/st');
    if (st) {
      const h = lerHora(st);
      if (!h) return fim(r, [L('ERRO: valor inválido para a opção /ST. Use HH:mm (ex.: 23:00).', 'erro')]);
      alvo.gatilho = { ...alvo.gatilho, hora: h };
      ev.push({ tipo: 'tarefa-gatilho', disp: d.id, alvo: c, texto: descreverGatilho(alvo.gatilho), ok: !alvo.gatilho.repetirMin });
    }
    const ri = valor('/ri');
    if (ri) {
      const n = Number(ri);
      if (!n || n < 1) return fim(r, [L('ERRO: valor inválido para a opção /RI. O intervalo de repetição vai de 1 a 599940 minutos.', 'erro')]);
      alvo.gatilho = { ...alvo.gatilho, repetirMin: n };
      ev.push({ tipo: 'tarefa-gatilho', disp: d.id, alvo: c, texto: descreverGatilho(alvo.gatilho), ok: false });
    }
    if (!ev.length) return fim(r, [L('ERRO: sintaxe inválida. Especifique pelo menos uma opção para /CHANGE (/ST, /RI, /ENABLE, /DISABLE).', 'erro')]);
    const avisos = alvo.gatilho.repetirMin ? [L(`(A tarefa continua repetindo a cada ${rotuloMinutos(alvo.gatilho.repetirMin)}: o schtasks /change não tira a repetição. Use o Agendador de Tarefas ou o Set-ScheduledTask.)`, 'dica')] : [];
    return fim(r, [L(`ÊXITO: os parâmetros da tarefa agendada "${c}" foram alterados.`, 'ok'), ...avisos], ev);
  }
  return fim(r, [L(`ERRO: argumento/opção inválido - '${t[1]}'.`, 'erro'), L('Digite "SCHTASKS /?" para obter detalhes sobre o uso.')]);
}

export const AJUDA_DESEMPENHO = [
  'Get-Process [nome] | Sort-Object CPU -Descending | Select-Object -First 5',
  'Stop-Process -Name <nome>   /   Stop-Process -Id <PID>',
  'tasklist /FI "IMAGENAME eq <nome>.exe"   /   taskkill /IM <nome>.exe /F',
  'Get-Counter "\\Processador(_Total)\\% tempo de processador"',
  'Get-ScheduledTask -TaskPath "\\ERP\\"   /   Get-ScheduledTaskInfo ...   /   schtasks /query',
  '(Get-ScheduledTask -TaskName <nome>).Triggers.Repetition   /   .Settings.MultipleInstances',
  'Set-ScheduledTask -TaskPath <pasta> -TaskName <nome> -Trigger (New-ScheduledTaskTrigger -Daily -At 23:00)',
  'Stop-ScheduledTask / Start-ScheduledTask / Disable-ScheduledTask / Enable-ScheduledTask',
];

/**
 * Comandos de processos e tarefas agendadas. Devolve null quando a linha não é
 * nenhum deles (o terminal do Windows segue com os outros comandos).
 */
export function comandoDesempenho(r: Rede, d: Dispositivo, linha: string, separar: Separar): Resultado | null {
  const de = d.servidor?.desempenho;
  if (!de) return null;
  const limpa = linha.trim();
  const prop = /^\(\s*(get-scheduledtask\s+.*)\)\.(triggers\.repetition|triggers|settings\.multipleinstances|settings)\s*$/i.exec(limpa);
  if (prop) return propriedadeTarefa(r, d, prop[1], prop[2].toLowerCase() === 'settings' ? 'settings.multipleinstances' : prop[2].toLowerCase(), separar);
  const partes = etapas(limpa).map((x) => separar(x));
  const t = partes[0];
  const cmd = (t[0] ?? '').toLowerCase();
  switch (cmd) {
    case 'get-process':
    case 'gps':
    case 'ps':
      return getProcess(r, d, partes);
    case 'stop-process':
    case 'spps':
    case 'kill':
      return stopProcess(r, d, t);
    case 'tasklist':
    case 'tasklist.exe':
      return tasklist(r, d, t);
    case 'taskkill':
    case 'taskkill.exe':
      return taskkill(r, d, t);
    case 'get-counter':
      return getCounter(r, d, t);
    case 'taskmgr':
    case 'taskmgr.exe':
      return fim(clonar(r), [L('(No laboratório o Gerenciador de Tarefas abre na aba "Gerenciador de Tarefas" deste servidor.)', 'dica')]);
    case 'taskschd.msc':
      return fim(clonar(r), [L('(No laboratório o Agendador de Tarefas abre na aba "Agendador de Tarefas" deste servidor.)', 'dica')]);
    case 'get-scheduledtask': {
      const lista = acharTarefas(de, t);
      if (!lista.length) return fim(clonar(r), naoAchou(t));
      const seguinte = (partes[1]?.[0] ?? '').toLowerCase();
      if (seguinte === 'get-scheduledtaskinfo') return fim(clonar(r), [L(''), ...lista.flatMap((x) => infoTarefa(de, x))], [{ tipo: 'agendador-ver', disp: d.id, alvo: lista.map(caminhoDe).join(','), texto: 'info' }]);
      if (seguinte === 'stop-scheduledtask' || seguinte === 'disable-scheduledtask' || seguinte === 'enable-scheduledtask' || seguinte === 'start-scheduledtask') {
        return comandoDesempenho(r, d, `${seguinte} -TaskPath "${lista[0].pasta}" -TaskName "${lista[0].nome}"`, separar);
      }
      return fim(clonar(r), tabelaTarefas(de, lista), [{ tipo: 'agendador-ver', disp: d.id, alvo: lista.map(caminhoDe).join(','), texto: 'lista' }]);
    }
    case 'get-scheduledtaskinfo': {
      const lista = acharTarefas(de, t);
      if (!lista.length) return fim(clonar(r), naoAchou(t));
      return fim(clonar(r), [L(''), ...lista.flatMap((x) => infoTarefa(de, x))], [{ tipo: 'agendador-ver', disp: d.id, alvo: lista.map(caminhoDe).join(','), texto: 'info' }]);
    }
    case 'set-scheduledtask':
      return setScheduledTask(r, d, limpa, separar);
    case 'stop-scheduledtask':
    case 'start-scheduledtask':
    case 'disable-scheduledtask':
    case 'enable-scheduledtask': {
      const lista = acharTarefas(de, t);
      if (!lista.length) return fim(clonar(r), naoAchou(t));
      let res: Resultado = { rede: r, saida: [], eventos: [], animacao: [] };
      for (const x of lista) {
        const c = caminhoDe(x);
        const prox =
          cmd === 'stop-scheduledtask' ? pararTarefa(res.rede, d.id, c) : cmd === 'start-scheduledtask' ? executarTarefa(res.rede, d.id, c) : habilitarTarefa(res.rede, d.id, c, cmd === 'enable-scheduledtask');
        res = { ...prox, eventos: [...res.eventos, ...prox.eventos], animacao: [...res.animacao, ...prox.animacao] };
      }
      const novo = disp(res.rede, d.id).servidor!.desempenho!;
      const saida = cmd.startsWith('disable') || cmd.startsWith('enable') ? tabelaTarefas(novo, novo.tarefas.filter((x) => lista.some((y) => caminhoDe(y) === caminhoDe(x)))) : [];
      return { ...res, saida };
    }
    case 'schtasks':
    case 'schtasks.exe':
      return schtasks(r, d, t);
    case 'new-scheduledtasktrigger':
    case 'new-scheduledtasksettingsset':
      return fim(clonar(r), [L(`(Use o ${t[0]} dentro do Set-ScheduledTask, entre parênteses: -Trigger (New-ScheduledTaskTrigger -Daily -At 23:00).)`, 'dica')]);
  }
  return null;
}

/** Para as telas: as linhas da aba Detalhes, com o Processo Ocioso do Sistema. */
export function linhasDetalhes(d: Dispositivo): { p: ProcessoWin; cpu: number }[] {
  const u = uso(d);
  const ocioso: ProcessoWin = { pid: 0, imagem: 'Processo Ocioso do Sistema', descricao: 'Porcentagem de tempo em que o processador está ocioso', usuario: 'SISTEMA', grupo: 'windows', cpu: 0, memMB: 0.008, cpuSeg: 0, critico: true };
  return [{ p: ocioso, cpu: Math.max(0, 100 - u.cpu) }, ...processosVisiveis(d).map((p) => ({ p, cpu: u.porPid.get(p.pid) ?? 0 }))];
}
