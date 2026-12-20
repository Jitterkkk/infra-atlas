/*
 * Switch gerenciável (marca fictícia Atlas): VLANs, portas access e trunk,
 * tabela MAC, as ações do painel web e o console no estilo do Cisco IOS, que é
 * o padrão de linha de comando que quase todo switch gerenciável segue.
 */
import { finalizar } from './acoes';
import { clonar, disp, nomePorta, numeroDaPorta, permiteVlan, rastrear } from './rede';
import { mascaraDe } from './ip';
import type { Cabo, Dispositivo, EventoLab, LinhaSaida, PortaSwitch, Rede, Resultado, SwitchGerenciavel } from './tipos';

export { nomePorta, permiteVlan };
export const nomeLongo = (n: number) => `GigabitEthernet0/${n}`;

/* ============ Consultas ============ */

/** Cor de cada VLAN no desenho (a mesma no painel, na topologia e na legenda). */
export function corVlan(v: number): string {
  const fixas: Record<number, string> = { 1: '#94a3b8', 10: '#3b82f6', 20: '#a855f7', 30: '#f97316', 40: '#14b8a6', 99: '#eab308' };
  return fixas[v] ?? ['#ec4899', '#22c55e', '#06b6d4', '#ef4444'][v % 4];
}

/** Quem está na ponta do cabo desta porta. */
export function naPorta(r: Rede, swId: string, n: number): { cabo: Cabo; outro: Dispositivo } | undefined {
  const c = r.cabos.find((x) => (x.a === swId && numeroDaPorta(x.portaA) === n) || (x.b === swId && numeroDaPorta(x.portaB) === n));
  if (!c) return undefined;
  return { cabo: c, outro: disp(r, c.a === swId ? c.b : c.a) };
}

export type EstadoPorta = 'connected' | 'notconnect' | 'disabled';

export function estadoPorta(r: Rede, swId: string, p: PortaSwitch): EstadoPorta {
  if (p.desligada) return 'disabled';
  const x = naPorta(r, swId, p.n);
  return x && x.cabo.conectado && x.outro.ligado ? 'connected' : 'notconnect';
}

/** Consumo PoE da porta (câmeras e telefones são alimentados pelo cabo). */
export function poeDaPorta(r: Rede, swId: string, p: PortaSwitch): number {
  if (estadoPorta(r, swId, p) !== 'connected') return 0;
  const o = naPorta(r, swId, p.n)!.outro;
  if (o.cameraIp) return 4.2;
  if (o.ramal) return 3.1;
  return 0;
}

/** Para pintar o cabo na topologia: a VLAN da porta access, ou trunk. */
export function vlanDoCabo(r: Rede, c: Cabo): { trunk: true } | { trunk: false; vlan: number } | null {
  for (const [id, porta] of [
    [c.a, c.portaA],
    [c.b, c.portaB],
  ] as const) {
    const g = r.dispositivos.find((d) => d.id === id)?.gerenciavel;
    const p = g?.portas.find((x) => x.n === numeroDaPorta(porta));
    if (p) return p.modo === 'trunk' ? { trunk: true } : { trunk: false, vlan: p.acesso };
  }
  return null;
}

/** "10,20,30" / "1-3,10" → números; null se inválido. */
export function lerListaVlan(t: string): number[] | null {
  const out: number[] = [];
  for (const parte of t.split(',')) {
    const m = /^\s*(\d+)(?:\s*-\s*(\d+))?\s*$/.exec(parte);
    if (!m) return null;
    const a = Number(m[1]);
    const b = m[2] ? Number(m[2]) : a;
    if (a < 1 || b > 4094 || b < a || b - a > 4094) return null;
    for (let v = a; v <= b; v++) out.push(v);
  }
  return [...new Set(out)].sort((x, y) => x - y);
}

/** [1,2,3,10,20] → "1-3,10,20" (como o IOS mostra). */
export function listaVlan(v: number[] | null): string {
  if (v === null) return '1-4094';
  if (!v.length) return 'none';
  const s = [...v].sort((a, b) => a - b);
  const partes: string[] = [];
  for (let i = 0; i < s.length; ) {
    let j = i;
    while (j + 1 < s.length && s[j + 1] === s[j] + 1) j++;
    partes.push(j - i >= 2 ? `${s[i]}-${s[j]}` : s.slice(i, j + 1).join(','));
    i = j + 1;
  }
  return partes.join(',');
}

/** Tabela MAC: o que o switch aprendeu em cada porta e VLAN. */
export function tabelaMac(r: Rede, swId: string): { vlan: number; mac: string; porta: number }[] {
  const g = disp(r, swId).gerenciavel!;
  const out: { vlan: number; mac: string; porta: number }[] = [];
  for (const p of g.portas) {
    if (estadoPorta(r, swId, p) !== 'connected') continue;
    const o = naPorta(r, swId, p.n)!.outro;
    if (p.modo !== 'trunk') {
      out.push({ vlan: p.acesso, mac: o.mac, porta: p.n });
      continue;
    }
    // no trunk do roteador: o MAC dele aparece em cada VLAN que tem interface lá e passa no trunk
    for (const vl of o.roteador?.vlans ?? []) if (permiteVlan(p, vl.vlanId) && g.vlans.some((x) => x.id === vl.vlanId)) out.push({ vlan: vl.vlanId, mac: o.mac, porta: p.n });
  }
  return out.sort((a, b) => a.vlan - b.vlan || a.porta - b.porta);
}

/** MAC no formato do Cisco: 3c52.824a.7e10 */
export const macCisco = (mac: string) =>
  mac
    .replace(/[^0-9a-f]/gi, '')
    .toLowerCase()
    .replace(/(.{4})(?=.)/g, '$1.');

const hora = (s: number) => {
  const t = ((s % 86400) + 86400) % 86400;
  return [Math.floor(t / 3600), Math.floor((t % 3600) / 60), t % 60].map((x) => String(x).padStart(2, '0')).join(':');
};

