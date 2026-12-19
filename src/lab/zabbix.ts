/*
 * O Zabbix do laboratório: o server (com o frontend web), o proxy que fica na
 * rede do cliente e o Zabbix Agent 2 nos servidores. Nada aqui é sorteado: a
 * disponibilidade de cada host sai da rede simulada (o proxy pinga e abre a
 * porta 10050 de verdade, pelo mesmo caminho dos outros pacotes), e os
 * problemas abrem e fecham sozinhos quando a causa aparece ou some.
 *
 * Este arquivo não importa acoes.ts (o finalizar de lá chama atualizarZabbix).
 */
import { ehIP } from './ip';
import { animacaoDe, cidrContem, clonar, disp, rastrear, recalcular, resolver, testarPorta, type Rastreio } from './rede';
import type { AgenteZabbix, ConfAgente, Dispositivo, EtapaAnimacao, EventoLab, HostZabbix, LinhaSaida, ProblemaZabbix, Rede, Resultado, Severidade, Zabbix } from './tipos';

const L = (texto: string, tipo?: LinhaSaida['tipo'], pausa?: boolean): LinhaSaida => ({ texto, tipo, ...(pausa ? { pausa } : {}) });

/* ============ Catálogo ============ */

export const SEVERIDADES: { id: Severidade; nome: string }[] = [
  { id: 'nao-classificada', nome: 'Not classified' },
  { id: 'informacao', nome: 'Information' },
  { id: 'atencao', nome: 'Warning' },
  { id: 'media', nome: 'Average' },
  { id: 'alta', nome: 'High' },
  { id: 'desastre', nome: 'Disaster' },
];
export const NOME_SEVERIDADE = Object.fromEntries(SEVERIDADES.map((s) => [s.id, s.nome])) as Record<Severidade, string>;

export const TEMPLATES = ['Windows by Zabbix agent', 'Linux by Zabbix agent', 'ICMP Ping', 'Generic by SNMP', 'Mikrotik by SNMP'];

export const GATILHO_AGENTE = 'Zabbix agent is not available (for 3m)';
export const GATILHO_PING = 'Unavailable by ICMP ping';

/** O ICMP não deixa fechar à mão; o de agente deixa (e é aí que mora o perigo). */
export const podeFecharAMao = (trigger: string) => trigger === GATILHO_AGENTE;

export const CAMINHO_CONF = 'C:\\Program Files\\Zabbix Agent 2\\zabbix_agent2.conf';
export const CAMINHO_LOG = 'C:\\Program Files\\Zabbix Agent 2\\zabbix_agent2.log';
export const SERVICO_AGENTE = 'Zabbix Agent 2';

export const usaAgente = (h: HostZabbix) => h.templates.some((t) => / by Zabbix agent$/.test(t));
export const usaPing = (h: HostZabbix) => h.templates.includes('ICMP Ping');

/* ============ Relógio ============ */

/** 29550 → "08:12:30". */
export function hora(s: number): string {
  const d = ((s % 86400) + 86400) % 86400;
  return [Math.floor(d / 3600), Math.floor((d % 3600) / 60), d % 60].map((x) => String(x).padStart(2, '0')).join(':');
}

/** Como o Zabbix mostra durações: "2h 8m 6s", "26m 12s", "45s". */
export function duracao(s: number): string {
  s = Math.max(0, Math.round(s));
  const dias = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const seg = s % 60;
  const partes = [dias && `${dias}d`, h && `${h}h`, m && `${m}m`, seg && `${seg}s`].filter(Boolean) as string[];
  return partes.slice(0, 3).join(' ') || '0s';
}

/* ============ Quem coleta e o que ele enxerga ============ */

export const servidorZabbix = (r: Rede) => r.dispositivos.find((d) => d.zabbix);

/** Quem pergunta ao host: o proxy escolhido (se estiver no desenho) ou o próprio server, lá na internet. */
export function coletorDe(r: Rede, z: Zabbix, h: HostZabbix): Dispositivo | null {
  if (!h.proxy) return null;
  const p = z.proxies.find((x) => x.nome === h.proxy);
  return p?.disp ? (r.dispositivos.find((d) => d.id === p.disp) ?? null) : null;
}

/** O Server= do agente aceita este IP? (lista separada por vírgula, com IP, CIDR ou nome) */
export function agenteAceita(server: string, ip: string): boolean {
  return server
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean)
    .some((x) => x === ip || (x.includes('/') && cidrContem(x, ip)) || x === '0.0.0.0/0');
}

export interface Disponibilidade {
  estado: 'ok' | 'erro' | 'desconhecido';
  erro?: string;
  /** Para animar a pergunta do proxy. */
  rastreio?: Rastreio;
}

const naoConecta = (ip: string, porta: number, t: Rastreio) =>
  `Get value from agent failed: cannot connect to [[${ip}]:${porta}]: ${t.erro === 'host-inacessivel' ? '[113] No route to host' : '[4] Interrupted system call'}`;

