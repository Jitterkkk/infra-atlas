/*
 * Roteador doméstico (painel web), Wi-Fi do celular e o navegador.
 * Mesmo contrato das outras ações: recebe a rede, devolve uma cópia nova com
 * saída, eventos e animação. Nunca muda a rede recebida.
 */
import { finalizar } from './acoes';
import { ehIP, ehPrivado, ipPublicoDoNome, mesmaRede, paraNumero, redeDe } from './ip';
import { animacaoDe, caminhoFisico, clonar, disp, portaAberta, PROVEDOR, provedorDaRede, rastrear, redeWifi, resolver, temLink, testarPorta } from './rede';
import type { Dispositivo, EtapaAnimacao, EventoLab, Rede, Resultado, Roteador, WebRoteador } from './tipos';

const internetId = (r: Rede) => r.dispositivos.find((d) => d.tipo === 'internet')?.id;

/* ============ Traseira: cabos nas portas ============ */

/** Pluga o cabo numa porta do roteador (ou tira, com porta null). */
export function ligarNaPorta(r0: Rede, caboId: string, rtId: string, porta: string | null): Resultado {
  const r = clonar(r0);
  const c = r.cabos.find((x) => x.id === caboId)!;
  const lado = c.a === rtId ? 'portaA' : 'portaB';
  const outro = c.a === rtId ? c.b : c.a;
  const antes = statusWan(r0, rtId);
  if (porta) {
    c[lado] = porta;
    c.conectado = true;
  } else {
    c[lado] = undefined;
    c.conectado = false;
  }
  const res = finalizar(r, [], [{ tipo: 'porta', disp: outro, ok: !!porta, alvo: porta ?? undefined, texto: rtId }]);
  return comWan(res, rtId, antes);
}

/* ============ WAN: PPPoE ou DHCP ============ */

export function statusWan(r: Rede, rtId: string): string {
  const cfg = disp(r, rtId).roteador!;
  if (cfg.pppoe) return cfg.pppoe.status;
  return cfg.enderecos.some((e) => e.dinamico) ? 'conectado' : 'sem-resposta';
}

/** IP público que o roteador recebeu do provedor (ou undefined). */
export const ipWan = (cfg: Roteador) => cfg.enderecos.find((e) => e.dinamico)?.ip;

/** Se a WAN mudou de estado, conta e anima a conversa com o provedor. */
function comWan(res: Resultado, rtId: string, antes: string): Resultado {
  const rt = disp(res.rede, rtId);
  const cfg = rt.roteador!;
  const agora = statusWan(res.rede, rtId);
  if (agora === antes) return res;
  const net = internetId(res.rede);
  const caminho = net ? caminhoFisico(res.rede, rtId, 'WAN', net) : [rtId];
  const volta = [...caminho].reverse();
  const anim: EtapaAnimacao[] = [];
  if (cfg.pppoe) {
    anim.push({ rotas: [{ caminho, tipo: 'broadcast', rotulo: 'PPPoE: tem provedor aí?' }] });
    if (cfg.pppoe.status !== 'sem-resposta' && caminho.length > 1) {
      anim.push({ rotas: [{ caminho: volta, tipo: 'resposta', rotulo: 'PADO: sou o provedor' }] });
      anim.push({ rotas: [{ caminho, tipo: 'normal', rotulo: `Login: ${cfg.pppoe.usuario || '(vazio)'}` }] });
      anim.push({
        rotas: [
          cfg.pppoe.status === 'conectado'
            ? { caminho: volta, tipo: 'resposta', rotulo: `Autenticado: IP ${PROVEDOR.ipCliente}` }
            : { caminho: volta, tipo: 'erro', rotulo: 'Falha na autenticação' },
        ],
      });
    } else if (caminho.length > 1) anim[0].rotas[0].bloqueado = true;
  } else if (caminho.length > 1) {
    anim.push({ rotas: [{ caminho, tipo: 'broadcast', rotulo: 'DHCP na WAN' }] });
    if (agora === 'conectado') anim.push({ rotas: [{ caminho: volta, tipo: 'resposta', rotulo: `IP ${PROVEDOR.ipCliente}` }] });
    else anim[0].rotas[0].bloqueado = true;
  }
  const ev: EventoLab = { tipo: 'wan', disp: rtId, ok: agora === 'conectado', texto: agora };
  return { ...res, eventos: [...res.eventos, ev], animacao: [...anim, ...res.animacao] };
}

