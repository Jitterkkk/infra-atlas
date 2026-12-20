/* Lista dos laboratórios. Para criar um novo, faça um arquivo em src/lab/labs/ e coloque aqui. */
import { impressoraDeRede } from './labs/impressora-de-rede';
import { pastaCompartilhada } from './labs/pasta-compartilhada';
import { pcNaRede } from './labs/pc-na-rede';
import { roteadorAjustes } from './labs/roteador-ajustes';
import { roteadorDoZero } from './labs/roteador-do-zero';
import { roteadorWifi } from './labs/roteador-wifi';
import { servidorNaNuvem } from './labs/servidor-na-nuvem';
import { sistemaParou } from './labs/sistema-parou';
import { servidorLento } from './labs/servidor-lento';
import { zabbixAlertas } from './labs/zabbix-alertas';
import { discoDegradado } from './labs/disco-degradado';
import { vlanCamera } from './labs/vlan-camera';
import { internetCaiu } from './labs/internet-caiu';
import { visitaTecnica } from './labs/visita-tecnica';
import type { Laboratorio } from './tipos';

export const LABORATORIOS: Laboratorio[] = [pcNaRede, impressoraDeRede, roteadorWifi, internetCaiu, roteadorAjustes, roteadorDoZero, vlanCamera, visitaTecnica, pastaCompartilhada, sistemaParou, servidorLento, discoDegradado, servidorNaNuvem, zabbixAlertas].sort((a, b) => a.ordem - b.ordem);

export const laboratorio = (id: string) => LABORATORIOS.find((l) => l.id === id);

/** Grupos da lista de laboratórios, na ordem em que aparecem. */
export const TRILHAS: { id: Laboratorio['trilha']; titulo: string; resumo: string }[] = [
  { id: 'computadores', titulo: 'Computadores e impressoras', resumo: 'Ligar na rede, pegar IP, testar e instalar impressora.' },
  { id: 'roteadores', titulo: 'Roteadores e switches', resumo: 'Do roteador Wi-Fi com painel no navegador ao MikroTik pelo terminal e ao switch gerenciável com VLAN, a internet que caiu (ONU com LOS) e a visita técnica num cliente novo (rack, loop, scanner e nobreak).' },
  { id: 'servidores', titulo: 'Servidores', resumo: 'Pasta compartilhada com permissões, servidor fora do ar, servidor lento (Gerenciador e Agendador de Tarefas) e disco com falha no RAID.' },
  { id: 'nuvem', titulo: 'Nuvem', resumo: 'Console com MFA, VM, grupo de segurança e SSH por chave.' },
  { id: 'monitoramento', titulo: 'Monitoramento', resumo: 'Zabbix de verdade: problemas, proxy, agente e cadastro de host.' },
];

export const NIVEL_LAB: Record<Laboratorio['nivel'], string> = { basico: 'Básico', intermediario: 'Intermediário', avancado: 'Avançado' };

/** Laboratórios que praticam uma página do Atlas. */
export const labsDaPagina = (id: string) => LABORATORIOS.filter((l) => l.relacionados.includes(id));
