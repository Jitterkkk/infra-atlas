/*
 * Terminal do MikroTik (RouterOS) do laboratório: menus (/ip address, /ip dhcp-server...),
 * add / set / print / remove / enable / disable, /tool ping e /export.
 */
import { finalizar } from './acoes';
import { ehIP, lerCidr, noIntervalo, paraNumero, redeDe } from './ip';
import { animacaoDe, clonar, disp, PROVEDOR, rastrear, resolver, temLink } from './rede';
import type { Dispositivo, LinhaSaida, Rede, Resultado, Roteador } from './tipos';
import { separar } from './windows';

export interface ResultadoROS extends Resultado {
  contexto: string[];
}

type No = { [k: string]: No } | 'cmd';

const ARVORE: { [k: string]: No } = {
  system: { identity: {}, resource: {} },
  interface: { vlan: {} },
  ip: {
    address: {},
    route: {},
    dns: {},
    pool: {},
    'dhcp-server': { network: {}, lease: {} },
    'dhcp-client': {},
    firewall: { nat: {}, filter: {} },
    arp: {},
  },
  tool: { ping: 'cmd', traceroute: 'cmd' },
};

const COMANDOS = ['add', 'set', 'print', 'remove', 'enable', 'disable', 'export', 'ping', 'traceroute'];

const L = (texto: string, tipo?: LinhaSaida['tipo'], pausa?: boolean): LinhaSaida => ({ texto, tipo, ...(pausa ? { pausa } : {}) });
const col = (s: string | number, n: number) => String(s).padEnd(n);
const dica = (texto: string) => L(texto, 'dica');

export function promptRouterOS(d: Dispositivo, contexto: string[]): string {
  return `[admin@${d.roteador!.identidade}] ${contexto.length ? `/${contexto.join(' ')}` : ''}>`;
}

function noEm(caminho: string[]): No | undefined {
  let n: No = ARVORE;
  for (const p of caminho) {
    if (n === 'cmd' || !(p in n)) return undefined;
    n = n[p];
  }
  return n;
}

class ErroROS extends Error {
  dicaPt?: string;
  constructor(msg: string, dicaPt?: string) {
    super(msg);
    this.dicaPt = dicaPt;
  }
}

function lerArgs(args: string[], permitidos: string[]): { kv: Record<string, string>; soltos: string[] } {
  const kv: Record<string, string> = {};
  const soltos: string[] = [];
  for (const a of args) {
    const i = a.indexOf('=');
    if (i < 0) {
      soltos.push(a);
      continue;
    }
    const k = a.slice(0, i).toLowerCase();
    if (!permitidos.includes(k)) throw new ErroROS(`expected end of command (line 1 column ${a.length})`, `Este comando não tem o parâmetro "${k}". Os que valem aqui: ${permitidos.join(', ')}.`);
    kv[k] = a.slice(i + 1);
  }
  return { kv, soltos };
}

function exigir(kv: Record<string, string>, campo: string, exemplo: string): string {
  if (!kv[campo]) throw new ErroROS(`failure: ${campo} not specified`, `Faltou ${campo}=, por exemplo ${exemplo}`);
  return kv[campo];
}

function interfaceValida(rt: Roteador, nome: string) {
  if (!rt.interfaces.includes(nome) && !rt.vlans?.some((v) => v.nome === nome)) throw new ErroROS('input does not match any value of interface', `As portas deste roteador são: ${rt.interfaces.join(', ')}.`);
}

function ipValido(v: string, campo: string) {
  if (!ehIP(v)) throw new ErroROS(`invalid value for argument ${campo}`, `"${v}" não é um IP válido.`);
}

function indices(soltos: string[], kv: Record<string, string>, total: number): number[] {
  const bruto = (kv.numbers ?? soltos[0] ?? '').split(',').filter(Boolean);
  if (!bruto.length) throw new ErroROS('failure: no item specified', 'Diga qual item, pelo número que aparece no print. Ex.: remove 0');
  return bruto.map((x) => {
    const n = Number(x);
    if (!Number.isInteger(n) || n < 0 || n >= total) throw new ErroROS(`no such item (${x})`, 'Use o número da coluna # do print.');
    return n;
  });
}

/* ============ Prints ============ */