export interface ConfigWan {
  modo: WebRoteador['wan'];
  usuario?: string;
  temSenha?: boolean;
}

export function salvarInternet(r0: Rede, rtId: string, cfgWan: ConfigWan): Resultado {
  const r = clonar(r0);
  const antes = statusWan(r0, rtId);
  const cfg = disp(r, rtId).roteador!;
  cfg.web!.wan = cfgWan.modo;
  if (cfgWan.modo === 'pppoe') {
    cfg.dhcpClientes = [];
    cfg.pppoe = { interface: 'WAN', usuario: (cfgWan.usuario ?? '').trim(), temSenha: !!cfgWan.temSenha, status: 'sem-resposta' };
  } else {
    cfg.pppoe = undefined;
    cfg.dhcpClientes = cfgWan.modo === 'dhcp' ? [{ interface: 'WAN', desativado: false }] : [];
  }
  const res = finalizar(r, [], [{ tipo: 'config-roteador', disp: rtId, alvo: 'internet' }]);
  // salvar de novo com o mesmo resultado também mostra a conversa (a pessoa quer ver acontecer)
  return comWan(res, rtId, antes === statusWan(res.rede, rtId) ? '' : antes);
}

/* ============ Primeiro acesso e login ============ */

export function criarSenhaAdmin(r0: Rede, rtId: string, origem: string): Resultado {
  const r = clonar(r0);
  disp(r, rtId).roteador!.web!.senhaAdmin = true;
  return finalizar(r, [], [{ tipo: 'painel-senha', disp: rtId, alvo: origem }]);
}

export function entrarNoPainel(r0: Rede, rtId: string, origem: string): Resultado {
  return finalizar(clonar(r0), [], [{ tipo: 'painel-login', disp: rtId, alvo: origem }]);
}

export function concluirConfiguracaoRapida(r0: Rede, rtId: string): Resultado {
  const r = clonar(r0);
  disp(r, rtId).roteador!.web!.configurado = true;
  return finalizar(r, [], [{ tipo: 'config-roteador', disp: rtId, alvo: 'rapida' }]);
}

/* ============ Wi-Fi e rede de convidados ============ */

/** Quantos aparelhos estavam no Wi-Fi e caíram com a mudança. */
function quedasWifi(antes: Rede, depois: Rede): EventoLab[] {
  return antes.cabos
    .filter((c) => c.semFio && c.conectado && !depois.cabos.find((x) => x.id === c.id)?.conectado)
    .map((c) => ({ tipo: 'wifi', disp: disp(antes, c.a).roteador ? c.b : c.a, ok: false, texto: 'caiu' }));
}

export function salvarWifi(r0: Rede, rtId: string, wifi: Partial<WebRoteador['wifi']>): Resultado {
  const r = clonar(r0);
  const w = disp(r, rtId).roteador!.web!;
  w.wifi = { ...w.wifi, ...wifi };
  const res = finalizar(r, [], [{ tipo: 'config-roteador', disp: rtId, alvo: 'wifi' }]);
  return { ...res, eventos: [...res.eventos, ...quedasWifi(r0, res.rede)] };
}

export const REDE_CONVIDADOS = { ip: '192.168.10.1', prefixo: 24, inicio: '192.168.10.100', fim: '192.168.10.199' };