/** Linha de log no formato do IOS: *Dec 15 08:41:07: %SYS-5-CONFIG_I: ... */
function registrar(g: SwitchGerenciavel, msg: string) {
  g.log.push(`*Dec 15 ${hora(g.relogio)}: ${msg}`);
  if (g.log.length > 40) g.log = g.log.slice(-40);
}

/* ============ Ações (painel web e console) ============ */

const fimSw = (r: Rede, saida: LinhaSaida[] = [], eventos: EventoLab[] = []): Resultado => finalizar(r, saida, eventos);

export function entrarNoSwitch(r0: Rede, swId: string, usuario: string, temSenha: boolean): Resultado & { ok: boolean } {
  const r = clonar(r0);
  const g = disp(r, swId).gerenciavel!;
  const ok = usuario.trim() === g.usuario && temSenha;
  g.relogio += 15;
  if (ok) registrar(g, `%WEB-6-LOGIN: User ${g.usuario} logged in from web`);
  return { ...fimSw(r, [], [{ tipo: 'switch-login', disp: swId, ok, texto: 'web' }]), ok };
}

/** Abriu uma página do painel (portas, vlans, mac) ou rodou um show: conta para as missões de diagnóstico. */
export function verSwitch(r0: Rede, swId: string, oque: string): Resultado {
  return { rede: r0, saida: [], eventos: [{ tipo: 'switch-ver', disp: swId, alvo: oque }], animacao: [] };
}

export type MudancaPorta = Partial<Pick<PortaSwitch, 'modo' | 'acesso' | 'nativa' | 'permitidas' | 'descricao' | 'desligada'>>;

/** Muda uma porta. `via` só muda o log. */
export function configurarPorta(r0: Rede, swId: string, n: number, mudanca: MudancaPorta, via: 'web' | 'console' = 'web'): Resultado {
  const r = clonar(r0);
  const g = disp(r, swId).gerenciavel!;
  const p = g.portas.find((x) => x.n === n)!;
  const antes = { ...p };
  Object.assign(p, mudanca);
  // VLAN que não existe: o IOS cria na hora ("% Access VLAN does not exist. Creating vlan 40")
  for (const v of [p.acesso, p.nativa]) if (!g.vlans.some((x) => x.id === v)) g.vlans.push({ id: v, nome: `VLAN${String(v).padStart(4, '0')}` });
  g.vlans.sort((a, b) => a.id - b.id);
  g.naoSalvo = true;
  g.relogio += 20;
  if (via === 'web') registrar(g, `%SYS-5-CONFIG_I: Configured from web by ${g.usuario}`);
  if (antes.desligada !== p.desligada) {
    registrar(g, `%LINK-5-CHANGED: Interface ${nomeLongo(n)}, changed state to ${p.desligada ? 'administratively down' : 'up'}`);
  }
  const resumo = p.modo === 'trunk' ? `trunk ${listaVlan(p.permitidas)}` : `access ${p.acesso}`;
  return fimSw(r, [], [{ tipo: 'switch-porta', disp: swId, alvo: nomePorta(n), texto: resumo, ok: !p.desligada }]);
}

export function criarVlan(r0: Rede, swId: string, id: number, nome: string, via: 'web' | 'console' = 'web'): Resultado {
  const r = clonar(r0);
  const g = disp(r, swId).gerenciavel!;
  const v = g.vlans.find((x) => x.id === id);
  if (v) v.nome = nome || v.nome;
  else g.vlans.push({ id, nome: nome || `VLAN${String(id).padStart(4, '0')}` });
  g.vlans.sort((a, b) => a.id - b.id);
  g.naoSalvo = true;
  g.relogio += 20;
  if (via === 'web') registrar(g, `%SYS-5-CONFIG_I: Configured from web by ${g.usuario}`);
  return fimSw(r, [], [{ tipo: 'switch-vlan', disp: swId, n: id, alvo: nome }]);
}

export function salvarSwitch(r0: Rede, swId: string): Resultado {
  const r = clonar(r0);
  const g = disp(r, swId).gerenciavel!;
  g.naoSalvo = false;
  g.relogio += 10;
  return fimSw(r, [], [{ tipo: 'switch-salvar', disp: swId, ok: true }]);
}

/* ============ Console (estilo Cisco IOS) ============ */

/*
 * Contexto do terminal: [] = modo usuário (SW>), ['en'] = privilegiado (SW#),
 * ['en','conf'] = configuração, ['en','conf','if:6'] = interface, ['en','conf','vlan:30'] = VLAN.
 */

export function promptSwitch(d: Dispositivo, contexto: string[]): string {
  const h = d.nome;
  if (!contexto.length) return `${h}>`;
  const ult = contexto[contexto.length - 1];
  if (ult === 'conf') return `${h}(config)#`;
  if (ult.startsWith('if:')) return `${h}(config-if)#`;
  if (ult.startsWith('vlan:')) return `${h}(config-vlan)#`;
  return `${h}#`;
}

class ErroIOS {
  constructor(
    public tipo: 'invalido' | 'incompleto' | 'ambiguo',
    public pos = 0,
    public texto = '',
  ) {}
}

interface Token {
  t: string;
  i: number;
}

const L = (texto: string, tipo?: LinhaSaida['tipo']): LinhaSaida => ({ texto, tipo });

/** Casa a palavra digitada com as opções, aceitando abreviação (sh = show, conf t = configure terminal). */
function palavra(toks: Token[], k: number, opcoes: string[], fimDaLinha: number): string {
  const tk = toks[k];
  if (!tk) throw new ErroIOS('incompleto', fimDaLinha);
  const t = tk.t.toLowerCase();
  if (opcoes.includes(t)) return t;
  const c = opcoes.filter((o) => o.startsWith(t));
  if (c.length === 1) return c[0];
  if (c.length > 1) throw new ErroIOS('ambiguo', tk.i, toks.map((x) => x.t).join(' '));
  throw new ErroIOS('invalido', tk.i);
}