/** O ícone ZBX do host: verde, vermelho ou cinza. */
export function disponibilidade(r: Rede, z: Zabbix, h: HostZabbix): Disponibilidade {
  if (!h.ativo || !usaAgente(h) || h.interface.tipo !== 'agent') return { estado: 'desconhecido' };
  if (!h.disp) return { estado: 'ok' };
  const { ip, porta } = h.interface;
  const col = coletorDe(r, z, h);
  // o server está na internet: o IP privado do cliente não chega até ele
  if (!col)
    return {
      estado: 'erro',
      erro: `Get value from agent failed: cannot connect to [[${ip}]:${porta}]: [4] Interrupted system call`,
    };
  const { rastreio, aberta } = testarPorta(r, col.id, ip, porta);
  if (!rastreio.ok || !rastreio.alvo) return { estado: 'erro', erro: naoConecta(ip, porta, rastreio), rastreio };
  if (!aberta)
    return {
      estado: 'erro',
      erro: `Get value from agent failed: cannot connect to [[${ip}]:${porta}]: [111] Connection refused`,
      rastreio,
    };
  const alvo = disp(r, rastreio.alvo);
  if (!alvo.agente || !agenteAceita(alvo.agente.emUso.server, col.ip?.ip ?? '')) {
    return {
      estado: 'erro',
      erro: `Received empty response from Zabbix Agent at [${ip}]. Assuming that agent dropped connection because of access permissions.`,
      rastreio,
    };
  }
  return { estado: 'ok', rastreio };
}

/** O proxy (ou o server) recebe resposta do ping? */
export function pingDoHost(r: Rede, z: Zabbix, h: HostZabbix): { ok: boolean; rastreio?: Rastreio } {
  if (!h.disp) return { ok: true };
  const col = coletorDe(r, z, h);
  if (!col) return { ok: false };
  const t = rastrear(r, col.id, h.interface.ip, { protocolo: 'icmp' });
  return { ok: t.ok && !!t.alvo && t.alvo !== col.id, rastreio: t };
}

/** Os triggers em PROBLEM agora (só hosts do desenho; os de outros clientes ficam como estão). */
export function gatilhosAtivos(r: Rede, z: Zabbix, h: HostZabbix): { trigger: string; severidade: Severidade }[] {
  if (!h.ativo || !h.disp) return [];
  const out: { trigger: string; severidade: Severidade }[] = [];
  if (usaAgente(h) && disponibilidade(r, z, h).estado === 'erro') out.push({ trigger: GATILHO_AGENTE, severidade: 'media' });
  if (usaPing(h) && !pingDoHost(r, z, h).ok) out.push({ trigger: GATILHO_PING, severidade: 'alta' });
  return out;
}

export const problemaAberto = (z: Zabbix, host: string, trigger?: string) => z.problemas.find((p) => p.host === host && p.fim === undefined && (!trigger || p.trigger === trigger));

/**
 * Confere todos os hosts e abre/fecha problemas. Roda depois de cada ação
 * (o finalizar chama). `avancar` faz o relógio andar um pouco.
 */
export function atualizarZabbix(r: Rede, avancar = true): EventoLab[] {
  const eventos: EventoLab[] = [];
  for (const srv of r.dispositivos) {
    const z = srv.zabbix;
    if (!z) continue;
    if (avancar) z.agora += 19;
    const estado = z.gatilhos ?? {};
    for (const h of z.hosts) {
      if (!h.disp) continue;
      const ativos = gatilhosAtivos(r, z, h);
      for (const trigger of [GATILHO_AGENTE, GATILHO_PING]) {
        const chave = `${h.id}|${trigger}`;
        const antes = estado[chave] ?? !!problemaAberto(z, h.id, trigger);
        const agora = ativos.find((a) => a.trigger === trigger);
        if (!antes && agora) {
          z.problemas.push({
            id: z.proximoId++,
            host: h.id,
            trigger,
            severidade: agora.severidade,
            inicio: z.agora,
            ack: false,
            atualizacoes: [],
          });
          eventos.push({
            tipo: 'zabbix-problema',
            disp: srv.id,
            alvo: h.id,
            texto: trigger,
          });
        }
        if (antes && !agora) {
          const p = problemaAberto(z, h.id, trigger);
          if (p) {
            p.fim = z.agora;
            eventos.push({
              tipo: 'zabbix-ok',
              disp: srv.id,
              alvo: h.id,
              texto: trigger,
            });
          }
        }
        estado[chave] = !!agora;
      }
    }
    z.gatilhos = estado;
  }
  return eventos;
}

/** O mesmo que o finalizar de acoes.ts (sem importar de lá). */
function fim(r: Rede, saida: LinhaSaida[] = [], eventos: EventoLab[] = [], animacao: EtapaAnimacao[] = []): Resultado {
  const rec = recalcular(r);
  const zb = atualizarZabbix(r);
  return {
    rede: r,
    saida,
    eventos: [...eventos, ...rec.eventos, ...zb],
    animacao: [...animacao, ...rec.animacao],
  };
}

/* ============ Dados mais recentes (Latest data) ============ */

export interface Item {
  nome: string;
  valor: string;
  /** Há quanto tempo foi a última coleta (segundos). */
  idade: number;
  /** Valor velho: o agente parou de responder. */
  parado?: boolean;
  mudanca?: string;
}

const variacao = (base: number, semente: string, agora: number, amplitude: number) => {
  let h = 0;
  for (const c of semente) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return Math.round((base + (((h + Math.floor(agora / 60)) % 100) / 100) * amplitude) * 100) / 100;
};