export function salvarConvidados(r0: Rede, rtId: string, conv: WebRoteador['convidados']): Resultado {
  const r = clonar(r0);
  const cfg = disp(r, rtId).roteador!;
  cfg.web!.convidados = conv;
  const g = REDE_CONVIDADOS;
  cfg.enderecos = cfg.enderecos.filter((e) => e.interface !== 'CONVIDADOS');
  cfg.pools = cfg.pools.filter((p) => p.nome !== 'convidados');
  cfg.dhcpRedes = cfg.dhcpRedes.filter((n) => n.ip !== redeDe(g.ip, g.prefixo));
  cfg.dhcpServidores = cfg.dhcpServidores.filter((s) => s.interface !== 'CONVIDADOS');
  cfg.isolar = [];
  if (conv.ativo) {
    cfg.enderecos.push({ ip: g.ip, prefixo: g.prefixo, interface: 'CONVIDADOS', comentario: 'Convidados' });
    cfg.pools.push({ nome: 'convidados', inicio: g.inicio, fim: g.fim });
    cfg.dhcpRedes.push({ ip: redeDe(g.ip, g.prefixo), prefixo: g.prefixo, gateway: g.ip, dns: [g.ip] });
    cfg.dhcpServidores.push({ nome: 'convidados', interface: 'CONVIDADOS', pool: 'convidados', desativado: false });
    if (!conv.acessoLocal) cfg.isolar = ['CONVIDADOS'];
  }
  const res = finalizar(r, [], [{ tipo: 'config-roteador', disp: rtId, alvo: 'convidados', ok: conv.ativo }]);
  return { ...res, eventos: [...res.eventos, ...quedasWifi(r0, res.rede)] };
}

/* ============ LAN: reserva de DHCP ============ */

const lanDe = (cfg: Roteador) => cfg.enderecos.find((e) => e.interface === (cfg.ponte?.nome ?? 'LAN'))!;

export function reservarIP(r0: Rede, rtId: string, mac: string, ip: string, host: string): Resultado & { erro?: string } {
  const r = clonar(r0);
  const cfg = disp(r, rtId).roteador!;
  const lan = lanDe(cfg);
  const macOk = /^([0-9a-f]{2}[:-]){5}[0-9a-f]{2}$/i.test(mac.trim());
  const erro = !macOk
    ? 'MAC inválido. Formato: AA:BB:CC:DD:EE:FF (copie da lista de clientes).'
    : !ehIP(ip)
      ? 'Endereço IP inválido.'
      : !mesmaRede(ip, lan.ip, lan.prefixo)
        ? `O IP precisa estar na rede do roteador (${redeDe(lan.ip, lan.prefixo)}/${lan.prefixo}).`
        : ip === lan.ip
          ? 'Esse é o IP do próprio roteador.'
          : paraNumero(ip) % 256 === 0 || paraNumero(ip) % 256 === 255
            ? 'Esse IP é o endereço da rede ou de broadcast: não serve para um aparelho.'
            : (cfg.reservas ?? []).some((x) => x.ip === ip && x.mac.toLowerCase() !== mac.trim().toLowerCase())
              ? 'Já existe uma reserva com esse IP.'
              : undefined;
  if (erro) return { ...finalizar(r), erro };
  const m = mac.trim().toLowerCase().replace(/-/g, ':');
  cfg.reservas = [...(cfg.reservas ?? []).filter((x) => x.mac.toLowerCase() !== m), { mac: m, ip, host: host.trim() || 'Reserva' }];
  return finalizar(r, [], [{ tipo: 'reserva', disp: rtId, ok: true, alvo: ip, texto: m }]);
}

export function removerReserva(r0: Rede, rtId: string, mac: string): Resultado {
  const r = clonar(r0);
  const cfg = disp(r, rtId).roteador!;
  cfg.reservas = (cfg.reservas ?? []).filter((x) => x.mac !== mac);
  return finalizar(r, [], [{ tipo: 'reserva', disp: rtId, ok: false, texto: mac }]);
}

/* ============ Redirecionamento de portas ============ */