/** "gi0/6", "g0/6", "GigabitEthernet0/6", "gigabitethernet 0/6" → 6 (consome 1 ou 2 tokens). */
function lerInterface(g: SwitchGerenciavel, toks: Token[], k: number, fimDaLinha: number): { n: number; usados: number } {
  const tk = toks[k];
  if (!tk) throw new ErroIOS('incompleto', fimDaLinha);
  let m = /^([a-z]+)(\d+\/\d+)$/i.exec(tk.t);
  let usados = 1;
  if (!m && /^[a-z]+$/i.test(tk.t) && toks[k + 1] && /^\d+\/\d+$/.test(toks[k + 1].t)) {
    m = [tk.t + toks[k + 1].t, tk.t, toks[k + 1].t] as unknown as RegExpExecArray;
    usados = 2;
  }
  if (!m) {
    if (/^[a-z]+$/i.test(tk.t) && 'gigabitethernet'.startsWith(tk.t.toLowerCase())) throw new ErroIOS('incompleto', fimDaLinha);
    throw new ErroIOS('invalido', tk.i);
  }
  if (!'gigabitethernet'.startsWith(m[1].toLowerCase())) throw new ErroIOS('invalido', tk.i);
  const [slot, num] = m[2].split('/').map(Number);
  if (slot !== 0 || !g.portas.some((p) => p.n === num)) throw new ErroIOS('invalido', tk.i + m[1].length);
  return { n: num, usados };
}

function numero(toks: Token[], k: number, fimDaLinha: number, min = 1, max = 4094): number {
  const tk = toks[k];
  if (!tk) throw new ErroIOS('incompleto', fimDaLinha);
  if (!/^\d+$/.test(tk.t) || Number(tk.t) < min || Number(tk.t) > max) throw new ErroIOS('invalido', tk.i);
  return Number(tk.t);
}

const AJUDA_PT = [
  'Comandos do console (estilo Cisco IOS; abreviar funciona: sh vlan br, conf t, int gi0/6):',
  '  enable                                   entra no modo privilegiado (SW-CORE#)',
  '  show vlan brief                          VLANs e as portas access de cada uma',
  '  show interfaces status                   cada porta: link, VLAN (ou trunk), velocidade',
  '  show interfaces trunk                    portas trunk e as VLANs permitidas',
  '  show interfaces gi0/6 switchport         modo e VLAN de uma porta',
  '  show mac address-table                   qual MAC está em qual porta e VLAN',
  '  show running-config [interface gi0/8]    a configuração em uso',
  '  show ip interface brief   show logging   ping 192.168.30.10',
  '  configure terminal                       entra no modo de configuração',
  '    interface gi0/6                        escolhe a porta',
  '      switchport mode access | trunk',
  '      switchport access vlan 30',
  '      switchport trunk allowed vlan add 30 (add soma; sem add, SUBSTITUI a lista)',
  '      switchport trunk allowed vlan remove 30',
  '      description CAM-ENTRADA   shutdown   no shutdown',
  '    vlan 40 / name NOME                    cria a VLAN',
  '    end                                    volta ao SW-CORE#',
  '  copy running-config startup-config       salva (ou: write memory)',
  '  Use "do show ..." dentro do modo de configuração.',
];

const AJUDA_IOS: Record<'usuario' | 'priv' | 'conf' | 'if' | 'vlan', [string, string][]> = {
  usuario: [
    ['enable', 'Turn on privileged commands'],
    ['exit', 'Exit from the EXEC'],
    ['ping', 'Send echo messages'],
    ['show', 'Show running system information'],
  ],
  priv: [
    ['configure', 'Enter configuration mode'],
    ['copy', 'Copy from one file to another'],
    ['disable', 'Turn off privileged commands'],
    ['exit', 'Exit from the EXEC'],
    ['ping', 'Send echo messages'],
    ['show', 'Show running system information'],
    ['write', 'Write running configuration to memory, network, or terminal'],
  ],
  conf: [
    ['do', 'To run exec commands in config mode'],
    ['end', 'Exit from configure mode'],
    ['exit', 'Exit from configure mode'],
    ['interface', 'Select an interface to configure'],
    ['vlan', 'Vlan commands'],
  ],
  if: [
    ['description', 'Interface specific description'],
    ['do', 'To run exec commands in config mode'],
    ['end', 'Exit from configure mode'],
    ['exit', 'Exit from interface configuration mode'],
    ['interface', 'Select an interface to configure'],
    ['no', 'Negate a command or set its defaults'],
    ['shutdown', 'Shutdown the selected interface'],
    ['switchport', 'Set switching mode characteristics'],
  ],
  vlan: [
    ['end', 'Exit from configure mode'],
    ['exit', 'Apply changes, bump revision number, and exit mode'],
    ['name', 'Ascii name of the VLAN'],
  ],
};

function modoDe(contexto: string[]): keyof typeof AJUDA_IOS {
  if (!contexto.length) return 'usuario';
  const u = contexto[contexto.length - 1];
  if (u === 'conf') return 'conf';
  if (u.startsWith('if:')) return 'if';
  if (u.startsWith('vlan:')) return 'vlan';
  return 'priv';
}

/* ---- saídas dos show ---- */

function showVlanBrief(g: SwitchGerenciavel): LinhaSaida[] {
  const out = [L(''), L('VLAN Name                             Status    Ports'), L('---- -------------------------------- --------- -------------------------------')];
  for (const v of g.vlans) {
    const portas = g.portas.filter((p) => p.modo !== 'trunk' && p.acesso === v.id).map((p) => nomePorta(p.n));
    const linhas: string[] = [];
    for (let i = 0; i < Math.max(1, portas.length); i += 4) linhas.push(portas.slice(i, i + 4).join(', '));
    out.push(L(`${String(v.id).padEnd(5)}${v.nome.padEnd(33)}${'active'.padEnd(10)}${linhas[0]}`));
    for (const extra of linhas.slice(1)) out.push(L(`${''.padEnd(48)}${extra}`));
  }
  for (const [id, nome] of [
    [1002, 'fddi-default'],
    [1003, 'token-ring-default'],
    [1004, 'fddinet-default'],
    [1005, 'trnet-default'],
  ] as const)
    out.push(L(`${String(id).padEnd(5)}${nome.padEnd(33)}act/unsup `));
  return out;
}