export function itensDe(r: Rede, z: Zabbix, h: HostZabbix): Item[] {
  const out: Item[] = [];
  const d = h.disp ? r.dispositivos.find((x) => x.id === h.disp) : undefined;
  const problema = problemaAberto(z, h.id, GATILHO_AGENTE);
  if (usaAgente(h)) {
    const disp_ = disponibilidade(r, z, h);
    const ok = disp_.estado === 'ok';
    const idadeVelha = problema ? z.agora - problema.inicio + 180 : 0;
    const idade = ok ? 14 : idadeVelha;
    const c = d?.servidor?.discos.find((k) => k.letra === 'C');
    const pct = c ? Math.round((c.usadoGB / c.totalGB) * 10000) / 100 : 38.4;
    const windows = h.templates.includes('Windows by Zabbix agent');
    out.push({
      nome: 'Zabbix agent availability',
      valor: ok ? 'available (1)' : 'not available (0)',
      idade: ok ? 14 : 31,
    });
    out.push({
      nome: 'Zabbix agent ping',
      valor: 'Up (1)',
      idade,
      parado: !ok,
    });
    out.push({
      nome: 'CPU utilization',
      valor: `${variacao(4, h.id, z.agora, 9).toFixed(2)} %`,
      idade,
      parado: !ok,
      mudanca: ok ? '+0.41 %' : undefined,
    });
    out.push({
      nome: 'Memory utilization',
      valor: `${variacao(38, h.id + 'm', z.agora, 6).toFixed(2)} %`,
      idade,
      parado: !ok,
    });
    out.push({
      nome: windows ? 'FS [C:]: Space: Used, in %' : 'FS [/]: Space: Used, in %',
      valor: `${pct.toFixed(2)} %`,
      idade,
      parado: !ok,
    });
    out.push({
      nome: 'System uptime',
      valor: ok ? '0 days, 02:14:09' : '0 days, 00:58:41',
      idade,
      parado: !ok,
    });
    out.push({
      nome: 'Version of Zabbix agent running',
      valor: d?.agente?.versao ?? '7.0.6',
      idade: ok ? 3300 : idadeVelha,
      parado: !ok,
    });
  }
  if (usaPing(h)) {
    const ok = pingDoHost(r, z, h).ok;
    out.push({
      nome: 'ICMP ping',
      valor: ok ? 'Up (1)' : 'Down (0)',
      idade: 21,
    });
    out.push({ nome: 'ICMP loss', valor: ok ? '0 %' : '100 %', idade: 21 });
    out.push({
      nome: 'ICMP response time',
      valor: ok ? `${variacao(0.6, h.id, z.agora, 1.2).toFixed(1)}ms` : '0ms',
      idade: 21,
    });
  }
  return out;
}

/* ============ Ações do frontend ============ */

export const USUARIOS_ZABBIX = ['analista'];

export function entrarNoZabbix(r0: Rede, zbxId: string, usuario: string): Resultado & { ok: boolean } {
  const r = clonar(r0);
  const ok = USUARIOS_ZABBIX.includes(usuario.trim());
  return {
    ...fim(r, [], [{ tipo: 'zabbix-login', disp: zbxId, ok, texto: usuario.trim() }]),
    ok,
  };
}

/** Abriu uma tela do frontend (as missões olham para isso). */
export function verZabbix(r0: Rede, zbxId: string, tela: string, filtro = ''): Resultado {
  return fim(clonar(r0), [], [{ tipo: 'zabbix-tela', disp: zbxId, alvo: tela, texto: filtro }]);
}

export interface OperacaoProblema {
  mensagem: string;
  ack: boolean;
  fechar: boolean;
  severidade?: Severidade;
}

export function atualizarProblema(r0: Rede, zbxId: string, id: number, op: OperacaoProblema, usuario: string): Resultado & { erro?: string } {
  const r = clonar(r0);
  const z = disp(r, zbxId).zabbix!;
  const p = z.problemas.find((x) => x.id === id);
  if (!p)
    return {
      ...fim(r),
      erro: 'No permissions to referred object or it does not exist!',
    };
  const texto = op.mensagem.trim();
  if (!texto && !op.ack && !op.fechar && !op.severidade)
    return {
      ...fim(r),
      erro: 'At least one update operation or message must exist.',
    };
  if (op.fechar && !podeFecharAMao(p.trigger))
    return {
      ...fim(r),
      erro: 'Cannot close problem: trigger does not allow manual closing.',
    };
  const eventos: EventoLab[] = [];
  if (op.severidade && op.severidade !== p.severidade) p.severidade = op.severidade;
  if (op.ack) p.ack = true;
  p.atualizacoes.push({
    hora: z.agora,
    usuario,
    texto,
    ack: op.ack || undefined,
    fechou: op.fechar || undefined,
  });
  eventos.push({
    tipo: 'zabbix-ack',
    disp: zbxId,
    alvo: p.host,
    texto: p.trigger,
    ok: p.ack,
    n: texto.length,
  });
  if (op.fechar && p.fim === undefined) {
    const h = z.hosts.find((x) => x.id === p.host);
    const aindaFalha = !!h && gatilhosAtivos(r, z, h).some((g) => g.trigger === p.trigger);
    p.fim = z.agora;
    p.fechadoAMao = aindaFalha;
    eventos.push({
      tipo: 'zabbix-fechar',
      disp: zbxId,
      alvo: p.host,
      ok: !aindaFalha,
      texto: p.trigger,
    });
  }
  return fim(r, [], eventos);
}