export function adicionarEncaminhamento(r0: Rede, rtId: string, e: NonNullable<Roteador['encaminhamentos']>[number]): Resultado & { erro?: string } {
  const r = clonar(r0);
  const cfg = disp(r, rtId).roteador!;
  const lan = lanDe(cfg);
  const portaOk = (p: number) => Number.isInteger(p) && p >= 1 && p <= 65535;
  const erro = !e.nome.trim()
    ? 'Dê um nome ao serviço (ex.: Câmeras).'
    : !portaOk(e.externa) || !portaOk(e.interna)
      ? 'As portas vão de 1 a 65535.'
      : !ehIP(e.ip) || !mesmaRede(e.ip, lan.ip, lan.prefixo)
        ? `O IP interno precisa ser de um aparelho da rede local (${redeDe(lan.ip, lan.prefixo)}/${lan.prefixo}).`
        : (cfg.encaminhamentos ?? []).some((x) => x.externa === e.externa)
          ? `A porta externa ${e.externa} já está em uso em outra regra.`
          : undefined;
  if (erro) return { ...finalizar(r), erro };
  cfg.encaminhamentos = [...(cfg.encaminhamentos ?? []), { ...e, nome: e.nome.trim() }];
  return finalizar(r, [], [{ tipo: 'encaminhamento', disp: rtId, ok: true, alvo: `${e.externa}>${e.ip}:${e.interna}` }]);
}

export function removerEncaminhamento(r0: Rede, rtId: string, externa: number): Resultado {
  const r = clonar(r0);
  const cfg = disp(r, rtId).roteador!;
  cfg.encaminhamentos = (cfg.encaminhamentos ?? []).filter((x) => x.externa !== externa);
  return finalizar(r, [], [{ tipo: 'encaminhamento', disp: rtId, ok: false, alvo: String(externa) }]);
}

/* ============ Celular: entrar no Wi-Fi ============ */

/** O roteador do outro lado da ligação sem fio do aparelho. */
export function roteadorDoWifi(r: Rede, id: string): Dispositivo | undefined {
  const c = r.cabos.find((x) => x.semFio && (x.a === id || x.b === id));
  if (!c) return undefined;
  const outro = disp(r, c.a === id ? c.b : c.a);
  return outro.roteador ? outro : undefined;
}

export function conectarWifi(r0: Rede, celId: string, ssid: string, senha: string): Resultado & { ok: boolean } {
  const r = clonar(r0);
  const cel = disp(r, celId);
  const rt = roteadorDoWifi(r, celId);
  const tentativa = rt?.roteador ? redeWifi(rt.roteador, { ssid, senha }) : null;
  const caminho = rt ? [celId, rt.id] : [celId];
  if (!tentativa || tentativa.senhaErrada) {
    cel.wifi = undefined;
    const anim: EtapaAnimacao[] = rt ? [{ rotas: [{ caminho, tipo: 'normal', rotulo: `Wi-Fi "${ssid}": senha?`, bloqueado: true }] }] : [];
    return { ...finalizar(r, [], [{ tipo: 'wifi', disp: celId, ok: false, alvo: ssid, texto: 'senha' }], anim), ok: false };
  }
  cel.wifi = { ssid, senha };
  const seg = rt!.roteador!.web!.wifi.seguranca;
  const anim: EtapaAnimacao[] = [
    { rotas: [{ caminho, tipo: 'normal', rotulo: `Wi-Fi ${seg === 'wpa3' ? 'WPA3' : seg === 'aberta' ? 'aberto' : 'WPA2'}: entrando` }] },
    { rotas: [{ caminho: [...caminho].reverse(), tipo: 'resposta', rotulo: 'Senha certa: conectado' }] },
  ];
  return { ...finalizar(r, [], [{ tipo: 'wifi', disp: celId, ok: true, alvo: ssid, texto: tentativa.iface }], anim), ok: true };
}

