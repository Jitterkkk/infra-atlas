/*
 * Tipos do laboratório: uma rede pequena simulada (cabos, switches, roteador,
 * PCs, servidores e impressoras) que muda conforme a pessoa digita comandos e
 * mexe nas telas. Tudo aqui é dado puro, para o estado poder ser copiado e
 * comparado à vontade.
 */
import type { TipoEquipamento } from '../lib/visuais';

export type Sistema = 'windows' | 'windows-server' | 'routeros' | 'impressora' | 'nenhum';

export interface ConfigIP {
  modo: 'dhcp' | 'estatico';
  ip?: string;
  prefixo?: number;
  gateway?: string;
  dns: string[];
  /** IP 169.254.x.x: pediu ao DHCP e ninguém respondeu. */
  apipa?: boolean;
}

export interface EnderecoRoteador {
  ip: string;
  prefixo: number;
  interface: string;
  comentario?: string;
  /** Veio do provedor pelo dhcp-client. */
  dinamico?: boolean;
}

export interface Roteador {
  identidade: string;
  interfaces: string[];
  enderecos: EnderecoRoteador[];
  rotas: { destino: string; gateway: string; dinamica?: boolean }[];
  dns: { servidores: string[]; remoto: boolean };
  nat: { chain: string; outInterface?: string; acao: string }[];
  pools: { nome: string; inicio: string; fim: string }[];
  dhcpRedes: { ip: string; prefixo: number; gateway?: string; dns?: string[] }[];
  dhcpServidores: { nome: string; interface: string; pool: string; desativado: boolean }[];
  dhcpClientes: { interface: string; desativado: boolean }[];
  leases: { ip: string; mac: string; host: string }[];
}

export type NivelPermissao = 'Leitura' | 'Alteração' | 'Controle total';
export type NivelNtfs = 'Leitura' | 'Modificar' | 'Controle total';

export interface Pasta {
  caminho: string;
  compartilhamento?: { nome: string; permissoes: { quem: string; nivel: NivelPermissao }[] };
  ntfs: { quem: string; nivel: NivelNtfs; herdada?: boolean }[];
  arquivos: { nome: string; tamanhoGB?: number }[];
}

export interface Servico {
  nome: string;
  exibicao: string;
  porta?: number;
  rodando: boolean;
  /** Se preenchido, o serviço não sobe e mostra este motivo. */
  falha?: string;
  /** Não sobe se este disco estiver sem espaço (letra, ex.: "D"). */
  precisaDisco?: string;
}

export interface EventoServidor {
  hora: string;
  id: number;
  nivel: 'Erro' | 'Aviso' | 'Informações';
  fonte: string;
  mensagem: string;
}

export interface Disco {
  letra: string;
  rotulo: string;
  totalGB: number;
  usadoGB: number;
}

export interface Servidor {
  servicos: Servico[];
  pastas: Pasta[];
  eventos: EventoServidor[];
  discos: Disco[];
  /** Controlador de domínio: usuários e grupos do AD. */
  ad?: { dominio: string; usuarios: { login: string; nome: string; grupos: string[] }[]; grupos: string[] };
}

export interface Dispositivo {
  id: string;
  tipo: TipoEquipamento;
  /** Nome na rede (hostname). */
  nome: string;
  pos: [number, number];
  sistema: Sistema;
  ligado: boolean;
  mac: string;
  ip?: ConfigIP;
  roteador?: Roteador;
  servidor?: Servidor;
  impressora?: { modelo: string; paginas: number };
  /** Usuário logado (PCs) e os grupos lidos no logon. */
  sessao?: { usuario: string; grupos: string[] };
  unidades?: { letra: string; caminho: string }[];
  impressoras?: { nome: string; ip: string }[];
  /** Linhas extras embaixo do nome no desenho. */
  nota?: string;
}

export interface Cabo {
  id: string;
  a: string;
  b: string;
  /** Porta do roteador ou do switch, quando importa (ex.: ether1). */
  portaA?: string;
  portaB?: string;
  conectado: boolean;
}

export interface Rede {
  dispositivos: Dispositivo[];
  cabos: Cabo[];
  /** Domínio do AD, para montar nomes completos (empresa.local). */
  dominio?: string;
}

/* ============ O que acontece quando a pessoa age ============ */

export type TipoPacote = 'normal' | 'broadcast' | 'resposta' | 'erro';

/** Um pacote andando pelos cabos. Cada etapa toca as rotas ao mesmo tempo. */
export interface EtapaAnimacao {
  rotas: { caminho: string[]; tipo: TipoPacote; rotulo?: string; bloqueado?: boolean }[];
}

export interface EventoLab {
  tipo: string;
  disp?: string;
  ok?: boolean;
  alvo?: string;
  texto?: string;
  n?: number;
}

export interface LinhaSaida {
  texto: string;
  tipo?: 'normal' | 'erro' | 'ok' | 'aviso' | 'eco' | 'dica';
  /** O terminal espera um pouco antes desta linha (respostas do ping chegando). */
  pausa?: boolean;
}

export interface Resultado {
  rede: Rede;
  saida: LinhaSaida[];
  eventos: EventoLab[];
  animacao: EtapaAnimacao[];
}

/* ============ O laboratório ============ */

export type Tela = 'terminal' | 'rede' | 'arquivos' | 'impressoras' | 'sessao' | 'pastas' | 'usuarios' | 'winbox' | 'painel' | 'portas' | 'provedor';

export interface Contexto {
  rede: Rede;
  eventos: EventoLab[];
  /** Eventos desde que esta missão virou a atual. */
  recentes: EventoLab[];
}

export interface Missao {
  id: string;
  titulo: string;
  /** O que fazer, em Markdown de uma linha (aceita [[links]]). */
  texto: string;
  /** Onde fazer: abre o equipamento certo ao clicar. */
  onde?: string;
  dicas: string[];
  /** Comando exato, para o botão "Mostrar a resposta". */
  comando?: string;
  /** Por que isso importa (aparece ao concluir). */
  porque: string;
  feito: (c: Contexto) => boolean;
}

export interface Laboratorio {
  id: string;
  titulo: string;
  resumo: string;
  nivel: 'basico' | 'intermediario' | 'avancado';
  icone: TipoEquipamento;
  ordem: number;
  /** A história do chamado, em Markdown. */
  historia: string;
  relacionados: string[];
  rede: () => Rede;
  /** Telas de cada equipamento (a primeira abre por padrão). */
  telas: Record<string, Tela[]>;
  missoes: Missao[];
  /** Mensagem final, em Markdown. */
  conclusao: string;
}