function printEnderecos(rt: Roteador): LinhaSaida[] {
  const out = [L('Flags: D - DYNAMIC'), L('Columns: ADDRESS, NETWORK, INTERFACE'), L(`#   ${col('ADDRESS', 19)}${col('NETWORK', 15)}INTERFACE`)];
  rt.enderecos.forEach((e, i) => out.push(L(`${col(i, 2)}${e.dinamico ? 'D ' : '  '}${col(`${e.ip}/${e.prefixo}`, 19)}${col(redeDe(e.ip, e.prefixo), 15)}${e.interface}${e.comentario ? `  ;;; ${e.comentario}` : ''}`)));
  if (!rt.enderecos.length) out.push(dica('(nenhum IP configurado ainda)'));
  return out;
}

function printRotas(r: Rede, d: Dispositivo): LinhaSaida[] {
  const rt = d.roteador!;
  const out = [L('Flags: D - DYNAMIC; A - ACTIVE; c - CONNECT, s - STATIC, d - DHCP'), L('Columns: DST-ADDRESS, GATEWAY, DISTANCE'), L(`#     ${col('DST-ADDRESS', 19)}${col('GATEWAY', 15)}DISTANCE`)];
  rt.rotas.forEach((x, i) => {
    const ativa = rt.enderecos.some((e) => redeDe(e.ip, e.prefixo) === redeDe(x.gateway, e.prefixo) && temLink(r, d.id, e.interface));
    out.push(L(`${col(x.dinamica ? '' : i, 2)}${col(`${x.dinamica ? 'D' : ''}${ativa ? 'A' : ''}${x.dinamica ? 'd' : 's'}`, 4)}${col(x.destino, 19)}${col(x.gateway, 15)}${x.dinamica ? 1 : 1}`, ativa ? undefined : 'aviso'));
  });
  rt.enderecos.forEach((e) => {
    const ativa = temLink(r, d.id, e.interface);
    out.push(L(`  ${col(`D${ativa ? 'A' : ''}c`, 4)}${col(`${redeDe(e.ip, e.prefixo)}/${e.prefixo}`, 19)}${col(e.interface, 15)}0`));
  });
  return out;
}

function printLeases(rt: Roteador): LinhaSaida[] {
  // o servidor de cada lease é o dono do pool onde o IP caiu
  const servidor = (ip: string) => {
    const pool = rt.pools.find((p) => noIntervalo(ip, p.inicio, p.fim));
    return (rt.dhcpServidores.find((s) => s.pool === pool?.nome) ?? rt.dhcpServidores[0])?.nome ?? '';
  };
  const larg = Math.max(10, ...rt.dhcpServidores.map((s) => s.nome.length + 2));
  const out = [L('Flags: D - DYNAMIC'), L('Columns: ADDRESS, MAC-ADDRESS, HOST-NAME, SERVER, STATUS'), L(`#   ${col('ADDRESS', 16)}${col('MAC-ADDRESS', 19)}${col('HOST-NAME', 14)}${col('SERVER', larg)}STATUS`)];
  rt.leases.forEach((l, i) => out.push(L(`${col(i, 2)}D ${col(l.ip, 16)}${col(l.mac.toUpperCase(), 19)}${col(l.host, 14)}${col(servidor(l.ip), larg)}bound`)));
  if (!rt.leases.length) out.push(dica('(ninguém pegou IP deste DHCP ainda)'));
  return out;
}