export function esquecerWifi(r0: Rede, celId: string): Resultado {
  const r = clonar(r0);
  disp(r, celId).wifi = undefined;
  return finalizar(r, [], [{ tipo: 'wifi', disp: celId, ok: false, texto: 'esquecer' }]);
}

/* ============ Navegador ============ */

export type CodigoErro = 'ERR_INTERNET_DISCONNECTED' | 'ERR_NAME_NOT_RESOLVED' | 'ERR_CONNECTION_TIMED_OUT' | 'ERR_CONNECTION_REFUSED' | 'ERR_ADDRESS_UNREACHABLE' | 'ERR_INVALID_URL';

export type Pagina =
  | { tipo: 'roteador'; rt: string }
  | { tipo: 'camera'; disp: string; externo: boolean }
  | { tipo: 'impressora'; disp: string }
  | { tipo: 'site'; host: string; ip: string }
  | { tipo: 'nuvem'; disp: string }
  | { tipo: 'web-vm'; disp: string }
  | { tipo: 'zabbix'; disp: string }
  | { tipo: 'bmc'; disp: string }
  | { tipo: 'switch'; disp: string }
  | { tipo: 'nvr'; disp: string }
  | { tipo: 'camera-ip'; disp: string }
  | { tipo: 'telefone'; disp: string }
  | { tipo: 'erp'; disp: string }
  | { tipo: 'erro'; codigo: CodigoErro; host: string };

/** "http://192.168.0.1:8080/x" → host, porta e o texto da barra de endereço. */
export function lerUrl(texto: string): { host: string; porta: number; endereco: string } | null {
  const t = texto.trim().toLowerCase();
  const m = /^(?:(https?):\/\/)?([a-z0-9.-]+)(?::(\d{1,5}))?(\/.*)?$/.exec(t);
  if (!m || !m[2] || m[2].startsWith('.') || m[2].endsWith('.')) return null;
  const host = m[2];
  if (/^[\d.]+$/.test(host) && !ehIP(host)) return null;
  if (!host.includes('.') && host !== 'localhost') return null;
  const porta = m[3] ? Number(m[3]) : m[1] === 'https' ? 443 : 80;
  if (porta < 1 || porta > 65535) return null;
  const padrao = porta === 80 || (m[1] === 'https' && porta === 443);
  return { host, porta, endereco: `${m[1] === 'https' ? 'https://' : ''}${host}${padrao ? '' : `:${porta}`}` };
}

function paginaDe(alvo: Dispositivo, externo = false): Pagina | null {
  if (alvo.sistema === 'roteador-web') return { tipo: 'roteador', rt: alvo.id };
  if (alvo.servidor?.desempenho?.erp) return { tipo: 'erp', disp: alvo.id };
  if (alvo.nvr) return { tipo: 'nvr', disp: alvo.id };
  if (alvo.cameraIp) return { tipo: 'camera-ip', disp: alvo.id };
  if (alvo.ramal) return { tipo: 'telefone', disp: alvo.id };
  if (alvo.gerenciavel) return { tipo: 'switch', disp: alvo.id };
  if (alvo.tipo === 'camera') return { tipo: 'camera', disp: alvo.id, externo };
  if (alvo.tipo === 'impressora') return { tipo: 'impressora', disp: alvo.id };
  if (alvo.vm) return { tipo: 'web-vm', disp: alvo.id };
  if (alvo.bmc) return { tipo: 'bmc', disp: alvo.id };
  return null;
}