/** "SRV-BACKUP" → "srv-backup" (id interno do host). */
export const idDoHost = (nome: string) =>
  nome
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** Cria ou atualiza um host (Data collection → Hosts). Devolve as mensagens de erro do Zabbix, se houver. */
export function salvarHost(r0: Rede, zbxId: string, h: HostZabbix, original?: string): Resultado & { erros?: string[] } {
  const r = clonar(r0);
  const z = disp(r, zbxId).zabbix!;
  const erros: string[] = [];
  const nome = h.nome.trim();
  if (!nome) erros.push('Incorrect value for field "Host name": cannot be empty.');
  else if (!/^[A-Za-z0-9 ._-]+$/.test(nome)) erros.push(`Incorrect characters used for host name "${nome}".`);
  else if (z.hosts.some((x) => x.nome.toLowerCase() === nome.toLowerCase() && x.id !== original)) erros.push(`Host with the same name "${nome}" already exists.`);
  if (!h.grupo) erros.push('Field "Host groups" is mandatory.');
  if (!ehIP(h.interface.ip.trim())) erros.push(`Incorrect interface IP parameter "${h.interface.ip.trim()}" provided.`);
  if (!Number.isInteger(h.interface.porta) || h.interface.porta < 1 || h.interface.porta > 65535) erros.push(`Incorrect interface port "${h.interface.porta}" provided.`);
  if (usaAgente(h) && h.interface.tipo !== 'agent') erros.push(`Cannot find host interface on "${nome}" for item key "agent.ping".`);
  if (h.proxy === '') erros.push('Incorrect value for field "Proxy": cannot be empty.');
  if (erros.length) return { ...fim(r), erros };

  const novo: HostZabbix = {
    ...h,
    nome,
    id: original ?? idDoHost(nome),
    interface: { ...h.interface, ip: h.interface.ip.trim() },
  };
  // liga o host ao equipamento do desenho que tem esse IP (o "agente" está lá)
  const dono = r.dispositivos.find((d) => !d.zabbix && (d.ip?.ip === novo.interface.ip || d.roteador?.enderecos.some((e) => e.ip === novo.interface.ip)));
  novo.disp = dono?.id;
  const i = z.hosts.findIndex((x) => x.id === original);
  if (i >= 0) z.hosts[i] = novo;
  else z.hosts.push(novo);
  return fim(
    r,
    [],
    [
      {
        tipo: 'zabbix-host',
        disp: zbxId,
        alvo: novo.id,
        ok: true,
        texto: original ? 'atualizado' : 'criado',
      },
    ],
  );
}

export function removerHost(r0: Rede, zbxId: string, id: string): Resultado {
  const r = clonar(r0);
  const z = disp(r, zbxId).zabbix!;
  z.hosts = z.hosts.filter((x) => x.id !== id);
  z.problemas = z.problemas.filter((p) => p.host !== id);
  return fim(
    r,
    [],
    [
      {
        tipo: 'zabbix-host',
        disp: zbxId,
        alvo: id,
        ok: false,
        texto: 'removido',
      },
    ],
  );
}

/* ============ Agente (no servidor Windows) ============ */

export function salvarConfAgente(r0: Rede, dispId: string, conf: ConfAgente): Resultado & { erro?: string } {
  const r = clonar(r0);
  const d = disp(r, dispId);
  if (!d.agente) return { ...fim(r), erro: 'Este equipamento não tem o Zabbix Agent 2.' };
  const limpo = {
    server: conf.server.trim(),
    serverActive: conf.serverActive.trim(),
    hostname: conf.hostname.trim(),
  };
  if (!limpo.server)
    return {
      ...fim(r),
      erro: 'Server= não pode ficar vazio: sem ele, ninguém consegue consultar o agente.',
    };
  d.agente.arquivo = limpo;
  return fim(r, [], [{ tipo: 'agente-conf', disp: dispId, texto: limpo.server }]);
}

/** O serviço do agente subiu: agora ele lê o arquivo de configuração. */
export function recarregarAgente(d: Dispositivo, r: Rede, reiniciou = false) {
  if (!d.agente) return;
  const agora = servidorZabbix(r)?.zabbix?.agora;
  d.agente.emUso = { ...d.agente.arquivo };
  if (agora === undefined) return;
  if (reiniciou) d.agente.parada = agora - 1;
  d.agente.inicio = agora;
}

export function pararAgente(d: Dispositivo, r: Rede) {
  const agora = servidorZabbix(r)?.zabbix?.agora;
  if (d.agente && agora !== undefined) d.agente.parada = agora;
}

export function textoConf(a: AgenteZabbix): string[] {
  return [
    '# This is a configuration file for Zabbix agent 2 (Windows)',
    '# To get more information about Zabbix, visit https://www.zabbix.com',
    '',
    '############ GENERAL PARAMETERS #################',
    '',
    '### Option: LogFile',
    `LogFile=${CAMINHO_LOG}`,
    '',
    '### Option: Server',
    '#	List of comma delimited IP addresses, optionally in CIDR notation, or DNS names of Zabbix servers and Zabbix proxies.',
    '#	Incoming connections will be accepted only from the hosts listed here.',
    `Server=${a.arquivo.server}`,
    '',
    '### Option: ServerActive',
    '#	Zabbix server/proxy address or cluster configuration to get active checks from.',
    `ServerActive=${a.arquivo.serverActive}`,
    '',
    '### Option: Hostname',
    '#	List of comma delimited unique, case sensitive hostnames.',
    '#	Required for active checks and must match hostnames as configured on the server.',
    `Hostname=${a.arquivo.hostname}`,
  ];
}