function exportar(rt: Roteador): LinhaSaida[] {
  const out = ['# dez/18/2026 10:00:00 by RouterOS 7.16', '# model = RB750Gr3'];
  const estaticos = rt.enderecos.filter((e) => !e.dinamico);
  if (estaticos.length) {
    out.push('/ip address');
    estaticos.forEach((e) => out.push(`add address=${e.ip}/${e.prefixo} interface=${e.interface} network=${redeDe(e.ip, e.prefixo)}${e.comentario ? ` comment="${e.comentario}"` : ''}`));
  }
  if (rt.dhcpClientes.length) {
    out.push('/ip dhcp-client');
    rt.dhcpClientes.forEach((c) => out.push(`add interface=${c.interface}${c.desativado ? ' disabled=yes' : ''}`));
  }
  if (rt.dhcpServidores.length) {
    out.push('/ip dhcp-server');
    rt.dhcpServidores.forEach((s) => out.push(`add address-pool=${s.pool} interface=${s.interface} name=${s.nome}${s.desativado ? ' disabled=yes' : ''}`));
  }
  if (rt.dhcpRedes.length) {
    out.push('/ip dhcp-server network');
    rt.dhcpRedes.forEach((n) => out.push(`add address=${n.ip}/${n.prefixo}${n.dns?.length ? ` dns-server=${n.dns.join(',')}` : ''}${n.gateway ? ` gateway=${n.gateway}` : ''}`));
  }
  if (rt.dns.servidores.length || rt.dns.remoto) {
    out.push('/ip dns', `set allow-remote-requests=${rt.dns.remoto ? 'yes' : 'no'}${rt.dns.servidores.length ? ` servers=${rt.dns.servidores.join(',')}` : ''}`);
  }
  if (rt.nat.length) {
    out.push('/ip firewall nat');
    rt.nat.forEach((n) => out.push(`add action=${n.acao} chain=${n.chain}${n.outInterface ? ` out-interface=${n.outInterface}` : ''}`));
  }
  if (rt.pools.length) {
    out.push('/ip pool');
    rt.pools.forEach((p) => out.push(`add name=${p.nome} ranges=${p.inicio}-${p.fim}`));
  }
  const rotas = rt.rotas.filter((x) => !x.dinamica);
  if (rotas.length) {
    out.push('/ip route');
    rotas.forEach((x) => out.push(`add ${x.destino === '0.0.0.0/0' ? '' : `dst-address=${x.destino} `}gateway=${x.gateway}`));
  }
  out.push('/system identity', `set name=${rt.identidade}`);
  return out.map((t) => L(t, t.startsWith('/') ? 'ok' : t.startsWith('#') ? 'dica' : undefined));
}

/* ============ Ping ============ */

function pingROS(r: Rede, d: Dispositivo, soltos: string[], kv: Record<string, string>): Resultado {
  const alvo = kv.address ?? soltos[0];
  if (!alvo) throw new ErroROS('failure: address not specified', 'Ex.: /ping 8.8.8.8');
  const n = Math.min(Math.max(Number(kv.count) || 4, 1), 6);
  let ip = alvo;
  if (!ehIP(alvo)) {
    const res = resolver(r, d.id, alvo);
    if (!res.ok || !res.ip) return finalizar(r, [L('failure: dns server failure', 'erro'), dica('O roteador não conseguiu resolver o nome: confira /ip dns e se ele tem internet.')], [{ tipo: 'ping', disp: d.id, ok: false, alvo }]);
    ip = res.ip;
  }
  const tr = rastrear(r, d.id, ip, { protocolo: 'icmp' });
  const out = [L(`  ${col('SEQ', 4)}${col('HOST', 41)}${col('SIZE', 5)}${col('TTL', 4)}${col('TIME', 11)}STATUS`)];
  for (let i = 0; i < n; i++) {
    if (tr.ok) out.push(L(`  ${col(i, 4)}${col(ip, 41)}${col(56, 5)}${col(tr.internet ? 117 : 128, 4)}${col(tr.internet ? `${13 + (i % 3)}ms` : '0ms', 11)}`, 'ok', true));
    else out.push(L(`  ${col(i, 4)}${col(ip, 41)}${col('', 5)}${col('', 4)}${col('', 11)}${tr.erro === 'rede-inacessivel' || tr.erro === 'falha-geral' ? 'no route to host' : 'timeout'}`, 'erro', true));
  }
  out.push(L(`    sent=${n} received=${tr.ok ? n : 0} packet-loss=${tr.ok ? 0 : 100}%${tr.ok ? ` min-rtt=${tr.internet ? 13 : 0}ms avg-rtt=${tr.internet ? 14 : 0}ms max-rtt=${tr.internet ? 15 : 0}ms` : ''}`));
  if (!tr.ok && tr.erro === 'rede-inacessivel') out.push(dica('Sem rota para esse destino. Para a internet, falta a rota padrão (/ip route add gateway=...).'));
  return finalizar(r, out, [{ tipo: 'ping', disp: d.id, ok: tr.ok, alvo: ip }], animacaoDe(tr, `ping ${ip}`));
}

/* ============ Comandos por menu ============ */