/** De fora (4G): só chega no que o roteador redireciona. */
function navegarDeFora(r: Rede, origem: string, host: string, ip: string, porta: number): { pagina: Pagina; anim: EtapaAnimacao[] } {
  const net = internetId(r);
  const rt = r.dispositivos.find((d) => d.ligado && d.roteador && ipWan(d.roteador) === ip);
  const rotulo = `HTTP ${host}${porta === 80 ? '' : `:${porta}`}`;
  if (!rt) {
    if (ehPrivado(ip) || ip.startsWith('203.0.113.')) {
      return { pagina: { tipo: 'erro', codigo: 'ERR_CONNECTION_TIMED_OUT', host }, anim: net ? [{ rotas: [{ caminho: [origem, net], tipo: 'normal', rotulo, bloqueado: true }] }] : [] };
    }
    return { pagina: { tipo: 'site', host, ip }, anim: net ? animacaoDe({ ok: true, caminho: [origem, net], saltos: [], internet: true }, rotulo, 'Página') : [] };
  }
  const chegada = [origem, ...[...caminhoFisico(r, rt.id, 'WAN', net!)].reverse()];
  const regra = rt.roteador!.encaminhamentos?.find((e) => e.externa === porta);
  if (!regra) return { pagina: { tipo: 'erro', codigo: 'ERR_CONNECTION_TIMED_OUT', host }, anim: [{ rotas: [{ caminho: chegada, tipo: 'normal', rotulo, bloqueado: true }] }] };
  const dentro = rastrear(r, rt.id, regra.ip);
  const alvo = dentro.ok && dentro.alvo ? disp(r, dentro.alvo) : undefined;
  const caminho = [...chegada, ...dentro.caminho.slice(1)];
  if (!alvo || !portaAberta(r, alvo.id, regra.interna)) {
    return { pagina: { tipo: 'erro', codigo: 'ERR_CONNECTION_TIMED_OUT', host }, anim: [{ rotas: [{ caminho, tipo: 'normal', rotulo: `${rotulo} → ${regra.ip}:${regra.interna}`, bloqueado: true }] }] };
  }
  const pagina = paginaDe(alvo, true) ?? { tipo: 'erro', codigo: 'ERR_CONNECTION_REFUSED', host };
  return {
    pagina,
    anim: [
      { rotas: [{ caminho, tipo: 'normal', rotulo: `${rotulo} → ${regra.ip}:${regra.interna}` }] },
      { rotas: [{ caminho: [...caminho].reverse(), tipo: 'resposta', rotulo: 'Página' }] },
    ],
  };
}

