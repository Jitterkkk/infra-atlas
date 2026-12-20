/*
 * O simulador: quem está ligado em quem, quem pega IP do DHCP, por onde um
 * pacote passa, se o NAT deixa a resposta voltar, quem responde o DNS e se o
 * usuário tem permissão na pasta. Não é um simulador completo de rede: é o
 * suficiente para os laboratórios se comportarem como uma rede de escritório.
 */
import { ehIP, ehPrivado, ipPublicoDoNome, lerCidr, mesmaRede, noIntervalo, paraNumero, paraIP, redeDe } from './ip';
import type { Cabo, Dispositivo, EtapaAnimacao, EventoLab, NivelNtfs, NivelPermissao, Pasta, PortaSwitch, Rede, Roteador } from './tipos';

export const clonar = (r: Rede): Rede => structuredClone(r);

export function disp(r: Rede, id: string): Dispositivo {
  const d = r.dispositivos.find((x) => x.id === id);
  if (!d) throw new Error(`dispositivo ${id} não existe`);
  return d;
}

/** O provedor: gateway e DHCP da WAN do roteador. */
export const PROVEDOR = { gateway: '203.0.113.1', ipCliente: '203.0.113.2', prefixo: 30, dns: ['8.8.8.8', '1.1.1.1'] };

// a ONU/modem em modo bridge também só repassa: quem fala com o provedor é o roteador.
// Sem luz na fibra (conector solto, LED LOS), a ONU não repassa nada.
const transparente = (d: Dispositivo) => d.tipo === 'switch' || d.tipo === 'ap' || d.tipo === 'patch' || (d.tipo === 'modem' && !semLuz(d));

/** ONU com o conector óptico solto: não chega luz (LOS). */
export const semLuz = (d: Dispositivo) => d.onu?.conector === 'solto';

/** Porta física → interface lógica (LAN1 vira LAN quando as portas estão em ponte). */
export function interfaceLogica(rt: Roteador, porta: string): string {
  return rt.ponte?.portas.includes(porta) ? rt.ponte.nome : porta;
}

/* ============ Camada 2: cabos, switches e VLANs ============ */

/** Um ponto da rede: um equipamento, uma interface do roteador ("rt:ether2", "rt:vlan30") ou a interface de gerência do switch ("sw:Vlan10"). */
type Ponto = string;

/**
 * Nó da busca na camada 2: um ponto, ou um switch por dentro. No switch gerenciável o
 * quadro está numa VLAN ("sw#v30"); no switch comum ele passa como veio ("sw@u" sem tag, "sw@30" com tag).
 */
type No = string;

