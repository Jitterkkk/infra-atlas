/* Atalhos para montar as redes dos laboratórios sem repetir a mesma estrutura toda vez. */
import type { Cabo, ConfigIP, Contexto, Dispositivo, EventoLab, Roteador, WebRoteador } from './tipos';

let contadorMac = 0x10;
const mac = (prefixo: string) => `${prefixo}:${(contadorMac++).toString(16).padStart(2, '0')}`;

export const dhcp = (): ConfigIP => ({ modo: 'dhcp', dns: [] });
export const fixo = (ip: string, gateway: string, dns: string[] = [], prefixo = 24): ConfigIP => ({ modo: 'estatico', ip, prefixo, gateway, dns });

export function pc(id: string, nome: string, pos: [number, number], extra: Partial<Dispositivo> = {}): Dispositivo {
  return { id, tipo: 'pc', nome, pos, sistema: 'windows', ligado: true, mac: mac('3c:52:82:4a:7e'), ip: dhcp(), ...extra };
}

export function sw(id: string, nome: string, pos: [number, number]): Dispositivo {
  return { id, tipo: 'switch', nome, pos, sistema: 'nenhum', ligado: true, mac: mac('00:1b:54:0c:11') };
}

export function internet(pos: [number, number]): Dispositivo {
  return { id: 'internet', tipo: 'internet', nome: 'Internet', pos, sistema: 'nenhum', ligado: true, mac: mac('00:00:5e:00:01'), nota: 'provedor' };
}

export function roteadorVazio(): Roteador {
  return {
    identidade: 'MikroTik',
    interfaces: ['ether1', 'ether2', 'ether3', 'ether4', 'ether5'],
    enderecos: [],
    rotas: [],
    dns: { servidores: [], remoto: false },
    nat: [],
    pools: [],
    dhcpRedes: [],
    dhcpServidores: [],
    dhcpClientes: [],
    leases: [],
  };
}

/** Um MikroTik já configurado como no procedimento do Atlas (WAN ether1, LAN ether2). */
export function roteadorPronto(identidade: string, dnsDaRede: string[] = ['192.168.1.1']): Roteador {
  return {
    ...roteadorVazio(),
    identidade,
    enderecos: [
      { ip: '203.0.113.2', prefixo: 30, interface: 'ether1', comentario: 'WAN' },
      { ip: '192.168.1.1', prefixo: 24, interface: 'ether2', comentario: 'LAN' },
    ],
    rotas: [{ destino: '0.0.0.0/0', gateway: '203.0.113.1' }],
    dns: { servidores: ['1.1.1.1', '8.8.8.8'], remoto: true },
    nat: [{ chain: 'srcnat', outInterface: 'ether1', acao: 'masquerade' }],
    pools: [{ nome: 'pool-lan', inicio: '192.168.1.100', fim: '192.168.1.200' }],
    dhcpRedes: [{ ip: '192.168.1.0', prefixo: 24, gateway: '192.168.1.1', dns: dnsDaRede }],
    dhcpServidores: [{ nome: 'dhcp-lan', interface: 'ether2', pool: 'pool-lan', desativado: false }],
  };
}

export function roteador(id: string, pos: [number, number], cfg: Roteador): Dispositivo {
  return { id, tipo: 'roteador', nome: cfg.identidade, pos, sistema: 'routeros', ligado: true, mac: mac('48:8f:5a:3e:20'), roteador: cfg };
}

export function cabo(a: string, b: string, extra: Partial<Cabo> = {}): Cabo {
  return { id: `${a}-${b}`, a, b, conectado: true, ...extra };
}

/* ---- roteador doméstico (painel web), Wi-Fi e fibra ---- */

export function notebook(id: string, nome: string, pos: [number, number], extra: Partial<Dispositivo> = {}): Dispositivo {
  return pc(id, nome, pos, { tipo: 'notebook', ...extra });
}

export function celular(id: string, nome: string, pos: [number, number], extra: Partial<Dispositivo> = {}): Dispositivo {
  return { id, tipo: 'celular', nome, pos, sistema: 'celular', ligado: true, mac: mac('a4:c3:f0:85:2b'), ip: dhcp(), ...extra };
}

/** Celular fora da empresa, no 4G: chega na internet direto pela operadora. */
export function celular4g(id: string, nome: string, pos: [number, number]): Dispositivo {
  return { id, tipo: 'celular', nome, pos, sistema: 'celular', ligado: true, mac: mac('a4:c3:f0:85:2c'), movel: true, nota: '4G, fora da empresa' };
}

export function onu(id: string, pos: [number, number], extra: Partial<Dispositivo> = {}): Dispositivo {
  return { id, tipo: 'modem', nome: 'ONU-FIBRA', pos, sistema: 'nenhum', ligado: true, mac: mac('e0:67:b3:12:0a'), nota: 'modo bridge', onu: { conector: 'encaixado' }, ...extra };
}

/** Cordão de fibra entre a ONU e o provedor. */
export function fibra(a: string, b: string, extra: Partial<Cabo> = {}): Cabo {
  return cabo(a, b, { fibra: true, ...extra });
}