function showStatus(r: Rede, d: Dispositivo): LinhaSaida[] {
  const g = d.gerenciavel!;
  const out = [L(''), L('Port      Name               Status       Vlan       Duplex  Speed Type')];
  for (const p of g.portas) {
    const st = estadoPorta(r, d.id, p);
    const o = naPorta(r, d.id, p.n)?.outro;
    const lig = st === 'connected';
    const vel = lig ? (o?.cameraIp || o?.ramal ? 'a-100' : 'a-1000') : 'auto';
    const tipo = p.sfp ? 'Not Present' : '10/100/1000BaseTX';
    const linha = `${nomePorta(p.n).padEnd(10)}${(p.descricao ?? '').slice(0, 18).padEnd(19)}${st.padEnd(13)}${(p.modo === 'trunk' ? 'trunk' : String(p.acesso)).padEnd(11)}${(lig ? 'a-full' : 'auto').padStart(6)} ${vel.padStart(6)} ${tipo}`;
    out.push(L(linha, st === 'connected' ? undefined : undefined));
  }
  return out;
}

function showTrunk(r: Rede, d: Dispositivo): LinhaSaida[] {
  const g = d.gerenciavel!;
  const trunks = g.portas.filter((p) => p.modo === 'trunk' && estadoPorta(r, d.id, p) === 'connected');
  if (!trunks.length) return [];
  const existe = (p: PortaSwitch) => g.vlans.map((v) => v.id).filter((v) => permiteVlan(p, v));
  const out = [L(''), L('Port        Mode             Encapsulation  Status        Native vlan')];
  for (const p of trunks) out.push(L(`${nomePorta(p.n).padEnd(12)}${'on'.padEnd(17)}${'802.1q'.padEnd(15)}${'trunking'.padEnd(14)}${p.nativa}`));
  out.push(L(''), L('Port        Vlans allowed on trunk'));
  for (const p of trunks) out.push(L(`${nomePorta(p.n).padEnd(12)}${listaVlan(p.permitidas)}`));
  out.push(L(''), L('Port        Vlans allowed and active in management domain'));
  for (const p of trunks) out.push(L(`${nomePorta(p.n).padEnd(12)}${listaVlan(existe(p)) === 'none' ? 'none' : listaVlan(existe(p))}`));
  out.push(L(''), L('Port        Vlans in spanning tree forwarding state and not pruned'));
  for (const p of trunks) out.push(L(`${nomePorta(p.n).padEnd(12)}${listaVlan(existe(p)) === 'none' ? 'none' : listaVlan(existe(p))}`));
  return out;
}

function showSwitchport(r: Rede, d: Dispositivo, p: PortaSwitch): LinhaSaida[] {
  const g = d.gerenciavel!;
  const nomeV = (v: number) => (v === 1 ? '1 (default)' : `${v} (${g.vlans.find((x) => x.id === v)?.nome ?? 'Inactive'})`);
  const adm = p.modo === 'trunk' ? 'trunk' : p.modo === 'access' ? 'static access' : 'dynamic auto';
  const op = estadoPorta(r, d.id, p) !== 'connected' ? 'down' : p.modo === 'trunk' ? 'trunk' : 'static access';
  return [
    L(`Name: ${nomePorta(p.n)}`),
    L('Switchport: Enabled'),
    L(`Administrative Mode: ${adm}`),
    L(`Operational Mode: ${op}`),
    L('Administrative Trunking Encapsulation: dot1q'),
    L(`Operational Trunking Encapsulation: ${op === 'trunk' ? 'dot1q' : 'native'}`),
    L(`Negotiation of Trunking: ${p.modo === 'access' ? 'Off' : 'On'}`),
    L(`Access Mode VLAN: ${nomeV(p.acesso)}`),
    L(`Trunking Native Mode VLAN: ${nomeV(p.nativa)}`),
    L('Administrative Native VLAN tagging: enabled'),
    L('Voice VLAN: none'),
    L(`Trunking VLANs Enabled: ${p.permitidas === null ? 'ALL' : listaVlan(p.permitidas)}`),
    L('Pruning VLANs Enabled: 2-1001'),
  ];
}

function configDaPorta(p: PortaSwitch): string[] {
  const out = [`interface ${nomeLongo(p.n)}`];
  if (p.descricao) out.push(` description ${p.descricao}`);
  if (p.acesso !== 1) out.push(` switchport access vlan ${p.acesso}`);
  if (p.nativa !== 1) out.push(` switchport trunk native vlan ${p.nativa}`);
  if (p.permitidas !== null) out.push(` switchport trunk allowed vlan ${listaVlan(p.permitidas)}`);
  if (p.modo !== 'dinamico') out.push(` switchport mode ${p.modo}`);
  if (p.desligada) out.push(' shutdown');
  return out;
}

function runningConfig(d: Dispositivo, so?: number): LinhaSaida[] {
  const g = d.gerenciavel!;
  let corpo: string[];
  if (so !== undefined) corpo = ['!', ...configDaPorta(g.portas.find((p) => p.n === so)!), 'end'];
  else {
    corpo = ['!', 'version 15.2', 'no service pad', 'service timestamps log datetime msec', 'service password-encryption', '!', `hostname ${d.nome}`, '!', 'username admin privilege 15 secret 9 <SENHA_FORTE>', '!', 'vtp mode transparent', '!'];
    for (const v of g.vlans.filter((x) => x.id !== 1)) corpo.push(`vlan ${v.id}`, ` name ${v.nome}`, '!');
    for (const p of g.portas) corpo.push(...configDaPorta(p), '!');
    const mask = d.ip?.prefixo !== undefined ? mascaraDe(d.ip.prefixo) : '255.255.255.0';
    corpo.push('interface Vlan1', ' no ip address', ' shutdown', '!', `interface Vlan${g.gerencia}`, ` ip address ${d.ip?.ip} ${mask}`, '!', `ip default-gateway ${d.ip?.gateway}`, 'ip http secure-server', '!', 'line con 0', 'line vty 0 4', ' login local', ' transport input ssh', '!', 'end');
  }
  const bytes = corpo.join('\n').length + 1;
  return [L('Building configuration...'), L(''), L(`Current configuration : ${bytes} bytes`), ...corpo.map((x) => L(x))];
}