function executar(r0: Rede, id: string, caminho: string[], cmd: string, args: string[]): Resultado {
  const r = clonar(r0);
  const d = disp(r, id);
  const rt = d.roteador!;
  const menu = caminho.join(' ');
  const ok = (saida: LinhaSaida[] = []) => finalizar(r, saida, [{ tipo: 'ros', disp: id, texto: `${menu} ${cmd}`, ok: true }]);

  if (cmd === 'export') return ok(exportar(rt));
  if (cmd === 'ping' && (menu === '' || menu === 'tool')) {
    const { kv, soltos } = lerArgs(args, ['address', 'count', 'src-address', 'interval']);
    return pingROS(r, d, soltos, kv);
  }
  if (cmd === 'traceroute') {
    const alvo = args[0];
    if (!alvo) throw new ErroROS('failure: address not specified', 'Ex.: /tool traceroute 8.8.8.8');
    const tr = rastrear(r, id, alvo);
    const saltos = tr.ok ? (tr.saltos.length ? tr.saltos : [alvo]) : tr.saltos;
    return ok([L(`  #  ${col('ADDRESS', 17)}LOSS  SENT  LAST`), ...saltos.map((s, i) => L(`  ${col(i + 1, 3)}${col(s, 17)}0%      3  ${i * 5 + 1}ms`, undefined, true)), ...(tr.ok ? [] : [L(`  ${col(saltos.length + 1, 3)}${col('', 17)}100%    3  timeout`, 'erro')])]);
  }

  switch (menu) {
    case 'system identity':
      if (cmd === 'print') return ok([L(`  name: ${rt.identidade}`)]);
      if (cmd === 'set') {
        const { kv } = lerArgs(args, ['name']);
        rt.identidade = exigir(kv, 'name', 'name=RT-ESCRITORIO');
        return ok();
      }
      break;
    case 'system resource':
      if (cmd === 'print') return ok(['uptime: 3h12m', 'version: 7.16 (stable)', 'cpu-load: 2%', 'free-memory: 212.4MiB', 'total-memory: 256.0MiB', 'board-name: hEX', 'architecture-name: mmips'].map((x) => L(`  ${x}`)));
      break;
    case 'interface':
      if (cmd === 'print') {
        const out = [L('Flags: R - RUNNING'), L('Columns: NAME, TYPE, ACTUAL-MTU, MAC-ADDRESS'), L(`#   ${col('NAME', 8)}${col('TYPE', 7)}${col('ACTUAL-MTU', 11)}MAC-ADDRESS`)];
        rt.interfaces.forEach((n, i) => {
          const run = temLink(r, id, n);
          out.push(L(`${col(i, 2)}${run ? 'R ' : '  '}${col(n, 8)}${col('ether', 7)}${col(1500, 11)}${d.mac.toUpperCase().slice(0, 15)}${i + 1}`, run ? 'ok' : undefined));
        });
        (rt.vlans ?? []).forEach((v, k) => {
          const run = temLink(r, id, v.interface);
          const i = rt.interfaces.indexOf(v.interface);
          out.push(L(`${col(rt.interfaces.length + k, 2)}${run ? 'R ' : '  '}${col(v.nome, 8)}${col('vlan', 7)}${col(1500, 11)}${d.mac.toUpperCase().slice(0, 15)}${i + 1}`, run ? 'ok' : undefined));
        });
        return ok(out);
      }
      break;
    case 'interface vlan':
      if (cmd === 'print') {
        const out = [L('Flags: R - RUNNING'), L('Columns: NAME, MTU, ARP, VLAN-ID, INTERFACE'), L(`#   ${col('NAME', 8)}${col('MTU', 5)}${col('ARP', 9)}${col('VLAN-ID', 9)}INTERFACE`)];
        (rt.vlans ?? []).forEach((v, i) => {
          const run = temLink(r, id, v.interface);
          out.push(L(`${col(i, 2)}${run ? 'R ' : '  '}${col(v.nome, 8)}${col(1500, 5)}${col('enabled', 9)}${String(v.vlanId).padStart(7)}  ${v.interface}`, run ? 'ok' : undefined));
        });
        return ok(out);
      }
      break;
    case 'ip address':
      if (cmd === 'print') return ok(printEnderecos(rt));
      if (cmd === 'add') {
        const { kv } = lerArgs(args, ['address', 'interface', 'comment', 'network', 'disabled']);
        const cidr = lerCidr(exigir(kv, 'address', 'address=192.168.1.1/24'));
        if (!cidr) throw new ErroROS('invalid value for argument address', 'Use IP/máscara em CIDR, por exemplo 192.168.1.1/24.');
        const iface = exigir(kv, 'interface', 'interface=ether2');
        interfaceValida(rt, iface);
        if (rt.enderecos.some((e) => e.ip === cidr.ip && e.interface === iface)) throw new ErroROS('failure: already have such address');
        rt.enderecos.push({ ip: cidr.ip, prefixo: cidr.prefixo, interface: iface, comentario: kv.comment });
        return ok();
      }
      if (cmd === 'remove') {
        const idx = indices(args.filter((a) => !a.includes('=')), lerArgs(args, ['numbers']).kv, rt.enderecos.length);
        if (idx.some((i) => rt.enderecos[i].dinamico)) throw new ErroROS('failure: can not remove dynamic address', 'Esse IP veio do dhcp-client. Para tirar, remova o /ip dhcp-client.');
        rt.enderecos = rt.enderecos.filter((_, i) => !idx.includes(i));
        return ok();
      }
      break;
    case 'ip route':
      if (cmd === 'print') return ok(printRotas(r, d));
      if (cmd === 'add') {
        const { kv } = lerArgs(args, ['dst-address', 'gateway', 'comment', 'distance']);
        const gw = exigir(kv, 'gateway', `gateway=${PROVEDOR.gateway}`);
        ipValido(gw, 'gateway');
        const destino = kv['dst-address'] ?? '0.0.0.0/0';
        if (!lerCidr(destino)) throw new ErroROS('invalid value for argument dst-address', 'Ex.: dst-address=0.0.0.0/0 (a rota padrão).');
        rt.rotas.push({ destino, gateway: gw });
        return ok();
      }
      if (cmd === 'remove') {
        const estaticas = rt.rotas.filter((x) => !x.dinamica);
        const idx = indices(args.filter((a) => !a.includes('=')), lerArgs(args, ['numbers']).kv, estaticas.length);
        rt.rotas = rt.rotas.filter((x) => x.dinamica || !idx.includes(estaticas.indexOf(x)));
        return ok();
      }
      break;
    case 'ip dns':
      if (cmd === 'print') {
        const din = rt.dhcpClientes.some((c) => !c.desativado) && rt.enderecos.some((e) => e.dinamico) ? PROVEDOR.dns.join(',') : '';
        return ok([L(`                      servers: ${rt.dns.servidores.join(',')}`), L(`              dynamic-servers: ${din}`), L(`        allow-remote-requests: ${rt.dns.remoto ? 'yes' : 'no'}`)]);
      }
      if (cmd === 'set') {
        const { kv } = lerArgs(args, ['servers', 'allow-remote-requests', 'cache-size']);
        if (kv.servers !== undefined) {
          const lista = kv.servers.split(',').filter(Boolean);
          lista.forEach((s) => ipValido(s, 'servers'));
          rt.dns.servidores = lista;
        }
        if (kv['allow-remote-requests'] !== undefined) {
          if (!['yes', 'no'].includes(kv['allow-remote-requests'])) throw new ErroROS('invalid value for argument allow-remote-requests', 'Use yes ou no.');
          rt.dns.remoto = kv['allow-remote-requests'] === 'yes';
        }
        return ok();
      }
      break;
    case 'ip pool':
      if (cmd === 'print') return ok([L(`#   ${col('NAME', 12)}RANGES`), ...rt.pools.map((p, i) => L(`${col(i, 4)}${col(p.nome, 12)}${p.inicio}-${p.fim}`))]);
      if (cmd === 'add') {
        const { kv } = lerArgs(args, ['name', 'ranges', 'comment']);
        const nome = exigir(kv, 'name', 'name=pool-lan');
        const m = /^(\d+\.\d+\.\d+\.\d+)-(\d+\.\d+\.\d+\.\d+)$/.exec(exigir(kv, 'ranges', 'ranges=192.168.1.100-192.168.1.200'));
        if (!m || !ehIP(m[1]) || !ehIP(m[2]) || paraNumero(m[1]) > paraNumero(m[2])) throw new ErroROS('invalid value for argument ranges', 'Use inicio-fim, por exemplo 192.168.1.100-192.168.1.200.');
        if (rt.pools.some((p) => p.nome === nome)) throw new ErroROS('failure: pool with such name exists');
        rt.pools.push({ nome, inicio: m[1], fim: m[2] });
        return ok();
      }
      if (cmd === 'remove') {
        const idx = indices(args, {}, rt.pools.length);
        rt.pools = rt.pools.filter((_, i) => !idx.includes(i));
        return ok();
      }
      break;
    case 'ip dhcp-server network':
      if (cmd === 'print') return ok([L(`#   ${col('ADDRESS', 18)}${col('GATEWAY', 15)}DNS-SERVER`), ...rt.dhcpRedes.map((n, i) => L(`${col(i, 4)}${col(`${n.ip}/${n.prefixo}`, 18)}${col(n.gateway ?? '', 15)}${(n.dns ?? []).join(',')}`))]);
      if (cmd === 'add' || cmd === 'set') {
        const { kv, soltos } = lerArgs(args, ['address', 'gateway', 'dns-server', 'comment', 'numbers', 'netmask']);
        let alvo = cmd === 'set' ? rt.dhcpRedes[indices(soltos, kv, rt.dhcpRedes.length)[0]] : undefined;
        if (cmd === 'add') {
          const cidr = lerCidr(exigir(kv, 'address', 'address=192.168.1.0/24'));
          if (!cidr) throw new ErroROS('invalid value for argument address', 'Use a rede em CIDR, por exemplo 192.168.1.0/24.');
          alvo = { ip: redeDe(cidr.ip, cidr.prefixo), prefixo: cidr.prefixo };
          rt.dhcpRedes.push(alvo);
        }
        if (kv.gateway !== undefined) {
          ipValido(kv.gateway, 'gateway');
          alvo!.gateway = kv.gateway;
        }
        if (kv['dns-server'] !== undefined) {
          const lista = kv['dns-server'].split(',').filter(Boolean);
          lista.forEach((s) => ipValido(s, 'dns-server'));
          alvo!.dns = lista;
        }
        return ok();
      }
      if (cmd === 'remove') {
        const idx = indices(args, {}, rt.dhcpRedes.length);
        rt.dhcpRedes = rt.dhcpRedes.filter((_, i) => !idx.includes(i));
        return ok();
      }
      break;
    case 'ip dhcp-server':
      if (cmd === 'print') {
        const out = [L('Flags: X - DISABLED; I - INVALID'), L('Columns: NAME, INTERFACE, ADDRESS-POOL, LEASE-TIME'), L(`#   ${col('NAME', 12)}${col('INTERFACE', 11)}${col('ADDRESS-POOL', 14)}LEASE-TIME`)];
        rt.dhcpServidores.forEach((s, i) => {
          const invalido = !rt.pools.some((p) => p.nome === s.pool) || !rt.enderecos.some((e) => e.interface === s.interface);
          out.push(L(`${col(i, 2)}${s.desativado ? 'X ' : invalido ? 'I ' : '  '}${col(s.nome, 12)}${col(s.interface, 11)}${col(s.pool, 14)}30m`, s.desativado || invalido ? 'aviso' : undefined));
        });
        if (rt.dhcpServidores.some((s) => !rt.enderecos.some((e) => e.interface === s.interface))) out.push(dica('I (inválido): a interface do DHCP ainda não tem IP. Configure /ip address nela.'));
        return ok(out);
      }
      if (cmd === 'add') {
        const { kv } = lerArgs(args, ['name', 'interface', 'address-pool', 'lease-time', 'disabled', 'comment']);
        const iface = exigir(kv, 'interface', 'interface=ether2');
        interfaceValida(rt, iface);
        const pool = exigir(kv, 'address-pool', 'address-pool=pool-lan');
        if (!rt.pools.some((p) => p.nome === pool)) throw new ErroROS('input does not match any value of address-pool', `Crie o pool antes: /ip pool add name=${pool} ranges=...`);
        if (rt.dhcpServidores.some((s) => s.interface === iface)) throw new ErroROS('failure: interface already used by other DHCP server');
        rt.dhcpServidores.push({ nome: kv.name ?? `dhcp${rt.dhcpServidores.length + 1}`, interface: iface, pool, desativado: kv.disabled === 'yes' });
        return ok();
      }
      if (cmd === 'enable' || cmd === 'disable') {
        const alvo = args[0];
        const s = rt.dhcpServidores.find((x, i) => x.nome === alvo || String(i) === alvo);
        if (!s) throw new ErroROS(`no such item (${alvo ?? ''})`, 'Use o número ou o nome que aparece no print.');
        s.desativado = cmd === 'disable';
        return ok();
      }
      if (cmd === 'set') {
        const { kv, soltos } = lerArgs(args, ['disabled', 'interface', 'address-pool', 'name', 'lease-time', 'numbers']);
        const s = rt.dhcpServidores.find((x, i) => x.nome === (kv.numbers ?? soltos[0]) || String(i) === (kv.numbers ?? soltos[0]));
        if (!s) throw new ErroROS('no such item', 'Use o número ou o nome que aparece no print.');
        if (kv.disabled) s.desativado = kv.disabled === 'yes';
        if (kv.interface) {
          interfaceValida(rt, kv.interface);
          s.interface = kv.interface;
        }
        if (kv['address-pool']) s.pool = kv['address-pool'];
        if (kv.name) s.nome = kv.name;
        return ok();
      }
      if (cmd === 'remove') {
        const idx = indices(args, {}, rt.dhcpServidores.length);
        rt.dhcpServidores = rt.dhcpServidores.filter((_, i) => !idx.includes(i));
        return ok();
      }
      break;
    case 'ip dhcp-server lease':
      if (cmd === 'print') return ok(printLeases(rt));
      break;
    case 'ip dhcp-client':
      if (cmd === 'print') {
        const out = [L('Columns: INTERFACE, USE-PEER-DNS, ADD-DEFAULT-ROUTE, STATUS, ADDRESS'), L(`#   ${col('INTERFACE', 11)}${col('USE-PEER-DNS', 14)}${col('ADD-DEFAULT-ROUTE', 19)}${col('STATUS', 12)}ADDRESS`)];
        rt.dhcpClientes.forEach((c, i) => {
          const e = rt.enderecos.find((x) => x.dinamico && x.interface === c.interface);
          out.push(L(`${col(i, 4)}${col(c.interface, 11)}${col('yes', 14)}${col('yes', 19)}${col(c.desativado ? 'disabled' : e ? 'bound' : 'searching...', 12)}${e ? `${e.ip}/${e.prefixo}` : ''}`, e ? 'ok' : 'aviso'));
        });
        return ok(out);
      }
      if (cmd === 'add') {
        const { kv } = lerArgs(args, ['interface', 'disabled', 'use-peer-dns', 'add-default-route', 'comment']);
        const iface = exigir(kv, 'interface', 'interface=ether1');
        interfaceValida(rt, iface);
        if (rt.dhcpClientes.some((c) => c.interface === iface)) throw new ErroROS('failure: dhcp-client on this interface already exists');
        rt.dhcpClientes.push({ interface: iface, desativado: kv.disabled === 'yes' });
        return ok();
      }
      if (cmd === 'remove') {
        const idx = indices(args, {}, rt.dhcpClientes.length);
        rt.dhcpClientes = rt.dhcpClientes.filter((_, i) => !idx.includes(i));
        return ok();
      }
      break;
    case 'ip firewall nat':
      if (cmd === 'print') {
        const out = [L('Flags: X - disabled, I - invalid; D - dynamic')];
        rt.nat.forEach((n, i) => out.push(L(` ${col(i, 4)}chain=${n.chain} action=${n.acao}${n.outInterface ? ` out-interface=${n.outInterface}` : ''}`)));
        if (!rt.nat.length) out.push(dica('(nenhuma regra de NAT)'));
        return ok(out);
      }
      if (cmd === 'add') {
        const { kv } = lerArgs(args, ['chain', 'action', 'out-interface', 'src-address', 'comment', 'protocol', 'dst-port', 'to-addresses', 'to-ports', 'in-interface']);
        const chain = exigir(kv, 'chain', 'chain=srcnat');
        if (!['srcnat', 'dstnat'].includes(chain)) throw new ErroROS('input does not match any value of chain', 'Para dar internet à rede: chain=srcnat.');
        if (kv['out-interface']) interfaceValida(rt, kv['out-interface']);
        rt.nat.push({ chain, acao: kv.action ?? 'accept', outInterface: kv['out-interface'] });
        return ok(kv.action === 'masquerade' ? [] : [dica('Regra criada. Para a rede sair para a internet, a ação precisa ser action=masquerade.')]);
      }
      if (cmd === 'remove') {
        const idx = indices(args, {}, rt.nat.length);
        rt.nat = rt.nat.filter((_, i) => !idx.includes(i));
        return ok();
      }
      break;
    case 'ip firewall filter':
      if (cmd === 'print') return ok([L('Flags: X - disabled, I - invalid; D - dynamic'), dica('(o firewall não é cobrado neste laboratório)')]);
      if (cmd === 'add') return ok([dica('Regra aceita (o firewall não é cobrado neste laboratório).')]);
      break;
    case 'ip arp':
      if (cmd === 'print') {
        const out = [L('Flags: D - DYNAMIC; C - COMPLETE'), L('Columns: ADDRESS, MAC-ADDRESS, INTERFACE'), L(`#   ${col('ADDRESS', 16)}${col('MAC-ADDRESS', 19)}INTERFACE`)];
        let i = 0;
        for (const h of r.dispositivos) {
          if (!h.ip?.ip || h.ip.apipa || !h.ligado) continue;
          const e = rt.enderecos.find((x) => redeDe(x.ip, x.prefixo) === redeDe(h.ip!.ip!, x.prefixo));
          if (!e || !rastrear(r, id, h.ip.ip).ok) continue;
          out.push(L(`${col(i++, 2)}DC ${col(h.ip.ip, 16)}${col(h.mac.toUpperCase(), 19)}${e.interface}`));
        }
        return ok(out);
      }
      break;
  }
  throw new ErroROS(`bad command name ${cmd} (line 1 column ${menu.length + 2})`, comandosDoMenu(menu));
}