/** O log do agente conta o que aconteceu (inclusive quem ele recusou). */
export function logAgente(r: Rede, d: Dispositivo): string[] {
  const a = d.agente;
  if (!a) return [];
  const srv = d.servidor?.servicos.find((s) => s.nome === SERVICO_AGENTE);
  const rodando = srv?.rodando ?? true;
  const agora = servidorZabbix(r)?.zabbix?.agora ?? 8 * 3600 + 12 * 60 + 30;
  // sem histórico: subiu com o Windows (06:58 o backup; 06:00 o que reiniciou pela atualização)
  const ini = a.inicio ?? (rodando ? 6 * 3600 + 58 * 60 + 12 : 6 * 3600 + 52);
  const linhas: { t: number; texto: string }[] = [];
  const v = a.versao;
  if (a.parada !== undefined && a.parada <= ini) linhas.push({ t: a.parada, texto: `Zabbix Agent 2 stopped. (${v})` });
  linhas.push({ t: ini, texto: `Starting Zabbix Agent 2 (${v})` }, { t: ini, texto: `using configuration file: ${CAMINHO_CONF}` });
  const ativo = a.emUso.serverActive.split(',')[0]?.trim() ?? '';
  if (ativo.startsWith('127.'))
    linhas.push({
      t: ini + 1,
      texto: `[101] active check configuration update from [${ativo}:10051] started to fail (cannot connect to [[${ativo}]:10051]: dial tcp ${ativo}:10051: connectex: No connection could be made because the target machine actively refused it.)`,
    });
  if (rodando) {
    const z = servidorZabbix(r)?.zabbix;
    const host = z?.hosts.find((h) => h.disp === d.id && h.ativo);
    const ipCol = z && host ? coletorDe(r, z, host)?.ip?.ip : undefined;
    if (ipCol && !agenteAceita(a.emUso.server, ipCol))
      for (const k of [2, 1, 0]) {
        const t = agora - k * 60 - 8;
        if (t > ini + 1) linhas.push({ t, texto: `failed to accept an incoming connection: connection from "${ipCol}" rejected, allowed hosts: "${a.emUso.server}"` });
      }
  } else if (a.parada !== undefined && a.parada > ini) linhas.push({ t: a.parada, texto: `Zabbix Agent 2 stopped. (${v})` });
  return linhas.map((l, n) => `2026/12/18 ${hora(l.t)}.${String((l.t * 7919 + n * 104729) % 1_000_000).padStart(6, '0')} ${l.texto}`);
}

/* ============ Terminal do proxy (Linux) ============ */

function partes(linha: string): string[] {
  const out: string[] = [];
  let atual = '';
  let aspas: string | null = null;
  let tem = false;
  for (const ch of linha) {
    if (aspas) {
      if (ch === aspas) aspas = null;
      else atual += ch;
      continue;
    }
    if (ch === '"' || ch === "'") {
      aspas = ch;
      tem = true;
      continue;
    }
    if (/\s/.test(ch)) {
      if (atual || tem) out.push(atual);
      atual = '';
      tem = false;
      continue;
    }
    atual += ch;
  }
  if (atual || tem) out.push(atual);
  return out;
}

const opcao = (t: string[], ...nomes: string[]) => {
  const i = t.findIndex((x) => nomes.includes(x));
  return i >= 0 ? t[i + 1] : undefined;
};

export const promptProxy = (d: Dispositivo) => `suporte@${d.nome.toLowerCase()}:~$`;

const AJUDA_PROXY = [
  'zabbix_get -s <ip> -k agent.ping       pergunta ao agente, como o proxy faz (porta 10050)',
  'zabbix_get -s <ip> -k <chave>          outras chaves: agent.version, system.hostname, system.cpu.util',
  'ping -c 4 <ip>                         o mesmo teste do template ICMP Ping',
  'nc -zv <ip> <porta>                    a porta TCP abre?',
  'snmpget -v2c -c <COMMUNITY> <ip> 1.3.6.1.2.1.1.5.0',
  'systemctl status zabbix-proxy',
  'tail /var/log/zabbix/zabbix_proxy.log',
  'cat /etc/zabbix/zabbix_proxy.conf',
  'ip a, hostname, whoami, clear',
];

/** Alvo: IP ou nome (pelo DNS do proxy). */
function alvoDe(r: Rede, d: Dispositivo, x: string): { ip?: string; erro?: string } {
  if (ehIP(x)) return { ip: x };
  const dns = resolver(r, d.id, x);
  return dns.ok && dns.ip
    ? { ip: dns.ip }
    : {
        erro: dns.erro === 'nao-existe' ? 'Name or service not known' : 'Temporary failure in name resolution',
      };
}