const idDoPonto = (p: string) => p.split(/[:#@]/)[0];

/** "Gi0/6" ou "GigabitEthernet0/6" → 6. */
export function numeroDaPorta(porta?: string): number | undefined {
  const m = /(\d+)$/.exec(porta ?? '');
  return m ? Number(m[1]) : undefined;
}

export const nomePorta = (n: number) => `Gi0/${n}`;

/** A porta deixa passar esta VLAN? (access: só a dela; trunk: as permitidas) */
export function permiteVlan(p: PortaSwitch, v: number): boolean {
  if (p.modo !== 'trunk') return p.acesso === v;
  return p.permitidas === null || p.permitidas.includes(v);
}

/** A ponte do roteador doméstico (LAN1–4 + Wi-Fi) é um switch dentro dele: o pacote atravessa. */
function ehPonte(r: Rede, p: No): boolean {
  const i = p.indexOf(':');
  if (i < 0) return false;
  return disp(r, p.slice(0, i)).roteador?.ponte?.nome === p.slice(i + 1);
}

const emTransito = (r: Rede, no: No) => no.includes('#') || no.includes('@') || ehPonte(r, no);

/** Por onde um nó manda quadros: equipamento, porta (física, ou interface lógica do roteador) e a tag 802.1Q. */
function saidasDe(r: Rede, no: No): { id: string; porta?: string; tag: number | null }[] {
  const id = idDoPonto(no);
  const resto = no.slice(id.length + 1);
  const d = disp(r, id);
  if (no[id.length] === '#') {
    const v = Number(resto.slice(1));
    return d.gerenciavel!.portas.filter((p) => !p.desligada && permiteVlan(p, v)).map((p) => ({ id, porta: nomePorta(p.n), tag: p.modo === 'trunk' && p.nativa !== v ? v : null }));
  }
  if (no[id.length] === '@') return [{ id, tag: resto === 'u' ? null : Number(resto) }];
  if (no[id.length] === ':') {
    if (d.gerenciavel) return [];
    const vl = d.roteador?.vlans?.find((x) => x.nome === resto);
    if (vl) return [{ id, porta: vl.interface, tag: vl.vlanId }];
    return [{ id, porta: resto, tag: null }];
  }
  return [{ id, tag: null }];
}

/** Cabos ligados nas duas pontas, saindo por esta porta. */
function cabosDaSaida(r: Rede, id: string, porta?: string): { id: string; porta?: string; cabo: Cabo }[] {
  const d = disp(r, id);
  const bate = (p?: string) => {
    if (!porta) return true;
    if (!p) return false;
    if (d.roteador) return interfaceLogica(d.roteador, p) === porta;
    if (d.gerenciavel) return numeroDaPorta(p) === numeroDaPorta(porta);
    return p === porta;
  };
  const saida: { id: string; porta?: string; cabo: Cabo }[] = [];
  for (const c of r.cabos) {
    if (!c.conectado) continue;
    if (c.a === id && bate(c.portaA)) saida.push({ id: c.b, porta: c.portaB, cabo: c });
    else if (c.b === id && bate(c.portaB)) saida.push({ id: c.a, porta: c.portaA, cabo: c });
  }
  return saida;
}

/** O quadro chega numa porta com (ou sem) tag: em que nó ele entra, ou null se é descartado. */
function entrada(r: Rede, id: string, porta: string | undefined, tag: number | null): No | null {
  const d = disp(r, id);
  if (d.gerenciavel) {
    const p = d.gerenciavel.portas.find((x) => x.n === numeroDaPorta(porta));
    if (!p || p.desligada || !d.ligado) return null;
    // porta access descarta quadro com tag; no trunk, quadro sem tag é da VLAN nativa
    const v = p.modo !== 'trunk' ? (tag === null ? p.acesso : null) : (tag ?? p.nativa);
    // VLAN apagada (ou que nunca foi criada) não encaminha: a porta fica "inativa"
    if (v === null || !permiteVlan(p, v) || !d.gerenciavel.vlans.some((x) => x.id === v)) return null;
    return `${id}#v${v}`;
  }
  if (transparente(d)) return `${id}@${tag ?? 'u'}`;
  if (d.roteador) {
    if (!porta) return tag === null ? id : null;
    const fisica = interfaceLogica(d.roteador, porta);
    if (tag === null) return `${id}:${fisica}`;
    const vl = d.roteador.vlans?.find((x) => x.vlanId === tag && x.interface === fisica);
    return vl ? `${id}:${vl.nome}` : null;
  }
  return tag === null ? id : null;
}

function vizinhos(r: Rede, no: No): No[] {
  const id = idDoPonto(no);
  const g = disp(r, id).gerenciavel;
  const out: No[] = [];
  if (g) {
    // a interface de gerência (SVI) fica dentro do switch, na VLAN dela
    if (no.includes(':')) return [`${id}#v${g.gerencia}`];
    if (no === `${id}#v${g.gerencia}`) out.push(`${id}:Vlan${g.gerencia}`);
  }
  for (const s of saidasDe(r, no)) {
    for (const c of cabosDaSaida(r, s.id, s.porta)) {
      const n = entrada(r, c.id, c.porta, s.tag);
      if (n) out.push(n);
    }
  }
  return out;
}

/** Caminho físico (ids) entre dois pontos passando só por switches. */
function caminhoL2(r: Rede, de: Ponto, para: Ponto): string[] | null {
  if (de === para) return [idDoPonto(de)];
  const anterior = new Map<No, No>([[de, de]]);
  const fila: No[] = [de];
  while (fila.length) {
    const atual = fila.shift()!;
    if (atual !== de && !emTransito(r, atual)) continue;
    for (const outro of vizinhos(r, atual)) {
      if (anterior.has(outro)) continue;
      anterior.set(outro, atual);
      if (outro === para) {
        const lista = [outro];
        let x = outro;
        while (x !== de) {
          x = anterior.get(x)!;
          lista.unshift(x);
        }
        // o switch por dentro e a gerência dele são o mesmo equipamento no desenho
        return lista.map(idDoPonto).filter((v, i, a) => i === 0 || a[i - 1] !== v);
      }
      fila.push(outro);
    }
  }
  return null;
}

/** Todos os pontos (fora os switches) que se enxergam por cabo e switch, na mesma VLAN. */
function segmento(r: Rede, de: Ponto): Ponto[] {
  const vistos = new Set<No>([de]);
  const fila: No[] = [de];
  const pontos: Ponto[] = [];
  while (fila.length) {
    const atual = fila.shift()!;
    for (const outro of vizinhos(r, atual)) {
      if (vistos.has(outro)) continue;
      vistos.add(outro);
      // o roteador responde pelo IP dele e, pela ponte, deixa ver os outros aparelhos da LAN
      if (!outro.includes('#') && !outro.includes('@')) pontos.push(outro);
      if (emTransito(r, outro)) fila.push(outro);
    }
  }
  return pontos;
}

/** De onde sai o pacote de um equipamento: o switch gerenciável fala pela interface de gerência. */
function pontoDeOrigem(r: Rede, id: string): Ponto {
  const g = disp(r, id).gerenciavel;
  return g ? `${id}:Vlan${g.gerencia}` : id;
}

/** A placa de rede do equipamento tem link (cabo ligado em algo)? Com `porta`, olha aquela porta física. */
export function temLink(r: Rede, id: string, porta?: string): boolean {
  if (!porta) return r.cabos.some((c) => c.conectado && (c.a === id || c.b === id));
  return r.cabos.some((c) => c.conectado && ((c.a === id && c.portaA === porta) || (c.b === id && c.portaB === porta)));
}

/** Caminho físico entre um equipamento (ou uma interface do roteador) e outro, para animar. */
export function caminhoFisico(r: Rede, deId: string, interfaceDe: string | undefined, paraId: string): string[] {
  return caminhoL2(r, interfaceDe ? `${deId}:${interfaceDe}` : deId, paraId) ?? [deId, paraId];
}

/** O equipamento "internet" e como o provedor entrega o link. */
export function provedorDaRede(r: Rede): { modo: 'dhcp' | 'pppoe' | 'fixo'; usuario?: string; plano?: string } {
  return r.dispositivos.find((d) => d.tipo === 'internet')?.provedor ?? { modo: 'dhcp' };
}

/** Porta do switch onde o equipamento está, para o desenho das portas. */
export function portasDoSwitch(r: Rede, swId: string): { porta: number; disp?: string; link: boolean }[] {
  const ligados = r.cabos.filter((c) => c.a === swId || c.b === swId);
  const g = disp(r, swId).gerenciavel;
  if (g) {
    return g.portas.map((p) => {
      const c = ligados.find((x) => numeroDaPorta(x.a === swId ? x.portaA : x.portaB) === p.n);
      if (!c) return { porta: p.n, link: false };
      const outro = c.a === swId ? c.b : c.a;
      const d = disp(r, outro);
      return { porta: p.n, disp: outro, link: c.conectado && !p.desligada && (d.ligado || transparente(d)) };
    });
  }
  return Array.from({ length: 8 }, (_, i) => {
    const c = ligados[i];
    if (!c) return { porta: i + 1, link: false };
    const outro = c.a === swId ? c.b : c.a;
    const d = disp(r, outro);
    return { porta: i + 1, disp: outro, link: c.conectado && (d.ligado || transparente(d)) };
  });
}

/* ============ Quem tem qual IP ============ */

export function enderecosDoRoteador(rt: Roteador, porta?: string) {
  return rt.enderecos.filter((e) => !porta || e.interface === porta);
}

/** IPs que um ponto atende (vários, no caso de uma porta de roteador). */
function ipsDoPonto(r: Rede, p: Ponto): { ip: string; prefixo: number }[] {
  const [id, porta] = p.split(':');
  const d = disp(r, id);
  if (!d.ligado) return [];
  if (d.gerenciavel) return porta && d.ip?.ip && d.ip.prefixo !== undefined ? [{ ip: d.ip.ip, prefixo: d.ip.prefixo }] : [];
  if (d.roteador) return enderecosDoRoteador(d.roteador, porta).map((e) => ({ ip: e.ip, prefixo: e.prefixo }));
  if (d.tipo === 'internet') return [{ ip: PROVEDOR.gateway, prefixo: PROVEDOR.prefixo }];
  if (d.ip?.ip && d.ip.prefixo !== undefined) return [{ ip: d.ip.ip, prefixo: d.ip.prefixo }];
  return [];
}

function donoNoSegmento(r: Rede, de: Ponto, ip: string): Ponto | null {
  for (const p of segmento(r, de)) if (ipsDoPonto(r, p).some((x) => x.ip === ip)) return p;
  return null;
}

/** Quem tem este IP na rede inteira (para mostrar nomes e testar portas). */
export function donoDoIP(r: Rede, ip: string): Dispositivo | undefined {
  return r.dispositivos.find((d) => {
    if (!d.ligado) return false;
    if (d.roteador) return d.roteador.enderecos.some((e) => e.ip === ip);
    if (d.tipo === 'internet') return !ehPrivado(ip);
    return d.ip?.ip === ip;
  });
}

/* ============ DHCP ============ */

interface OfertaDhcp {
  rt: Dispositivo;
  porta: string;
  ip: string;
  prefixo: number;
  gateway?: string;
  dns: string[];
}

function servidorDhcp(r: Rede, hostId: string): { rt: Dispositivo; porta: string; ofertar: (mac: string, host: string) => OfertaDhcp | null } | null {
  for (const p of segmento(r, hostId)) {
    const [id, porta] = p.split(':');
    const rt = disp(r, id);
    if (!rt.roteador || !rt.ligado || !porta) continue;
    const cfg = rt.roteador;
    const srv = cfg.dhcpServidores.find((s) => s.interface === porta && !s.desativado);
    if (!srv) continue;
    const pool = cfg.pools.find((x) => x.nome === srv.pool);
    if (!pool) continue;
    const endereco = cfg.enderecos.find((e) => e.interface === porta && mesmaRede(e.ip, pool.inicio, e.prefixo));
    if (!endereco) continue;
    const net = cfg.dhcpRedes.find((n) => redeDe(pool.inicio, n.prefixo) === n.ip);
    if (!net) continue;
    return {
      rt,
      porta,
      ofertar(mac, host) {
        const reserva = cfg.reservas?.find((x) => x.mac.toLowerCase() === mac.toLowerCase());
        if (reserva) {
          cfg.leases = [...cfg.leases.filter((l) => l.mac !== mac && l.ip !== reserva.ip), { ip: reserva.ip, mac, host }];
        }
        const existente = cfg.leases.find((l) => l.mac === mac);
        let ip = existente?.ip;
        if (!ip) {
          const ocupados = new Set([
            ...cfg.leases.map((l) => l.ip),
            ...segmento(r, p).flatMap((x) => ipsDoPonto(r, x).map((y) => y.ip)),
            ...cfg.enderecos.map((e) => e.ip),
          ]);
          for (let n = paraNumero(pool.inicio); n <= paraNumero(pool.fim); n++) {
            if (!ocupados.has(paraIP(n))) {
              ip = paraIP(n);
              break;
            }
          }
          if (!ip) return null;
          cfg.leases.push({ ip, mac, host });
        }
        const dns = net.dns?.length ? net.dns : [...cfg.dns.servidores];
        return { rt, porta, ip, prefixo: net.prefixo, gateway: net.gateway, dns };
      },
    };
  }
  return null;
}

/** Broadcast: do host para todos os outros pontos do segmento. */
function rotasBroadcast(r: Rede, de: Ponto, rotulo: string): EtapaAnimacao['rotas'] {
  return segmento(r, de)
    .map((p) => caminhoL2(r, de, p))
    .filter((c): c is string[] => !!c && c.length > 1)
    .map((caminho) => ({ caminho, tipo: 'broadcast' as const, rotulo }));
}

/** Pede IP ao DHCP (DORA). Muda o host dentro de `r`. */
export function renovarDhcp(r: Rede, hostId: string): { ok: boolean; animacao: EtapaAnimacao[] } {
  const d = disp(r, hostId);
  if (!d.ip || d.ip.modo !== 'dhcp' || !d.ligado) return { ok: false, animacao: [] };
  if (!temLink(r, hostId)) {
    d.ip = { modo: 'dhcp', dns: [] };
    return { ok: false, animacao: [] };
  }
  const descoberta: EtapaAnimacao = { rotas: rotasBroadcast(r, hostId, 'DHCP Discover') };
  // na tempestade de broadcast o Discover se perde no meio do tráfego: ninguém oferece IP
  const srv = naTempestade(r, hostId) ? null : servidorDhcp(r, hostId);
  const oferta = srv?.ofertar(d.mac, d.nome);
  if (!srv || !oferta) {
    const n = parseInt(d.mac.replace(/[^0-9a-f]/gi, '').slice(-4), 16) || 4242;
    d.ip = { modo: 'dhcp', ip: `169.254.${(n % 250) + 1}.${((n >> 3) % 250) + 2}`, prefixo: 16, dns: [], apipa: true };
    return { ok: false, animacao: descoberta.rotas.length ? [descoberta] : [] };
  }
  const ida = caminhoL2(r, hostId, `${srv.rt.id}:${srv.porta}`) ?? [hostId, srv.rt.id];
  const volta = [...ida].reverse();
  d.ip = { modo: 'dhcp', ip: oferta.ip, prefixo: oferta.prefixo, gateway: oferta.gateway, dns: oferta.dns };
  return {
    ok: true,
    animacao: [
      descoberta,
      { rotas: [{ caminho: volta, tipo: 'resposta', rotulo: `Offer: ${oferta.ip}` }] },
      { rotas: rotasBroadcast(r, hostId, 'DHCP Request') },
      { rotas: [{ caminho: volta, tipo: 'resposta', rotulo: 'Ack' }] },
    ],
  };
}

const alcancaProvedor = (r: Rede, rt: Dispositivo, iface: string) => segmento(r, `${rt.id}:${iface}`).some((p) => disp(r, idDoPonto(p)).tipo === 'internet');

/** WAN do roteador: IP do provedor por DHCP ou por PPPoE (usuário e senha do contrato). */
function atualizarWan(r: Rede, rt: Dispositivo) {
  const cfg = rt.roteador!;
  const prov = provedorDaRede(r);
  cfg.enderecos = cfg.enderecos.filter((e) => !e.dinamico);
  cfg.rotas = cfg.rotas.filter((x) => !x.dinamica);
  const pegar = (iface: string) => {
    cfg.enderecos.push({ ip: PROVEDOR.ipCliente, prefixo: PROVEDOR.prefixo, interface: iface, dinamico: true });
    cfg.rotas.push({ destino: '0.0.0.0/0', gateway: PROVEDOR.gateway, dinamica: true });
  };
  for (const c of cfg.dhcpClientes) {
    if (c.desativado || prov.modo !== 'dhcp' || !alcancaProvedor(r, rt, c.interface)) continue;
    pegar(c.interface);
  }
  if (cfg.pppoe) {
    const p = cfg.pppoe;
    const certo = p.temSenha && !!prov.usuario && p.usuario.trim().toLowerCase() === prov.usuario.toLowerCase();
    if (!alcancaProvedor(r, rt, p.interface) || prov.modo !== 'pppoe') p.status = 'sem-resposta';
    else if (!certo) p.status = 'falha-autenticacao';
    else {
      p.status = 'conectado';
      pegar(p.interface);
    }
  }
}

/** DNS que o provedor entrega (DHCP na WAN ou PPPoE conectado). */
export function usaDnsDoProvedor(cfg: Roteador): boolean {
  return cfg.dhcpClientes.some((c) => !c.desativado) || cfg.pppoe?.status === 'conectado';
}

/* ============ Wi-Fi ============ */

/** Em qual interface do roteador um aparelho entra com este SSID e senha (ou null). */
export function redeWifi(rt: Roteador, wifi?: { ssid: string; senha: string }): { iface: string; senhaErrada?: boolean } | null {
  const w = rt.web;
  if (!w || !wifi) return null;
  const confere = (senha: string, aberta: boolean) => aberta || senha === wifi.senha;
  if (w.wifi.ativo && (wifi.ssid === w.wifi.ssid2g || wifi.ssid === w.wifi.ssid5g)) {
    return confere(w.wifi.senha, w.wifi.seguranca === 'aberta') ? { iface: 'WIFI' } : { iface: 'WIFI', senhaErrada: true };
  }
  if (w.convidados.ativo && wifi.ssid === w.convidados.ssid) {
    return confere(w.convidados.senha, !w.convidados.senha) ? { iface: 'CONVIDADOS' } : { iface: 'CONVIDADOS', senhaErrada: true };
  }
  return null;
}

/** Liga ou solta as conexões sem fio conforme o SSID e a senha de cada aparelho. */
function atualizarWifi(r: Rede) {
  for (const c of r.cabos) {
    if (!c.semFio) continue;
    const a = disp(r, c.a);
    const b = disp(r, c.b);
    if (a.movel || b.movel) {
      c.conectado = a.ligado && b.ligado;
      continue;
    }
    const [cliente, rt] = b.roteador ? [a, b] : [b, a];
    const lado = rt === b ? 'portaB' : 'portaA';
    const ok = rt.ligado && cliente.ligado && rt.roteador ? redeWifi(rt.roteador, cliente.wifi) : null;
    c.conectado = !!ok && !ok.senhaErrada;
    if (ok && !ok.senhaErrada) c[lado] = ok.iface;
  }
}

/** O DHCP que o host tem ainda vale? (servidor na rede e IP dentro da faixa). */
function ipDhcpValido(r: Rede, d: Dispositivo): boolean {
  if (!d.ip?.ip || d.ip.apipa) return false;
  const srv = servidorDhcp(r, d.id);
  if (!srv) return false;
  const cfg = srv.rt.roteador!;
  return cfg.leases.some((l) => l.mac === d.mac && l.ip === d.ip!.ip) && cfg.pools.some((p) => noIntervalo(d.ip!.ip!, p.inicio, p.fim));
}

/**
 * Depois de qualquer mudança: a WAN pega IP do provedor, e quem está em DHCP
 * sem IP válido pede de novo (é o que o Windows faz sozinho). Devolve a animação.
 */
export function recalcular(r: Rede): { animacao: EtapaAnimacao[]; eventos: EventoLab[] } {
  atualizarWifi(r);
  for (const d of r.dispositivos) if (d.roteador && d.ligado) atualizarWan(r, d);
  const animacoes: EtapaAnimacao[][] = [];
  const eventos: EventoLab[] = [];
  for (const d of r.dispositivos) {
    if (!d.ip || d.ip.modo !== 'dhcp' || !d.ligado) continue;
    if (!temLink(r, d.id)) {
      if (d.ip.ip) d.ip = { modo: 'dhcp', dns: [] };
      continue;
    }
    if (ipDhcpValido(r, d)) continue;
    const antes = d.ip.ip;
    const res = renovarDhcp(r, d.id);
    if (res.animacao.length && d.ip.ip !== antes) animacoes.push(res.animacao);
    if (d.ip.ip !== antes) eventos.push({ tipo: 'dhcp', disp: d.id, ok: res.ok, alvo: d.ip.ip });
  }
  return { animacao: juntarAnimacoes(animacoes), eventos };
}

/** Toca várias animações ao mesmo tempo (etapa 1 de todas juntas, depois a 2...). */
export function juntarAnimacoes(lista: EtapaAnimacao[][]): EtapaAnimacao[] {
  const n = Math.max(0, ...lista.map((a) => a.length));
  return Array.from({ length: n }, (_, i) => ({ rotas: lista.flatMap((a) => a[i]?.rotas ?? []) }));
}

/* ============ Roteamento: o caminho de um pacote ============ */

export type ErroRastreio = 'falha-geral' | 'host-inacessivel' | 'rede-inacessivel' | 'tempo-esgotado';

export interface Rastreio {
  ok: boolean;
  /** Morreu num switch em loop (tempestade de broadcast). */
  tempestade?: boolean;
  /** Equipamentos por onde o pacote passou (até onde chegou). */
  caminho: string[];
  erro?: ErroRastreio;
  /** IP que respondeu com o erro (ex.: o gateway dizendo "rede inacessível"). */
  quemRespondeu?: string;
  /** Equipamento de destino, quando achado. */
  alvo?: string;
  /** IPs dos roteadores no caminho (para o tracert). */
  saltos: string[];
  /** Saiu para a internet? (tempo maior e TTL menor no ping). */
  internet: boolean;
  /** Quem descartou o pacote no caminho (o grupo de segurança da nuvem). */
  bloqueadoPor?: 'sg';
}

const juntar = (a: string[], b: string[]) => (a.length && b.length && a[a.length - 1] === b[0] ? [...a, ...b.slice(1)] : [...a, ...b]);

/** Para onde o roteador manda um pacote que chegou nele. */
/** O que o pacote leva: protocolo e porta (o grupo de segurança da nuvem filtra por isso). */
export interface Servico {
  protocolo: 'tcp' | 'icmp';
  porta?: number;
}

function rotear(r: Rede, rt: Dispositivo, destino: string, origemPrivada: boolean, entrada: string | undefined, base: Rastreio, servico?: Servico): Rastreio {
  const cfg = rt.roteador!;
  const ipEntrada = entrada ? cfg.enderecos.find((e) => e.interface === entrada)?.ip : undefined;
  // rede isolada (convidados): só sai para a internet, não entra nas outras redes nem no painel
  const isolada = !!entrada && !!cfg.isolar?.includes(entrada);
  const doRoteador = cfg.enderecos.find((e) => e.ip === destino);
  if (doRoteador) {
    if (isolada && doRoteador.interface !== entrada) return { ...base, ok: false, erro: 'tempo-esgotado' };
    return { ...base, ok: true, alvo: rt.id };
  }

  // rede ligada direto numa porta
  const direta = cfg.enderecos.find((e) => mesmaRede(e.ip, destino, e.prefixo));
  if (direta && isolada && direta.interface !== entrada) return { ...base, ok: false, erro: 'tempo-esgotado' };
  if (direta) {
    const dono = donoNoSegmento(r, `${rt.id}:${direta.interface}`, destino);
    if (!dono) return { ...base, ok: false, erro: 'tempo-esgotado' };
    const trecho = caminhoL2(r, `${rt.id}:${direta.interface}`, dono) ?? [];
    return { ...base, ok: true, caminho: juntar(base.caminho, trecho), alvo: idDoPonto(dono) };
  }

  // rota padrão
  const rota = cfg.rotas.find((x) => x.destino === '0.0.0.0/0');
  const saida = rota && cfg.enderecos.find((e) => mesmaRede(e.ip, rota.gateway, e.prefixo));
  const gw = saida && donoNoSegmento(r, `${rt.id}:${saida.interface}`, rota!.gateway);
  if (!rota || !saida || !gw) return { ...base, ok: false, erro: 'rede-inacessivel', quemRespondeu: ipEntrada ?? cfg.enderecos[0]?.ip };

  const trecho = caminhoL2(r, `${rt.id}:${saida.interface}`, gw) ?? [];
  const caminho = juntar(base.caminho, trecho);
  const saltos = [...base.saltos, rota.gateway];
  const provedor = disp(r, idDoPonto(gw)).tipo === 'internet';
  if (!provedor) return { ...base, caminho, saltos, ok: false, erro: 'tempo-esgotado' };
  // o provedor descarta pacote com origem particular: sem NAT, a resposta nunca volta
  const nat = cfg.nat.some((n) => n.chain === 'srcnat' && n.acao === 'masquerade' && (!n.outInterface || n.outInterface === saida.interface));
  if (origemPrivada && !nat) return { ...base, caminho, saltos, ok: false, erro: 'tempo-esgotado', internet: true };
  if (ehPrivado(destino)) return { ...base, caminho, saltos, ok: false, erro: 'tempo-esgotado', internet: true };
  // VM na nuvem: atravessa o provedor, entra pelo internet gateway e passa pelo grupo de segurança
  const vm = vmDoIpPublico(r, destino);
  if (vm) {
    const nuvem = vm.vm!.nuvem;
    const ateNuvem = juntar(caminho, [idDoPonto(gw), nuvem]);
    const fora = { ...base, caminho: ateNuvem, saltos: [...saltos, destino], ok: false, erro: 'tempo-esgotado' as const, internet: true };
    const sub = disp(r, nuvem).nuvem?.vpc.subredes.find((x) => x.id === vm.vm!.subrede);
    // sub-rede privada não tem rota para o internet gateway: o IP público não leva a lugar nenhum
    if (!vm.ligado || vm.vm!.estado !== 'executando' || !sub?.publica) return fora;
    // quem chega na VM é o IP público do escritório (o NAT do roteador trocou a origem)
    if (servico && !sgPermite(r, vm.id, saida.ip, servico)) return { ...fora, bloqueadoPor: 'sg' };
    return { ...base, caminho: [...ateNuvem, vm.id], saltos: [...saltos, destino], ok: true, alvo: vm.id, internet: true };
  }
  return { ...base, caminho, saltos: destino === rota.gateway ? saltos : [...saltos, destino], ok: true, alvo: idDoPonto(gw), internet: true };
}

/* ============ Nuvem: IP público e grupo de segurança ============ */

/** A VM que tem este IP público (o provedor faz o NAT 1:1 para o IP privado dela). */
export function vmDoIpPublico(r: Rede, ip: string): Dispositivo | undefined {
  return r.dispositivos.find((d) => d.vm?.ipPublico === ip);
}

/** A origem cabe no CIDR da regra? (0.0.0.0/0 = qualquer lugar) */
export function cidrContem(cidr: string, ip: string): boolean {
  const c = lerCidr(cidr.includes('/') ? cidr : `${cidr}/32`);
  return !!c && ehIP(ip) && mesmaRede(c.ip, ip, c.prefixo);
}

/** O grupo de segurança deixa este pacote entrar na VM? Nada liberado = bloqueado (é assim na nuvem). */
export function sgPermite(r: Rede, vmId: string, origem: string, servico: Servico): boolean {
  const vm = disp(r, vmId).vm;
  if (!vm) return true;
  const conta = disp(r, vm.nuvem).nuvem!;
  return conta.grupos
    .filter((g) => vm.grupos.includes(g.id))
    .some((g) =>
      g.regras.some((x) => x.protocolo === servico.protocolo && (servico.protocolo === 'icmp' || x.porta === servico.porta) && cidrContem(x.origem, origem)),
    );
}

/** O caminho de um pacote de `origemId` até `destino` (IP). */
/* ============ Loop de camada 2 ============ */

/**
 * Switches comuns (sem STP) presos num loop: um cabo com as duas pontas no mesmo switch,
 * ou dois caminhos entre os mesmos switches. O broadcast fica dando voltas, se multiplica
 * (tempestade de broadcast) e não sobra espaço para mais nada passar por eles.
 */
export function switchesEmLoop(r: Rede): Set<string> {
  const comum = (id: string) => {
    const d = r.dispositivos.find((x) => x.id === id);
    return !!d && d.tipo === 'switch' && !d.gerenciavel && d.ligado;
  };
  const pai = new Map<string, string>();
  for (const d of r.dispositivos) if (comum(d.id)) pai.set(d.id, d.id);
  const raiz = (x: string): string => {
    while (pai.get(x) !== x) x = pai.get(x)!;
    return x;
  };
  const fechou: string[] = [];
  for (const c of r.cabos) {
    if (!c.conectado || c.semFio || !comum(c.a) || !comum(c.b)) continue;
    const a = raiz(c.a);
    const b = raiz(c.b);
    if (a === b) fechou.push(c.a);
    else pai.set(a, b);
  }
  if (!fechou.length) return new Set();
  const presas = new Set(fechou.map(raiz));
  return new Set([...pai.keys()].filter((id) => presas.has(raiz(id))));
}

/** O equipamento alcança (por cabo e switch) algum switch em loop? */
export function naTempestade(r: Rede, id: string): boolean {
  const loop = switchesEmLoop(r);
  if (!loop.size) return false;
  const de = pontoDeOrigem(r, id);
  const vistos = new Set<No>([de]);
  const fila: No[] = [de];
  while (fila.length) {
    const atual = fila.shift()!;
    if (loop.has(idDoPonto(atual))) return true;
    if (atual !== de && !emTransito(r, atual)) continue;
    for (const outro of vizinhos(r, atual)) {
      if (vistos.has(outro)) continue;
      vistos.add(outro);
      fila.push(outro);
    }
  }
  return false;
}

/** O caminho de um pacote. Se ele passar por um switch em loop, morre ali (tempo esgotado). */
export function rastrear(r: Rede, origemId: string, destino: string, servico?: Servico): Rastreio {
  const t = rastrearSemLoop(r, origemId, destino, servico);
  const loop = switchesEmLoop(r);
  const i = t.caminho.findIndex((id) => loop.has(id));
  if (i < 0) return t;
  return { ok: false, tempestade: true, erro: 'tempo-esgotado', caminho: t.caminho.slice(0, i + 1), saltos: [], internet: false };
}

function rastrearSemLoop(r: Rede, origemId: string, destino: string, servico?: Servico): Rastreio {
  const o = disp(r, origemId);
  const base: Rastreio = { ok: false, caminho: [origemId], saltos: [], internet: false };
  if (!o.ligado) return { ...base, erro: 'falha-geral' };

  if (o.roteador) return rotear(r, o, destino, false, undefined, base, servico);

  if (!temLink(r, origemId) || !o.ip?.ip || o.ip.prefixo === undefined) return { ...base, erro: 'falha-geral' };
  const meu = o.ip.ip;
  if (destino === meu || destino === '127.0.0.1') return { ...base, ok: true, alvo: origemId };

  const de = pontoDeOrigem(r, origemId);
  if (mesmaRede(meu, destino, o.ip.prefixo)) {
    const dono = donoNoSegmento(r, de, destino);
    if (!dono) return { ...base, erro: 'host-inacessivel', quemRespondeu: meu };
    const caminho = caminhoL2(r, de, dono) ?? [origemId];
    const d = disp(r, idDoPonto(dono));
    if (d.roteador) return { ...base, ok: true, caminho, alvo: d.id };
    return { ...base, ok: true, caminho, alvo: d.id };
  }

  if (!o.ip.gateway) return { ...base, erro: 'falha-geral' };
  if (!mesmaRede(meu, o.ip.gateway, o.ip.prefixo)) return { ...base, erro: 'falha-geral' };
  const gw = donoNoSegmento(r, de, o.ip.gateway);
  if (!gw) return { ...base, erro: 'host-inacessivel', quemRespondeu: meu };
  const ate = caminhoL2(r, de, gw) ?? [origemId];
  const g = disp(r, idDoPonto(gw));
  if (!g.roteador) return { ...base, caminho: ate, erro: 'tempo-esgotado' };
  const porta = gw.split(':')[1];
  return rotear(r, g, destino, ehPrivado(meu), porta, { ...base, caminho: ate, saltos: [o.ip.gateway] }, servico);
}

/** Animação de ida e volta de um rastreio. */
export function animacaoDe(t: Rastreio, rotulo: string, rotuloVolta = 'resposta'): EtapaAnimacao[] {
  if (t.caminho.length < 2) return [];
  if (!t.ok) return [{ rotas: [{ caminho: t.caminho, tipo: 'normal', rotulo, bloqueado: true }] }];
  return [
    { rotas: [{ caminho: t.caminho, tipo: 'normal', rotulo }] },
    { rotas: [{ caminho: [...t.caminho].reverse(), tipo: 'resposta', rotulo: rotuloVolta }] },
  ];
}

/* ============ DNS ============ */

export type ErroDns = 'tempo-esgotado' | 'recusado' | 'nao-existe' | 'sem-dns';

export interface RespostaDns {
  ok: boolean;
  ip?: string;
  /** Nome completo devolvido (srv-arq01.empresa.local). */
  nome?: string;
  servidor?: string;
  nomeServidor?: string;
  erro?: ErroDns;
  autoritativa?: boolean;
  caminho: string[];
}

function nomeInterno(r: Rede, nome: string): Dispositivo | undefined {
  const n = nome.toLowerCase().replace(/\.$/, '');
  const dominio = r.dominio?.toLowerCase();
  return r.dispositivos.find((d) => {
    const curto = d.nome.toLowerCase();
    return d.ligado && d.ip?.ip && (n === curto || (dominio && n === `${curto}.${dominio}`));
  });
}

export function controladorDeDominio(r: Rede): Dispositivo | undefined {
  return r.dispositivos.find((d) => d.servidor?.ad && d.ligado);
}

/** Resolve um nome a partir de um equipamento. `netbios`: aceita nome curto de quem está na mesma rede (o ping faz isso, o nslookup não). */
export function resolver(r: Rede, origemId: string, nome: string, netbios = false, servidorForcado?: string): RespostaDns {
  if (ehIP(nome)) return { ok: true, ip: nome, nome, caminho: [] };
  const o = disp(r, origemId);
  const curto = !nome.includes('.');
  const dominio = r.dominio?.toLowerCase();
  const ehInterno = curto || (!!dominio && nome.toLowerCase().endsWith(dominio)) || nome.toLowerCase().endsWith('.local');

  const servidores = servidorForcado ? [servidorForcado] : o.roteador ? [...o.roteador.dns.servidores, ...(usaDnsDoProvedor(o.roteador) ? PROVEDOR.dns : [])] : (o.ip?.dns ?? []);
  const viaNetbios = (): RespostaDns | null => {
    if (!netbios || !curto) return null;
    const alvo = nomeInterno(r, nome);
    if (!alvo?.ip?.ip || !o.ip?.ip || o.ip.prefixo === undefined || !mesmaRede(o.ip.ip, alvo.ip.ip, o.ip.prefixo)) return null;
    const t = rastrear(r, origemId, alvo.ip.ip);
    return t.ok ? { ok: true, ip: alvo.ip.ip, nome: alvo.nome, caminho: [] } : null;
  };

  if (!servidores.length) return viaNetbios() ?? { ok: false, erro: 'sem-dns', caminho: [] };
  const servidor = servidores[0];
  const ida = rastrear(r, origemId, servidor);
  if (!ida.ok) return viaNetbios() ?? { ok: false, erro: 'tempo-esgotado', servidor, caminho: ida.caminho };

  const dono = disp(r, ida.alvo!);
  const base = { servidor, caminho: ida.caminho };

  // o próprio roteador como DNS
  if (dono.roteador) {
    const cfg = dono.roteador;
    if (dono.id !== origemId && !cfg.dns.remoto) return { ...base, ok: false, erro: 'recusado' };
    if (ehInterno) return viaNetbios() ?? { ...base, ok: false, erro: 'nao-existe' };
    const acima = [...cfg.dns.servidores, ...(usaDnsDoProvedor(cfg) ? PROVEDOR.dns : [])];
    if (!acima.length || !acima.some((s) => rastrear(r, dono.id, s).ok)) return { ...base, ok: false, erro: 'tempo-esgotado' };
    return { ...base, ok: true, ip: ipPublicoDoNome(nome), nome };
  }

  // servidor do AD com o serviço DNS rodando
  if (dono.servidor?.ad) {
    const dns = dono.servidor.servicos.find((s) => s.nome === 'DNS');
    if (dns && !dns.rodando) return { ...base, ok: false, erro: 'tempo-esgotado' };
    const nomeServidor = `${dono.nome.toLowerCase()}.${r.dominio}`;
    if (ehInterno) {
      if (dominio && nome.toLowerCase() === dominio) return { ...base, ok: true, ip: dono.ip!.ip, nome: dominio, nomeServidor, autoritativa: true };
      const alvo = nomeInterno(r, nome);
      if (!alvo?.ip?.ip || alvo.tipo === 'impressora' || alvo.tipo === 'internet') return { ...base, ok: false, erro: 'nao-existe', nomeServidor };
      return { ...base, ok: true, ip: alvo.ip.ip, nome: `${alvo.nome.toLowerCase()}.${r.dominio}`, nomeServidor, autoritativa: true };
    }
    if (!rastrear(r, dono.id, '8.8.8.8').ok) return { ...base, ok: false, erro: 'tempo-esgotado', nomeServidor };
    return { ...base, ok: true, ip: ipPublicoDoNome(nome), nome, nomeServidor };
  }

  // DNS público (8.8.8.8, 1.1.1.1)
  if (dono.tipo === 'internet') {
    if (ehInterno) return viaNetbios() ?? { ...base, ok: false, erro: 'nao-existe' };
    return { ...base, ok: true, ip: ipPublicoDoNome(nome), nome };
  }

  return viaNetbios() ?? { ...base, ok: false, erro: 'tempo-esgotado' };
}

/* ============ Portas TCP ============ */

export function portaAberta(r: Rede, alvoId: string, porta: number): boolean {
  const d = disp(r, alvoId);
  if (!d.ligado) return false;
  if (d.tipo === 'internet') return [80, 443].includes(porta);
  if (d.sistema === 'roteador-web') return [53, 80, 443].includes(porta);
  if (d.roteador) return [22, 8291].includes(porta);
  if (d.tipo === 'impressora') return [80, 443, 631, 9100].includes(porta);
  if (d.tipo === 'camera') return [80, 554].includes(porta) && !d.ip?.apipa;
  if (d.ramal) return [80, 5060].includes(porta);
  if (d.bmc || d.gerenciavel) return [22, 80, 443].includes(porta);
  if (d.vm) {
    if (d.vm.estado !== 'executando') return false;
    if (porta === 22) return d.vm.imagem !== 'windows' && !d.vm.parados.includes('ssh');
    if (porta === 3389) return d.vm.imagem === 'windows';
    if (porta === 80 || porta === 443) return d.vm.pacotes.includes('nginx') && !d.vm.parados.includes('nginx') && (porta === 80 || d.vm.pacotes.includes('certbot'));
    return false;
  }
  if (d.servidor) {
    if (porta === 3389 || porta === 5985) return true;
    if (porta === 445) return d.servidor.servicos.find((s) => s.nome === 'LanmanServer')?.rodando ?? true;
    return d.servidor.servicos.some((s) => s.porta === porta && s.rodando);
  }
  if (d.sistema === 'windows') return false;
  return false;
}

export function testarPorta(r: Rede, origemId: string, ip: string, porta: number): { rastreio: Rastreio; aberta: boolean } {
  const t = rastrear(r, origemId, ip, { protocolo: 'tcp', porta });
  return { rastreio: t, aberta: t.ok && !!t.alvo && portaAberta(r, t.alvo, porta) };
}

/* ============ Pastas compartilhadas ============ */

const NIVEL_SHARE: Record<NivelPermissao, number> = { Leitura: 1, 'Alteração': 2, 'Controle total': 3 };
const NIVEL_NTFS: Record<NivelNtfs, number> = { Leitura: 1, Modificar: 2, 'Controle total': 3 };

export const semDominio = (s: string) => s.replace(/^[^\\]+\\/, '').toLowerCase();

/** "Crachá" de quem está logado: usuário, grupos e os grupos automáticos. */
export function identidades(d: Dispositivo): Set<string> {
  const s = d.sessao;
  if (!s) return new Set(['todos']);
  return new Set([semDominio(s.usuario), ...s.grupos.map(semDominio), 'todos', 'usuários autenticados', 'usuários do domínio', 'usuários']);
}

/** Nível no compartilhamento, no NTFS e o que vale (o menor dos dois). 0 = sem acesso. */
export function niveisPara(pasta: Pasta, eu: Set<string>): { share: number; ntfs: number; efetivo: number } {
  const share = Math.max(0, ...(pasta.compartilhamento?.permissoes ?? []).filter((p) => eu.has(semDominio(p.quem))).map((p) => NIVEL_SHARE[p.nivel]));
  const ntfs = Math.max(0, ...pasta.ntfs.filter((p) => eu.has(semDominio(p.quem))).map((p) => NIVEL_NTFS[p.nivel]));
  return { share, ntfs, efetivo: Math.min(share, ntfs) };
}

/** Identidades de um usuário do AD como se ele fizesse logon agora. */
export function identidadesDoAD(login: string, grupos: string[]): Set<string> {
  return new Set([login.toLowerCase(), ...grupos.map(semDominio), 'todos', 'usuários autenticados', 'usuários do domínio', 'usuários']);
}

export function nivelEfetivo(r: Rede, pcId: string, srvId: string, pastaCaminho: string): number {
  const pasta = disp(r, srvId).servidor!.pastas.find((p) => p.caminho === pastaCaminho)!;
  return niveisPara(pasta, identidades(disp(r, pcId))).efetivo;
}

export type ErroAcesso = 'caminho' | 'nome' | 'rede' | 'compartilhamento' | 'acesso-negado';

export interface Acesso {
  ok: boolean;
  erro?: ErroAcesso;
  servidor?: string;
  pasta?: string;
  nivel: number;
  rastreio?: Rastreio;
}

/** Tenta abrir \\SERVIDOR\Pasta a partir de um PC. */
export function acessar(r: Rede, pcId: string, unc: string): Acesso {
  const m = /^\\\\([^\\]+)\\([^\\]+)\\?$/.exec(unc.trim());
  if (!m) return { ok: false, erro: 'caminho', nivel: 0 };
  const [, host, share] = m;
  const nome = resolver(r, pcId, host, true);
  if (!nome.ok || !nome.ip) return { ok: false, erro: 'nome', nivel: 0 };
  const { rastreio, aberta } = testarPorta(r, pcId, nome.ip, 445);
  if (!aberta) return { ok: false, erro: 'rede', nivel: 0, rastreio };
  const srv = disp(r, rastreio.alvo!);
  const pasta = srv.servidor?.pastas.find((p) => p.compartilhamento?.nome.toLowerCase() === share.toLowerCase());
  if (!pasta) return { ok: false, erro: 'compartilhamento', nivel: 0, servidor: srv.id, rastreio };
  const nivel = nivelEfetivo(r, pcId, srv.id, pasta.caminho);
  if (nivel < 1) return { ok: false, erro: 'acesso-negado', servidor: srv.id, pasta: pasta.caminho, nivel, rastreio };
  return { ok: true, servidor: srv.id, pasta: pasta.caminho, nivel, rastreio };
}

/** Grupos do usuário no AD (lidos no logon). */
export function gruposNoAD(r: Rede, usuario: string): string[] {
  const dc = controladorDeDominio(r);
  const u = dc?.servidor?.ad?.usuarios.find((x) => x.login.toLowerCase() === semDominio(usuario));
  return u ? [...u.grupos] : [];
}