function comandosDoMenu(menu: string): string {
  if (!menu) return 'Entre num menu primeiro, por exemplo /ip address print. Digite ajuda para ver os comandos.';
  return `Neste menu (/${menu.replace(/ /g, ' ')}) use: print, add, remove${['ip dns', 'system identity', 'ip dhcp-server', 'ip dhcp-server network'].includes(menu) ? ', set' : ''}.`;
}

const AJUDA = [
  '/system identity set name=RT-ESCRITORIO',
  '/interface print                                   portas e link (R = cabo ligado)',
  '/ip address add address=192.168.1.1/24 interface=ether2',
  '/ip route add gateway=203.0.113.1                  rota padrão (internet)',
  '/ip dns set servers=1.1.1.1,8.8.8.8 allow-remote-requests=yes',
  '/ip pool add name=pool-lan ranges=192.168.1.100-192.168.1.200',
  '/ip dhcp-server network add address=192.168.1.0/24 gateway=192.168.1.1 dns-server=192.168.1.1',
  '/ip dhcp-server add name=dhcp-lan interface=ether2 address-pool=pool-lan',
  '/ip dhcp-client add interface=ether1               WAN por DHCP do provedor',
  '/ip firewall nat add chain=srcnat out-interface=ether1 action=masquerade',
  '/ip dhcp-server lease print                        quem pegou IP',
  '/ping 8.8.8.8      /export      print (em qualquer menu)',
];