function showMac(r: Rede, d: Dispositivo, soDinamico: boolean): LinhaSaida[] {
  const lista = tabelaMac(r, d.id);
  const out = [L('          Mac Address Table'), L('-------------------------------------------'), L(''), L('Vlan    Mac Address       Type        Ports'), L('----    -----------       --------    -----')];
  if (!soDinamico) for (const m of ['0100.0ccc.cccc', '0100.0ccc.cccd', '0180.c200.0000', 'ffff.ffff.ffff']) out.push(L(` All    ${m}    STATIC      CPU`));
  for (const m of lista) out.push(L(`${String(m.vlan).padStart(4)}    ${macCisco(m.mac)}    DYNAMIC     ${nomePorta(m.porta)}`));
  out.push(L(`Total Mac Addresses for this criterion: ${lista.length + (soDinamico ? 0 : 4)}`));
  return out;
}

function showIpBrief(r: Rede, d: Dispositivo): LinhaSaida[] {
  const g = d.gerenciavel!;
  const col = (a: string, b: string, c: string, e: string, f: string) => L(`${a.padEnd(23)}${b.padEnd(16)}YES ${c.padEnd(7)}${e.padEnd(22)}${f}`);
  const out = [L('Interface              IP-Address      OK? Method Status                Protocol')];
  out.push(col('Vlan1', 'unassigned', 'unset', 'administratively down', 'down'));
  out.push(col(`Vlan${g.gerencia}`, d.ip?.ip ?? 'unassigned', 'NVRAM', 'up', 'up'));
  for (const p of g.portas) {
    const st = estadoPorta(r, d.id, p);
    out.push(col(nomeLongo(p.n), 'unassigned', 'unset', st === 'disabled' ? 'administratively down' : st === 'connected' ? 'up' : 'down', st === 'connected' ? 'up' : 'down'));
  }
  return out;
}

function showLogging(g: SwitchGerenciavel): LinhaSaida[] {
  return [
    L('Syslog logging: enabled (0 messages dropped, 0 messages rate-limited, 0 flushes, 0 overruns, xml disabled, filtering disabled)'),
    L(''),
    L(`    Console logging: level debugging, ${g.log.length} messages logged, xml disabled,`),
    L('                     filtering disabled'),
    L(`    Buffer logging:  level debugging, ${g.log.length} messages logged, xml disabled,`),
    L('                    filtering disabled'),
    L(''),
    L('Log Buffer (4096 bytes):'),
    L(''),
    ...g.log.map((x) => L(x)),
  ];
}

function ping(r: Rede, d: Dispositivo, ip: string): { saida: LinhaSaida[]; ev: EventoLab } {
  const t = rastrear(r, d.id, ip);
  const out = [L('Type escape sequence to abort.'), L(`Sending 5, 100-byte ICMP Echos to ${ip}, timeout is 2 seconds:`)];
  out.push(L(t.ok ? '!!!!!' : '.....', t.ok ? 'ok' : 'erro'));
  out.push(L(t.ok ? 'Success rate is 100 percent (5/5), round-trip min/avg/max = 1/1/2 ms' : 'Success rate is 0 percent (0/5)'));
  return { saida: out, ev: { tipo: 'ping', disp: d.id, ok: t.ok, alvo: ip } };
}

/* ---- execução ---- */

type ResultadoSw = Resultado & { contexto: string[] };

export function executarSwitch(r0: Rede, id: string, linha: string, contexto: string[]): ResultadoSw {
  const d0 = disp(r0, id);
  const texto = linha.replace(/\s+$/, '');
  const nada = (saida: LinhaSaida[] = [], eventos: EventoLab[] = [], ctx = contexto): ResultadoSw => ({ rede: r0, saida, eventos, animacao: [], contexto: ctx });
  if (!texto.trim()) return nada();
  const baixo = texto.trim().toLowerCase();
  if (['ajuda', 'help'].includes(baixo)) return nada(AJUDA_PT.map((x, i) => L(x, i ? undefined : 'dica')));
  if (['cls', 'clear'].includes(baixo)) return nada([L('\f')]);
  const modo = modoDe(contexto);
  if (baixo === '?' || baixo.endsWith(' ?')) {
    const titulo = { usuario: 'Exec commands:', priv: 'Exec commands:', conf: 'Configure commands:', if: 'Interface configuration commands:', vlan: 'VLAN configuration commands:' }[modo];
    if (baixo === '?') return nada([L(titulo), ...AJUDA_IOS[modo].map(([c, x]) => L(`  ${c.padEnd(16)} ${x}`))]);
    return nada([L('% Este console mostra a ajuda só no começo da linha. Digite "?" sozinho, ou "ajuda" para os exemplos.', 'dica')]);
  }
  // posição do erro: o eco da linha é "prompt comando"
  const prompt = promptSwitch(d0, contexto);
  const toks: Token[] = [...texto.matchAll(/\S+/g)].map((m) => ({ t: m[0], i: m.index! }));
  const fimDaLinha = texto.length;
  const eco: EventoLab = { tipo: 'comando', disp: id, texto: baixo.replace(/\s+/g, ' ') };
  try {
    const x = rodar(r0, d0, toks, contexto, fimDaLinha, eco);
    return { ...x, eventos: [eco, ...x.eventos] };
  } catch (e) {
    if (!(e instanceof ErroIOS)) throw e;
    if (e.tipo === 'incompleto') return nada([L('% Incomplete command.', 'erro'), L('')], [eco]);
    if (e.tipo === 'ambiguo') return nada([L(`% Ambiguous command:  "${e.texto}"`, 'erro')], [eco]);
    return nada([L(`${' '.repeat(prompt.length + 1 + e.pos)}^`, 'erro'), L("% Invalid input detected at '^' marker.", 'erro'), L('')], [eco]);
  }
}