function pingLinux(r: Rede, d: Dispositivo, t: string[]): Resultado {
  const n = Math.min(Math.max(Number(opcao(t, '-c')) || 4, 1), 10);
  const destino = t.filter((x, i) => i > 0 && !x.startsWith('-') && t[i - 1] !== '-c').pop();
  if (!destino) return fim(r, [L('ping: usage error: Destination address required', 'erro')]);
  const a = alvoDe(r, d, destino);
  if (!a.ip) return fim(r, [L(`ping: ${destino}: ${a.erro}`, 'erro')]);
  const ip = a.ip;
  const tr = rastrear(r, d.id, ip, { protocolo: 'icmp' });
  const meu = d.ip?.ip ?? '';
  const out: LinhaSaida[] = [L(`PING ${destino} (${ip}) 56(84) bytes of data.`)];
  const ok = tr.ok && !!tr.alvo && tr.alvo !== d.id;
  if (ok) {
    const alvo = disp(r, tr.alvo!);
    const ttl = tr.internet ? 56 : alvo.sistema === 'windows' || alvo.sistema === 'windows-server' ? 128 : 64;
    const base = tr.internet ? 14 : 0.4;
    const tempos = Array.from({ length: n }, (_, i) => Math.round((base + ((i * 37) % 10) / 40) * 1000) / 1000);
    tempos.forEach((ms, i) => out.push(L(`64 bytes from ${ip}: icmp_seq=${i + 1} ttl=${ttl} time=${ms} ms`, 'ok', true)));
    out.push(L(''), L(`--- ${destino} ping statistics ---`));
    out.push(L(`${n} packets transmitted, ${n} received, 0% packet loss, time ${(n - 1) * 1001 + 3}ms`));
    const min = Math.min(...tempos);
    const max = Math.max(...tempos);
    const media = tempos.reduce((s, x) => s + x, 0) / n;
    out.push(L(`rtt min/avg/max/mdev = ${min.toFixed(3)}/${media.toFixed(3)}/${max.toFixed(3)}/${((max - min) / 2).toFixed(3)} ms`));
  } else if (tr.erro === 'host-inacessivel') {
    for (let i = 1; i <= Math.min(n, 3); i++) out.push(L(`From ${meu} icmp_seq=${i} Destination Host Unreachable`, 'erro', true));
    out.push(L(''), L(`--- ${destino} ping statistics ---`));
    out.push(L(`${n} packets transmitted, 0 received, +${Math.min(n, 3)} errors, 100% packet loss, time ${(n - 1) * 1020}ms`, 'erro'));
  } else {
    out.push(L('', undefined, true), L(`--- ${destino} ping statistics ---`, undefined, true));
    out.push(L(`${n} packets transmitted, 0 received, 100% packet loss, time ${(n - 1) * 1023}ms`, 'erro'));
  }
  return fim(r, out, [{ tipo: 'ping', disp: d.id, ok, alvo: ip, texto: destino }], animacaoDe(tr, 'ping (ICMP)', 'resposta'));
}

function zabbixGet(r: Rede, d: Dispositivo, t: string[]): Resultado {
  const host = opcao(t, '-s', '--host');
  const chave = opcao(t, '-k', '--key');
  const porta = Number(opcao(t, '-p', '--port') ?? 10050);
  if (!host || !chave) {
    return fim(r, [
      L('usage:', 'erro'),
      L('  zabbix_get -s host-name-or-IP [-p port-number] [-I IP-address] [-t timeout] -k item-key'),
      L('Exemplo: zabbix_get -s 192.168.1.10 -k agent.ping', 'dica'),
    ]);
  }
  const pid = 2817 + (r.dispositivos.length % 7);
  const a = alvoDe(r, d, host);
  if (!a.ip) return fim(r, [L(`zabbix_get [${pid}]: Get value error: cannot resolve [${host}]`, 'erro')]);
  const ip = a.ip;
  const { rastreio, aberta } = testarPorta(r, d.id, ip, porta);
  const anim = animacaoDe(rastreio, `${chave} :${porta}`, 'resposta');
  const ev = (ok: boolean, texto: string): EventoLab[] => [{ tipo: 'zabbix_get', disp: d.id, ok, alvo: ip, texto }];
  if (!rastreio.ok || !rastreio.alvo) {
    const erro = rastreio.erro === 'host-inacessivel' ? '[113] No route to host' : '[4] Interrupted system call';
    return fim(r, [L(`zabbix_get [${pid}]: Get value error: cannot connect to [[${ip}]:${porta}]: ${erro}`, 'erro')], ev(false, 'timeout'), anim);
  }
  if (!aberta) return fim(r, [L(`zabbix_get [${pid}]: Get value error: cannot connect to [[${ip}]:${porta}]: [111] Connection refused`, 'erro')], ev(false, 'recusado'), anim);
  const alvo = disp(r, rastreio.alvo);
  if (!alvo.agente || !agenteAceita(alvo.agente.emUso.server, d.ip?.ip ?? '')) {
    return fim(
      r,
      [
        L(`zabbix_get [${pid}]: Check access restrictions in Zabbix agent configuration`, 'erro'),
        L(`(O agente recebeu a pergunta e fechou a conexão: o IP ${d.ip?.ip} não está no Server= do zabbix_agent2.conf dele.)`, 'dica'),
      ],
      ev(false, 'acesso'),
      anim,
    );
  }
  const c = alvo.servidor?.discos.find((k) => k.letra === 'C');
  const valores: Record<string, string> = {
    'agent.ping': '1',
    'agent.version': alvo.agente.versao,
    'agent.hostname': alvo.agente.emUso.hostname,
    'system.hostname': alvo.nome,
    'system.uptime': '7934',
    'system.cpu.util': '6.412873',
    'vm.memory.size[pused]': '41.207931',
    'vfs.fs.size[C:,pused]': c ? ((c.usadoGB / c.totalGB) * 100).toFixed(6) : '38.402114',
  };
  const v = valores[chave];
  if (v === undefined) return fim(r, [L(`ZBX_NOTSUPPORTED: Unknown metric ${chave}`, 'erro')], ev(true, chave), anim);
  return fim(r, [L(v, 'ok')], ev(true, chave), anim);
}