/** Internet por fibra com PPPoE: o roteador precisa do usuário e da senha do contrato. */
export function internetFibra(pos: [number, number], usuario: string, plano = 'Fibra 500 Mega'): Dispositivo {
  return { ...internet(pos), provedor: { modo: 'pppoe', usuario, plano } };
}

/** Senha Wi-Fi de fábrica: 8 dígitos, como a que vem impressa na etiqueta. */
const senhaDeFabrica = () => String(48_000_000 + ((contadorMac * 7919) % 51_000_000)).slice(-8);

/**
 * Roteador Wi-Fi doméstico como sai da caixa: LAN 192.168.0.1, DHCP ligado, WAN em IP dinâmico.
 * `web` e `wifi` mudam só o que for passado (a senha do Wi-Fi continua a de fábrica).
 */
export function roteadorCasa(identidade = 'ROTEADOR-WIFI', web: Partial<Omit<WebRoteador, 'wifi'>> = {}, wifi: Partial<WebRoteador['wifi']> = {}): Roteador {
  const final = (contadorMac + 0x5a1c).toString(16).toUpperCase().slice(-4);
  return {
    ...roteadorVazio(),
    identidade,
    interfaces: ['WAN', 'LAN1', 'LAN2', 'LAN3', 'LAN4', 'WIFI', 'CONVIDADOS'],
    ponte: { nome: 'LAN', portas: ['LAN1', 'LAN2', 'LAN3', 'LAN4', 'WIFI'] },
    enderecos: [{ ip: '192.168.0.1', prefixo: 24, interface: 'LAN' }],
    dns: { servidores: [], remoto: true },
    nat: [{ chain: 'srcnat', outInterface: 'WAN', acao: 'masquerade' }],
    pools: [{ nome: 'lan', inicio: '192.168.0.100', fim: '192.168.0.199' }],
    dhcpRedes: [{ ip: '192.168.0.0', prefixo: 24, gateway: '192.168.0.1', dns: ['192.168.0.1'] }],
    dhcpServidores: [{ nome: 'lan', interface: 'LAN', pool: 'lan', desativado: false }],
    dhcpClientes: [{ interface: 'WAN', desativado: false }],
    reservas: [],
    encaminhamentos: [],
    web: {
      marca: 'Atlas',
      modelo: 'AC1200 Dual Band',
      firmware: '1.4.2 Build 20251104',
      senhaAdmin: false,
      configurado: false,
      wan: 'dhcp',
      wifi: { ativo: true, ssid2g: `Atlas_${final}`, ssid5g: `Atlas_${final}_5G`, senha: senhaDeFabrica(), seguranca: 'wpa2', canal2g: 'auto', canal5g: 'auto', wps: true, ...wifi },
      convidados: { ativo: false, ssid: `Atlas_Convidados`, senha: '', acessoLocal: false },
      vizinhos: [
        { ssid: 'Vizinho_2G', sinal: 2, canal: 6 },
        { ssid: 'PADARIA-CLIENTES', sinal: 1, canal: 11 },
        { ssid: 'DIRECT-7F-Impressora', sinal: 1, canal: 6 },
      ],
      ...web,
    },
  };
}

export function roteadorWeb(id: string, pos: [number, number], cfg: Roteador): Dispositivo {
  return { id, tipo: 'roteador', nome: cfg.identidade, pos, sistema: 'roteador-web', ligado: true, mac: mac('5c:a6:e6:41:9e'), roteador: cfg };
}

/** Já autenticado no provedor por PPPoE (o login confere na primeira conta da rede). */
export function comPppoe(cfg: Roteador, usuario: string): Roteador {
  return { ...cfg, dhcpClientes: [], pppoe: { interface: 'WAN', usuario, temSenha: true, status: 'sem-resposta' }, web: { ...cfg.web!, wan: 'pppoe' } };
}

/** DVR das câmeras com IP fixo e página web na porta 80. */
export function dvr(id: string, nome: string, pos: [number, number], ip: string, gateway: string): Dispositivo {
  return { id, tipo: 'camera', nome, pos, sistema: 'nenhum', ligado: true, mac: mac('bc:32:5f:70:1d'), ip: fixo(ip, gateway, [gateway]), nota: 'DVR 4 câmeras' };
}

/** Porta do roteador onde está a ponta do cabo (undefined se solto). */
export function portaNoRoteador(c: Contexto, caboId: string, rtId: string): string | undefined {
  const cb = c.rede.cabos.find((x) => x.id === caboId);
  if (!cb?.conectado) return undefined;
  return cb.a === rtId ? cb.portaA : cb.portaB;
}

/** Ligação Wi-Fi (ou 4G): sem plugue, conecta pelo SSID e senha do aparelho. */
export const semFio = (a: string, b: string): Cabo => ({ id: `${a}-${b}`, a, b, conectado: false, semFio: true });

/* ---- para as missões ---- */

export const houve = (c: Contexto, f: (e: EventoLab) => boolean) => c.recentes.some(f);
export const achar = (c: Contexto, id: string) => c.rede.dispositivos.find((d) => d.id === id)!;
export const comando = (c: Contexto, disp: string, re: RegExp) => houve(c, (e) => e.tipo === 'comando' && e.disp === disp && re.test(e.texto ?? ''));