/** Interpreta a linha no modo atual. Lança ErroIOS. */
function rodar(r0: Rede, d0: Dispositivo, toks: Token[], contexto: string[], fimDaLinha: number, eco: EventoLab): ResultadoSw {
  const id = d0.id;
  const g0 = d0.gerenciavel!;
  const modo = modoDe(contexto);
  const nada = (saida: LinhaSaida[] = [], eventos: EventoLab[] = [], ctx = contexto): ResultadoSw => ({ rede: r0, saida, eventos, animacao: [], contexto: ctx });
  const mudar = (fn: (r: Rede, g: SwitchGerenciavel, d: Dispositivo) => { saida?: LinhaSaida[]; eventos?: EventoLab[]; ctx?: string[] } | void): ResultadoSw => {
    const r = clonar(r0);
    const d = disp(r, id);
    const g = d.gerenciavel!;
    g.relogio += 20;
    const x = fn(r, g, d) ?? {};
    return { ...finalizar(r, x.saida ?? [], x.eventos ?? []), contexto: x.ctx ?? contexto };
  };
  // ao sair do modo de configuração, o IOS avisa no console
  const sairDaConfig = (ctx: string[]) =>
    mudar((_r, g) => {
      registrar(g, `%SYS-5-CONFIG_I: Configured from console by console`);
      return { saida: [L(g.log[g.log.length - 1])], ctx };
    });

  // "do show ..." nos modos de configuração
  if ((modo === 'conf' || modo === 'if' || modo === 'vlan') && toks[0].t.toLowerCase() === 'do') {
    if (toks.length < 2) throw new ErroIOS('incompleto', fimDaLinha);
    const x = rodar(r0, d0, toks.slice(1), ['en'], fimDaLinha, eco);
    return { ...x, contexto };
  }

  if (modo === 'usuario' || modo === 'priv') {
    const cmds = modo === 'usuario' ? ['enable', 'exit', 'logout', 'ping', 'show'] : ['configure', 'copy', 'disable', 'enable', 'exit', 'logout', 'ping', 'show', 'write'];
    const c = palavra(toks, 0, cmds, fimDaLinha);
    switch (c) {
      case 'enable':
        if (modo === 'priv') return nada();
        return nada([], [{ tipo: 'switch-login', disp: id, ok: true, texto: 'console' }], ['en']);
      case 'disable':
        return nada([], [], []);
      case 'exit':
      case 'logout':
        return nada([L(''), L(`${d0.nome} con0 is now available`), L(''), L(''), L(''), L(''), L('Press RETURN to get started.'), L('')], [], []);
      case 'ping': {
        const ip = toks[1]?.t;
        if (!ip) throw new ErroIOS('incompleto', fimDaLinha);
        if (!/^\d+\.\d+\.\d+\.\d+$/.test(ip)) throw new ErroIOS('invalido', toks[1].i);
        const x = ping(r0, d0, ip);
        return nada(x.saida, [x.ev]);
      }
      case 'configure': {
        const t = toks[1] ? palavra(toks, 1, ['terminal', 'memory', 'network'], fimDaLinha) : 'terminal';
        if (t !== 'terminal') throw new ErroIOS('invalido', toks[1].i);
        return nada([L('Enter configuration commands, one per line.  End with CNTL/Z.')], [], ['en', 'conf']);
      }
      case 'copy': {
        const a = palavra(toks, 1, ['running-config', 'startup-config', 'flash:', 'tftp:'], fimDaLinha);
        const b = palavra(toks, 2, ['running-config', 'startup-config', 'flash:', 'tftp:'], fimDaLinha);
        if (a !== 'running-config' || b !== 'startup-config') throw new ErroIOS('invalido', toks[a !== 'running-config' ? 1 : 2].i);
        const x = salvarSwitch(r0, id);
        return { ...x, saida: [L('Destination filename [startup-config]? '), L('Building configuration...'), L('[OK]', 'ok')], contexto };
      }
      case 'write': {
        if (toks[1]) {
          const w = palavra(toks, 1, ['memory', 'terminal', 'erase'], fimDaLinha);
          if (w === 'terminal') return nada(runningConfig(d0));
          if (w === 'erase') return nada([L('% Este laboratório não apaga a configuração do switch.', 'aviso')]);
        }
        const x = salvarSwitch(r0, id);
        return { ...x, saida: [L('Building configuration...'), L('[OK]', 'ok')], contexto };
      }
      case 'show':
        return mostrar(r0, d0, toks, fimDaLinha, nada, modo);
    }
  }

  if (modo === 'conf' || modo === 'if' || modo === 'vlan') {
    const naConf = modo === 'conf' ? ['do', 'end', 'exit', 'interface', 'vlan', 'no', 'hostname'] : modo === 'if' ? ['description', 'do', 'end', 'exit', 'interface', 'no', 'shutdown', 'switchport'] : ['end', 'exit', 'name', 'vlan', 'interface'];
    const c = palavra(toks, 0, naConf, fimDaLinha);
    if (c === 'end') return sairDaConfig(['en']);
    if (c === 'exit') return modo === 'conf' ? sairDaConfig(['en']) : nada([], [], ['en', 'conf']);
    if (c === 'hostname') return nada([L('% Neste laboratório o nome do switch fica SW-CORE (as missões procuram por ele).', 'aviso')]);
    if (c === 'no' && modo === 'conf') {
      palavra(toks, 1, ['vlan'], fimDaLinha);
      const v = numero(toks, 2, fimDaLinha);
      if (v === 1) return nada([L('%Default VLAN 1 may not be deleted.', 'erro')]);
      return mudar((_r, g) => {
        g.vlans = g.vlans.filter((x) => x.id !== v);
        g.naoSalvo = true;
        return { eventos: [{ tipo: 'switch-vlan', disp: id, n: v, ok: false }] };
      });
    }
    if (c === 'interface') {
      const { n, usados } = lerInterface(g0, toks, 1, fimDaLinha);
      if (toks[1 + usados]) throw new ErroIOS('invalido', toks[1 + usados].i);
      return nada([], [], ['en', 'conf', `if:${n}`]);
    }
    if (c === 'vlan') {
      const v = numero(toks, 1, fimDaLinha);
      return mudar((_r, g) => {
        if (!g.vlans.some((x) => x.id === v)) {
          g.vlans.push({ id: v, nome: `VLAN${String(v).padStart(4, '0')}` });
          g.vlans.sort((a, b) => a.id - b.id);
          g.naoSalvo = true;
        }
        return { eventos: [{ tipo: 'switch-vlan', disp: id, n: v }], ctx: ['en', 'conf', `vlan:${v}`] };
      });
    }
    if (c === 'name' && modo === 'vlan') {
      const v = Number(contexto[2].slice(5));
      const nome = toks[1]?.t;
      if (!nome) throw new ErroIOS('incompleto', fimDaLinha);
      return mudar((_r, g) => {
        const x = g.vlans.find((y) => y.id === v)!;
        x.nome = nome.slice(0, 32);
        g.naoSalvo = true;
        return { eventos: [{ tipo: 'switch-vlan', disp: id, n: v, alvo: x.nome }] };
      });
    }
    if (modo === 'if') {
      const n = Number(contexto[2].slice(3));
      const porta = (g: SwitchGerenciavel) => g.portas.find((p) => p.n === n)!;
      const eventoPorta = (g: SwitchGerenciavel): EventoLab => {
        const p = porta(g);
        return { tipo: 'switch-porta', disp: id, alvo: nomePorta(n), texto: p.modo === 'trunk' ? `trunk ${listaVlan(p.permitidas)}` : `access ${p.acesso}`, ok: !p.desligada };
      };
      const negar = c === 'no';
      const cc = negar ? palavra(toks, 1, ['description', 'shutdown', 'switchport'], fimDaLinha) : c;
      const k = negar ? 2 : 1;
      if (cc === 'description') {
        const texto = negar ? undefined : toks.slice(1).map((x) => x.t).join(' ');
        if (!negar && !texto) throw new ErroIOS('incompleto', fimDaLinha);
        return mudar((_r, g) => {
          porta(g).descricao = texto?.slice(0, 200);
          g.naoSalvo = true;
        });
      }
      if (cc === 'shutdown') {
        return mudar((r, g) => {
          const p = porta(g);
          if (p.desligada === !negar) return;
          p.desligada = !negar;
          g.naoSalvo = true;
          // sem cabo (ou com o aparelho desligado), a porta sai do shutdown mas continua sem link
          const link = estadoPorta(r, id, p) === 'connected';
          const msgs = !negar
            ? [`%LINK-5-CHANGED: Interface ${nomeLongo(n)}, changed state to administratively down`, `%LINEPROTO-5-UPDOWN: Line protocol on Interface ${nomeLongo(n)}, changed state to down`]
            : link
              ? [`%LINK-3-UPDOWN: Interface ${nomeLongo(n)}, changed state to up`, `%LINEPROTO-5-UPDOWN: Line protocol on Interface ${nomeLongo(n)}, changed state to up`]
              : [`%LINK-3-UPDOWN: Interface ${nomeLongo(n)}, changed state to down`];
          msgs.forEach((m) => registrar(g, m));
          return { saida: g.log.slice(-msgs.length).map((x) => L(x)), eventos: [eventoPorta(g)] };
        });
      }
      // switchport ...
      const s = palavra(toks, k, ['mode', 'access', 'trunk', 'nonegotiate', 'voice'], fimDaLinha);
      if (s === 'mode') {
        if (negar) {
          return mudar((_r, g) => {
            porta(g).modo = 'dinamico';
            g.naoSalvo = true;
            return { eventos: [eventoPorta(g)] };
          });
        }
        const m = palavra(toks, k + 1, ['access', 'trunk', 'dynamic'], fimDaLinha);
        if (m === 'dynamic') return nada([L('% Este laboratório usa só access e trunk.', 'aviso')]);
        return mudar((_r, g) => {
          porta(g).modo = m as 'access' | 'trunk';
          g.naoSalvo = true;
          return { eventos: [eventoPorta(g)] };
        });
      }
      if (s === 'access') {
        palavra(toks, k + 1, ['vlan'], fimDaLinha);
        const v = negar ? 1 : numero(toks, k + 2, fimDaLinha);
        return mudar((_r, g) => {
          const saida: LinhaSaida[] = [];
          if (!g.vlans.some((x) => x.id === v)) {
            saida.push(L(`% Access VLAN does not exist. Creating vlan ${v}`, 'aviso'));
            g.vlans.push({ id: v, nome: `VLAN${String(v).padStart(4, '0')}` });
            g.vlans.sort((a, b) => a.id - b.id);
          }
          porta(g).acesso = v;
          g.naoSalvo = true;
          return { saida, eventos: [eventoPorta(g)] };
        });
      }
      if (s === 'trunk') {
        const t = palavra(toks, k + 1, ['allowed', 'native', 'pruning', 'encapsulation'], fimDaLinha);
        if (t === 'native') {
          palavra(toks, k + 2, ['vlan'], fimDaLinha);
          const v = negar ? 1 : numero(toks, k + 3, fimDaLinha);
          return mudar((_r, g) => {
            porta(g).nativa = v;
            g.naoSalvo = true;
            return { eventos: [eventoPorta(g)] };
          });
        }
        if (t !== 'allowed') return nada([L('% Este laboratório não mexe nisso: use allowed ou native.', 'aviso')]);
        palavra(toks, k + 2, ['vlan'], fimDaLinha);
        if (negar) {
          return mudar((_r, g) => {
            porta(g).permitidas = null;
            g.naoSalvo = true;
            return { eventos: [eventoPorta(g)] };
          });
        }
        const tk = toks[k + 3];
        if (!tk) throw new ErroIOS('incompleto', fimDaLinha);
        const acao = /^\d/.test(tk.t) ? 'definir' : palavra(toks, k + 3, ['add', 'all', 'except', 'none', 'remove'], fimDaLinha);
        let lista: number[] | null = [];
        if (acao === 'add' || acao === 'remove' || acao === 'except' || acao === 'definir') {
          const lt = acao === 'definir' ? tk : toks[k + 4];
          if (!lt) throw new ErroIOS('incompleto', fimDaLinha);
          lista = lerListaVlan(lt.t);
          if (!lista) throw new ErroIOS('invalido', lt.i);
        }
        return mudar((_r, g) => {
          const p = porta(g);
          const todas = Array.from({ length: 4094 }, (_, i) => i + 1);
          const atual = p.permitidas ?? todas;
          let nova: number[] | null;
          if (acao === 'all') nova = null;
          else if (acao === 'none') nova = [];
          else if (acao === 'add') nova = [...new Set([...atual, ...lista!])].sort((a, b) => a - b);
          else if (acao === 'remove') nova = atual.filter((v) => !lista!.includes(v));
          else if (acao === 'except') nova = todas.filter((v) => !lista!.includes(v));
          else nova = lista;
          if (nova && nova.length === 4094) nova = null;
          p.permitidas = nova;
          g.naoSalvo = true;
          return { eventos: [eventoPorta(g)] };
        });
      }
      return nada([L('% Este laboratório não mexe nisso.', 'aviso')]);
    }
    throw new ErroIOS('invalido', toks[0].i);
  }
  return nada();
}

