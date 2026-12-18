/* Atalhos para montar as redes dos laboratórios sem repetir a mesma estrutura toda vez. */
import type { Cabo, ConfigIP, Contexto, Dispositivo, EventoLab, Roteador } from './tipos';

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

/* ---- para as missões ---- */

export const houve = (c: Contexto, f: (e: EventoLab) => boolean) => c.recentes.some(f);
export const achar = (c: Contexto, id: string) => c.rede.dispositivos.find((d) => d.id === id)!;
export const comando = (c: Contexto, disp: string, re: RegExp) => houve(c, (e) => e.tipo === 'comando' && e.disp === disp && re.test(e.texto ?? ''));