function nc(r: Rede, d: Dispositivo, t: string[]): Resultado {
  const args = t.slice(1).filter((x) => !x.startsWith('-'));
  const [host, p] = args;
  const porta = Number(p);
  if (!host || !porta)
    return fim(r, [L('usage: nc [-46CDdFhklNnrStUuvZz] [-I length] [-i interval] ... [destination] [port]', 'erro'), L('Exemplo: nc -zv 192.168.1.10 10050', 'dica')]);
  const a = alvoDe(r, d, host);
  if (!a.ip) return fim(r, [L(`nc: getaddrinfo for host "${host}" port ${porta}: ${a.erro}`, 'erro')]);
  const { rastreio, aberta } = testarPorta(r, d.id, a.ip, porta);
  const nomes: Record<number, string> = {
    10050: 'zabbix-agent',
    10051: 'zabbix-trapper',
    80: 'http',
    443: 'https',
    22: 'ssh',
    445: 'microsoft-ds',
    3389: 'ms-wbt-server',
  };
  const sv = nomes[porta] ? `tcp/${nomes[porta]}` : 'tcp/*';
  const ok = rastreio.ok && aberta;
  const linha = ok
    ? L(`Connection to ${host} ${porta} port [${sv}] succeeded!`, 'ok')
    : rastreio.ok
      ? L(`nc: connect to ${host} port ${porta} (tcp) failed: Connection refused`, 'erro')
      : L(`nc: connect to ${host} port ${porta} (tcp) failed: ${rastreio.erro === 'host-inacessivel' ? 'No route to host' : 'Connection timed out'}`, 'erro', true);
  return fim(r, [linha], [{ tipo: 'tcp', disp: d.id, ok, alvo: `${a.ip}:${porta}`, texto: host }], animacaoDe(rastreio, `TCP ${porta}`, ok ? 'SYN-ACK' : 'resposta'));
}

function snmpget(r: Rede, d: Dispositivo, t: string[]): Resultado {
  const args = t.slice(1).filter((x, i, arr) => !x.startsWith('-') && !['-c', '-v'].includes(arr[i - 1] ?? ''));
  const [host, oid] = args;
  if (!host || !oid) return fim(r, [L('USAGE: snmpget [OPTIONS] AGENT OID [OID]...', 'erro'), L('Exemplo: snmpget -v2c -c <COMMUNITY> 192.168.1.50 1.3.6.1.2.1.1.5.0', 'dica')]);
  const a = alvoDe(r, d, host);
  if (!a.ip) return fim(r, [L(`snmpget: Unknown host (${host})`, 'erro')]);
  const tr = rastrear(r, d.id, a.ip, { protocolo: 'tcp', porta: 161 });
  const alvo = tr.ok && tr.alvo ? disp(r, tr.alvo) : undefined;
  // impressoras e roteadores respondem SNMP; servidores Windows, não (não instalamos o serviço)
  if (!alvo || !(alvo.tipo === 'impressora' || alvo.roteador))
    return fim(r, [L(`Timeout: No Response from ${host}.`, 'erro', true)], [{ tipo: 'snmp', disp: d.id, ok: false, alvo: a.ip }], animacaoDe(tr, 'SNMP 161'));
  const o = oid.replace(/^\./, '');
  const valores: Record<string, string> = {
    '1.3.6.1.2.1.1.5.0': `SNMPv2-MIB::sysName.0 = STRING: ${alvo.roteador?.identidade ?? alvo.nome}`,
    '1.3.6.1.2.1.1.1.0': `SNMPv2-MIB::sysDescr.0 = STRING: ${alvo.roteador ? 'RouterOS RB750Gr3' : (alvo.impressora?.modelo ?? 'Printer')}`,
    '1.3.6.1.2.1.1.3.0': 'DISMAN-EVENT-MIB::sysUpTimeInstance = Timeticks: (2853100) 7:55:31.00',
  };
  return fim(
    r,
    [L(valores[o] ?? `SNMPv2-SMI::mib-2.${o.replace(/^1\.3\.6\.1\.2\.1\./, '')} = No Such Object available on this agent at this OID`)],
    [{ tipo: 'snmp', disp: d.id, ok: true, alvo: a.ip }],
    animacaoDe(tr, 'SNMP 161', 'resposta'),
  );
}

function logProxy(r: Rede, d: Dispositivo): string[] {
  const z = servidorZabbix(r)?.zabbix;
  const nome = d.proxyZabbix;
  const out = [
    `  1102:20261218:055903.118 Starting Zabbix Proxy (active) [${nome}]. Zabbix 7.0.6 (revision 2a5c4a5fd8a).`,
    '  1102:20261218:055903.120 **** Enabled features ****',
  ];
  if (!z) return out;
  const fmt = (s: number) => hora(s).replace(/:/g, '');
  const linhas: { t: number; texto: string }[] = [];
  for (const h of z.hosts.filter((x) => x.proxy === nome && x.disp && usaAgente(x))) {
    const ps = z.problemas.filter((p) => p.host === h.id && p.trigger === GATILHO_AGENTE);
    for (const p of ps) {
      linhas.push({
        t: p.inicio - 30,
        texto: `Zabbix agent item "agent.ping" on host "${h.nome}" failed: first network error, wait for 15 seconds`,
      });
      linhas.push({
        t: p.inicio - 15,
        texto: `temporarily disabling Zabbix agent checks on host "${h.nome}": interface unavailable`,
      });
      if (p.fim !== undefined && !p.fechadoAMao)
        linhas.push({
          t: p.fim,
          texto: `enabling Zabbix agent checks on host "${h.nome}": interface became available`,
        });
    }
  }
  linhas.sort((a, b) => a.t - b.t);
  return [...out, ...linhas.map((l) => `  1131:20261218:${fmt(l.t)}.${String(100 + (l.t % 800)).padStart(3, '0')} ${l.texto}`)];
}