function mostrar(r0: Rede, d0: Dispositivo, toks: Token[], fimDaLinha: number, nada: (s?: LinhaSaida[], e?: EventoLab[]) => ResultadoSw, modo: string): ResultadoSw {
  const id = d0.id;
  const g = d0.gerenciavel!;
  const ver = (alvo: string): EventoLab => ({ tipo: 'switch-ver', disp: id, alvo });
  const o = palavra(toks, 1, ['vlan', 'interfaces', 'running-config', 'startup-config', 'mac', 'mac-address-table', 'ip', 'logging', 'version', 'clock'], fimDaLinha);
  if ((o === 'running-config' || o === 'startup-config') && modo === 'usuario') throw new ErroIOS('invalido', toks[1].i);
  switch (o) {
    case 'vlan':
      if (toks[2]) palavra(toks, 2, ['brief', 'id', 'name', 'summary'], fimDaLinha);
      return nada(showVlanBrief(g), [ver('vlans')]);
    case 'interfaces': {
      if (!toks[2]) return nada(showStatus(r0, d0), [ver('status')]);
      if (/^[a-z]+\d/i.test(toks[2].t) || (/^g/i.test(toks[2].t) && toks[3] && /^\d+\/\d+$/.test(toks[3].t))) {
        const { n, usados } = lerInterface(g, toks, 2, fimDaLinha);
        const p = g.portas.find((x) => x.n === n)!;
        const resto = toks[2 + usados];
        if (resto) palavra(toks, 2 + usados, ['switchport', 'status', 'trunk'], fimDaLinha);
        return nada(showSwitchport(r0, d0, p), [ver('switchport')]);
      }
      const sub = palavra(toks, 2, ['status', 'trunk', 'switchport', 'description', 'gigabitethernet'], fimDaLinha);
      if (sub === 'trunk') return nada(showTrunk(r0, d0), [ver('trunk')]);
      if (sub === 'gigabitethernet') {
        const { n } = lerInterface(g, toks, 2, fimDaLinha);
        return nada(showSwitchport(r0, d0, g.portas.find((x) => x.n === n)!), [ver('switchport')]);
      }
      if (sub === 'switchport') return nada(g.portas.flatMap((p) => [...showSwitchport(r0, d0, p), L('')]), [ver('switchport')]);
      return nada(showStatus(r0, d0), [ver('status')]);
    }
    case 'running-config':
    case 'startup-config': {
      if (o === 'startup-config' && g.naoSalvo) return nada([L('% A startup-config é a última configuração salva; a que está em uso (running) tem mudanças que ainda não foram salvas.', 'aviso'), ...runningConfig(d0).slice(2)]);
      if (toks[2]) {
        palavra(toks, 2, ['interface'], fimDaLinha);
        const { n } = lerInterface(g, toks, 3, fimDaLinha);
        return nada(runningConfig(d0, n), [ver('run')]);
      }
      return nada(runningConfig(d0), [ver('run')]);
    }
    case 'mac':
    case 'mac-address-table': {
      if (o === 'mac') palavra(toks, 2, ['address-table'], fimDaLinha);
      const resto = toks[o === 'mac' ? 3 : 2];
      const dinamico = !!resto && palavra(toks, o === 'mac' ? 3 : 2, ['dynamic', 'static', 'address', 'interface', 'vlan'], fimDaLinha) === 'dynamic';
      return nada(showMac(r0, d0, dinamico), [ver('mac')]);
    }
    case 'ip':
      palavra(toks, 2, ['interface'], fimDaLinha);
      if (toks[3]) palavra(toks, 3, ['brief'], fimDaLinha);
      return nada(showIpBrief(r0, d0));
    case 'logging':
      return nada(showLogging(g));
    case 'clock':
      return nada([L(`*${hora(g.relogio)}.214 BRT Tue Dec 15 2026`)]);
    case 'version':
      return nada([
        L(`${g.marca} ${g.modelo} Software, Version ${g.firmware}`),
        L('Copyright (c) Atlas Networks (equipamento fictício do Infra Atlas)'),
        L(''),
        L(`${d0.nome} uptime is 41 days, 3 hours, 12 minutes`),
        L('System returned to ROM by power-on'),
        L(''),
        L(`Model number                    : ${g.modelo}`),
        L(`Base ethernet MAC Address       : ${d0.mac.toUpperCase()}`),
        L(`Number of Gigabit Ethernet ports: ${g.portas.length}`),
        L('PoE budget                      : 65 W'),
      ]);
  }
  return nada();
}