export function executarRouterOS(r: Rede, id: string, linha: string, contexto: string[]): ResultadoROS {
  const texto = linha.trim();
  const eco = { tipo: 'comando', disp: id, texto: texto.toLowerCase() };
  if (!texto) return { ...finalizar(r), contexto };
  if (['ajuda', 'help', '?'].includes(texto.toLowerCase())) return { ...finalizar(r, [dica('Comandos que funcionam neste laboratório:'), ...AJUDA.map((x) => L(`  ${x}`))]), contexto };
  if (['cls', 'clear'].includes(texto.toLowerCase())) return { ...finalizar(r, [L('\f')]), contexto };

  let t = separar(texto);
  let caminho = [...contexto];
  if (t[0].startsWith('/')) {
    caminho = [];
    t = [...t[0].split('/').filter(Boolean), ...t.slice(1)];
  }
  let i = 0;
  while (i < t.length) {
    const tk = t[i];
    if (tk === '..') {
      caminho.pop();
      i++;
      continue;
    }
    if (tk.includes('=')) break;
    const no = noEm(caminho);
    if (no && no !== 'cmd' && tk in no && no[tk] !== 'cmd') {
      caminho.push(tk);
      i++;
      continue;
    }
    break;
  }
  if (i >= t.length) {
    if (!noEm(caminho)) return { ...finalizar(r, [L('bad command name', 'erro')]), contexto };
    return { ...finalizar(r, [], [eco]), contexto: caminho };
  }
  const cmd = t[i].toLowerCase();
  try {
    if (!COMANDOS.includes(cmd)) throw new ErroROS(`bad command name ${t[i]} (line 1 column ${texto.indexOf(t[i]) + 1})`, comandosDoMenu(caminho.join(' ')));
    const res = executar(r, id, caminho, cmd, t.slice(i + 1));
    return { ...res, eventos: [eco, ...res.eventos], contexto };
  } catch (e) {
    if (e instanceof ErroROS) return { ...finalizar(r, [L(e.message, 'erro'), ...(e.dicaPt ? [dica(e.dicaPt)] : [])], [eco, { tipo: 'ros-erro', disp: id, texto: e.message }]), contexto };
    throw e;
  }
}