export function navegar(r0: Rede, origem: string, texto: string): Resultado & { pagina: Pagina; endereco: string } {
  const r = clonar(r0);
  const o = disp(r, origem);
  const url = lerUrl(texto);
  const fim = (pagina: Pagina, endereco: string, anim: EtapaAnimacao[] = []) => {
    const ok = pagina.tipo !== 'erro';
    const ev: EventoLab = { tipo: 'navegar', disp: origem, ok, alvo: endereco.replace(/^https:\/\//, ''), texto: pagina.tipo === 'erro' ? pagina.codigo : pagina.tipo };
    return { ...finalizar(r, [], [ev], anim), pagina, endereco };
  };
  if (!url) return fim({ tipo: 'erro', codigo: 'ERR_INVALID_URL', host: texto.trim() }, texto.trim());
  const { host, porta, endereco } = url;

  if (o.movel) {
    const ip = ehIP(host) ? host : host.endsWith('.local') ? null : ipPublicoDoNome(host);
    if (!ip) return fim({ tipo: 'erro', codigo: 'ERR_NAME_NOT_RESOLVED', host }, endereco);
    const { pagina, anim } = navegarDeFora(r, origem, host, ip, porta);
    return fim(pagina, endereco, anim);
  }

  if (!o.ligado || !temLink(r, origem) || !o.ip?.ip || o.ip.apipa) return fim({ tipo: 'erro', codigo: 'ERR_INTERNET_DISCONNECTED', host }, endereco);

  let ip = host;
  const anim: EtapaAnimacao[] = [];
  if (!ehIP(host)) {
    const dns = resolver(r, origem, host);
    if (dns.caminho.length > 1) {
      anim.push(
        dns.ok
          ? { rotas: [{ caminho: dns.caminho, tipo: 'normal', rotulo: `DNS: quem é ${host}?` }] }
          : { rotas: [{ caminho: dns.caminho, tipo: 'normal', rotulo: `DNS: quem é ${host}?`, bloqueado: true }] },
      );
      if (dns.ok) anim.push({ rotas: [{ caminho: [...dns.caminho].reverse(), tipo: 'resposta', rotulo: dns.ip! }] });
    }
    if (!dns.ok || !dns.ip) return fim({ tipo: 'erro', codigo: 'ERR_NAME_NOT_RESOLVED', host }, endereco, anim);
    ip = dns.ip;
  }

  const { rastreio, aberta } = testarPorta(r, origem, ip, porta);
  const rotulo = `HTTP ${host}${porta === 80 || porta === 443 ? '' : `:${porta}`}`;
  anim.push(...animacaoDe(rastreio, rotulo, 'Página'));
  if (!rastreio.ok) return fim({ tipo: 'erro', codigo: rastreio.erro === 'host-inacessivel' ? 'ERR_ADDRESS_UNREACHABLE' : 'ERR_CONNECTION_TIMED_OUT', host }, endereco, anim);
  const alvo = disp(r, rastreio.alvo!);
  if (alvo.tipo === 'internet') {
    // o console do provedor de nuvem é um site como outro qualquer
    const conta = r.dispositivos.find((x) => x.nuvem?.console === host);
    if (conta && aberta) return fim({ tipo: 'nuvem', disp: conta.id }, endereco.startsWith('https://') ? endereco : `https://${endereco}`, anim);
    // o frontend do Zabbix da empresa de suporte também
    const zbx = r.dispositivos.find((x) => x.zabbix?.url === host);
    if (zbx && aberta) return fim({ tipo: 'zabbix', disp: zbx.id }, endereco.startsWith('https://') ? endereco : `https://${endereco}`, anim);
    return fim(aberta ? { tipo: 'site', host, ip } : { tipo: 'erro', codigo: 'ERR_CONNECTION_REFUSED', host }, endereco, anim);
  }
  const pagina = aberta ? paginaDe(alvo) : null;
  return fim(pagina ?? { tipo: 'erro', codigo: 'ERR_CONNECTION_REFUSED', host }, endereco, anim);
}

/** O provedor (para a tela de contrato). */
export { provedorDaRede };

/** Aplica várias ações em sequência, juntando eventos e animações (ex.: o "Salvar" da configuração rápida). */
export function encadear(r0: Rede, passos: ((r: Rede) => Resultado)[]): Resultado {
  let rede = r0;
  const saida: Resultado['saida'] = [];
  const eventos: EventoLab[] = [];
  const animacao: EtapaAnimacao[] = [];
  for (const p of passos) {
    const x = p(rede);
    rede = x.rede;
    saida.push(...x.saida);
    eventos.push(...x.eventos);
    animacao.push(...x.animacao);
  }
  return { rede, saida, eventos, animacao };
}

/** Aparelhos que pegaram IP do roteador e estão online agora (a "lista de clientes" do painel). */
export function clientesDoRoteador(r: Rede, rtId: string): { disp: Dispositivo; ip: string; mac: string; conexao: string }[] {
  const cfg = disp(r, rtId).roteador!;
  const out: { disp: Dispositivo; ip: string; mac: string; conexao: string }[] = [];
  for (const l of cfg.leases) {
    const d = r.dispositivos.find((x) => x.mac === l.mac);
    if (!d || !d.ligado || d.ip?.ip !== l.ip) continue;
    const c = r.cabos.find((x) => x.conectado && (x.a === d.id || x.b === d.id));
    if (!c) continue;
    const porta = c.a === rtId ? c.portaA : c.b === rtId ? c.portaB : undefined;
    const conexao = c.semFio ? (porta === 'CONVIDADOS' || l.ip.startsWith('192.168.10.') ? 'Wi-Fi convidados' : 'Wi-Fi') : 'Cabo';
    out.push({ disp: d, ip: l.ip, mac: l.mac, conexao });
  }
  return out;
}