export function executarProxy(r0: Rede, id: string, linha: string): Resultado & { contexto: string[] } {
  const r = clonar(r0);
  const d = disp(r, id);
  let t = partes(linha.trim());
  if (t[0] === 'sudo') t = t.slice(1);
  const com = (res: Resultado) => ({
    ...res,
    eventos: [{ tipo: 'comando', disp: id, texto: linha.trim().toLowerCase() }, ...res.eventos],
    contexto: [] as string[],
  });
  if (!t.length) return { ...fim(r), contexto: [] };
  const cmd = t[0];
  switch (cmd) {
    case 'ajuda':
    case 'help':
      return com(fim(r, [L('Comandos que funcionam neste proxy:', 'dica'), ...AJUDA_PROXY.map((x) => L(`  ${x}`))]));
    case 'clear':
      return com(fim(r, [L('\f')]));
    case 'hostname':
      return com(fim(r, [L(d.nome.toLowerCase())]));
    case 'whoami':
      return com(fim(r, [L('suporte')]));
    case 'exit':
    case 'logout':
      return com(fim(r, [L('(Este é o console do próprio proxy, não uma sessão SSH: não há para onde sair.)', 'dica')]));
    case 'ip':
    case 'ifconfig': {
      const ip = d.ip?.ip ?? '';
      return com(
        fim(r, [
          L('1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 qdisc noqueue state UNKNOWN group default qlen 1000'),
          L('    inet 127.0.0.1/8 scope host lo'),
          L('2: ens18: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc fq_codel state UP group default qlen 1000'),
          L(`    link/ether ${d.mac} brd ff:ff:ff:ff:ff:ff`),
          L(`    inet ${ip}/${d.ip?.prefixo ?? 24} brd 192.168.1.255 scope global ens18`),
        ]),
      );
    }
    case 'ping':
      return com(pingLinux(r, d, t));
    case 'zabbix_get':
      return com(zabbixGet(r, d, t));
    case 'nc':
    case 'ncat':
      return com(nc(r, d, t));
    case 'snmpget':
      return com(snmpget(r, d, t));
    case 'systemctl': {
      const svc = (t[2] ?? '').replace(/\.service$/, '');
      if (t[1] !== 'status' || !svc) return com(fim(r, [L('(Neste laboratório o systemctl do proxy só mostra o status: systemctl status zabbix-proxy)', 'dica')]));
      if (svc !== 'zabbix-proxy') return com(fim(r, [L(`Unit ${svc}.service could not be found.`, 'erro')]));
      return com(
        fim(r, [
          L('● zabbix-proxy.service - Zabbix Proxy', 'ok'),
          L('     Loaded: loaded (/usr/lib/systemd/system/zabbix-proxy.service; enabled; preset: enabled)'),
          L('     Active: active (running) since Fri 2026-12-18 05:59:03 -03; 2h 14min ago', 'ok'),
          L('   Main PID: 1102 (zabbix_proxy)'),
          L('      Tasks: 41 (limit: 4558)'),
          L('     Memory: 38.6M (peak: 41.2M)'),
        ]),
      );
    }
    case 'tail':
    case 'cat':
    case 'less':
    case 'grep': {
      const arq = t.slice(1).find((x) => x.startsWith('/')) ?? '';
      if (arq.endsWith('zabbix_proxy.log')) {
        const n = Number(opcao(t, '-n')) || 10;
        const linhas = logProxy(r, d).slice(cmd === 'tail' ? -n : 0);
        return com(
          fim(r, [
            ...linhas.map((x) => L(x, /failed|disabling/.test(x) ? 'aviso' : /enabling/.test(x) ? 'ok' : undefined)),
            ...(t.includes('-f') ? [L('(No laboratório o tail -f mostra o que já está no log e volta para o prompt.)', 'dica')] : []),
          ]),
        );
      }
      if (arq.endsWith('zabbix_proxy.conf')) {
        return com(
          fim(r, [
            L('# (só as linhas sem comentário)', 'dica'),
            L('ProxyMode=0'),
            L('Server=zabbix.suporte.example'),
            L(`Hostname=${d.proxyZabbix}`),
            L('LogFile=/var/log/zabbix/zabbix_proxy.log'),
            L('DBName=/var/lib/zabbix/zabbix_proxy.db'),
            L('ConfigFrequency=60'),
            L('(ProxyMode=0 é o modo ativo: o proxy abre a conexão até o server na porta 10051. O cliente só precisa liberar a saída.)', 'dica'),
          ]),
        );
      }
      return com(fim(r, [L(`${cmd}: ${arq || '?'}: No such file or directory`, 'erro')]));
    }
    case 'ipconfig':
      return com(fim(r, [L('ipconfig: command not found', 'erro'), L('(Isto é Linux: use ip a.)', 'dica')]));
    case 'Test-NetConnection':
    case 'tnc':
      return com(fim(r, [L(`${cmd}: command not found`, 'erro'), L('(No Linux, teste a porta com nc -zv <ip> <porta> ou direto com zabbix_get.)', 'dica')]));
  }
  return com(fim(r, [L(`${cmd}: command not found`, 'erro'), L('Digite ajuda para ver os comandos deste proxy.', 'dica')]));
}

/* ============ Para o desenho e as missões ============ */

export const hostDoDisp = (z: Zabbix, dispId: string) => z.hosts.find((h) => h.disp === dispId);

export function problemasVisiveis(z: Zabbix, modo: 'recentes' | 'abertos' | 'historico', grupo: string): ProblemaZabbix[] {
  const doGrupo = (p: ProblemaZabbix) => {
    const h = z.hosts.find((x) => x.id === p.host);
    return !!h && (!grupo || h.grupo === grupo);
  };
  return z.problemas
    .filter(doGrupo)
    .filter((p) => (modo === 'abertos' ? p.fim === undefined : modo === 'recentes' ? p.fim === undefined || z.agora - p.fim < 1800 : true))
    // como no Zabbix: ordenado pela hora, o mais recente em cima
    .sort((a, b) => b.inicio - a.inicio || b.id - a.id);
}
