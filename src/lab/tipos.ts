/*
 * Tipos do laboratório: uma rede pequena simulada (cabos, switches, roteador,
 * PCs, servidores e impressoras) que muda conforme a pessoa digita comandos e
 * mexe nas telas. Tudo aqui é dado puro, para o estado poder ser copiado e
 * comparado à vontade.
 */
import type { TipoEquipamento } from '../lib/visuais';

export type Sistema = 'windows' | 'windows-server' | 'routeros' | 'roteador-web' | 'celular' | 'impressora' | 'linux' | 'nuvem' | 'switch-gerenciavel' | 'nenhum';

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
  /** Portas físicas que viram uma interface só (o "switch" de 4 portas LAN + Wi-Fi do roteador doméstico). */
  ponte?: { nome: string; portas: string[] };
  /** Interfaces que não podem falar com as outras redes locais (rede de convidados). */
  isolar?: string[];
  /** Interfaces VLAN (802.1Q) em cima de uma porta: o quadro sai e entra com a tag. */
  vlans?: { nome: string; vlanId: number; interface: string }[];
  /** Reserva de DHCP: este MAC sempre recebe este IP. */
  reservas?: { mac: string; ip: string; host: string }[];
  /** Redirecionamento de porta (dst-nat / servidor virtual): de fora, porta externa → IP interno e porta. */
  encaminhamentos?: { nome: string; externa: number; ip: string; interna: number; protocolo: 'TCP' | 'UDP' | 'TCP/UDP' }[];
  /** Cliente PPPoE na WAN (a senha não fica guardada, só se foi preenchida). */
  pppoe?: { interface: string; usuario: string; temSenha: boolean; status: StatusPppoe };
  /** O que só existe no painel web do roteador doméstico. */
  web?: WebRoteador;
}

export type StatusPppoe = 'conectado' | 'falha-autenticacao' | 'sem-resposta';

export type SegurancaWifi = 'aberta' | 'wep' | 'wpa2' | 'wpa2-wpa3' | 'wpa3';

export interface WebRoteador {
  marca: string;
  modelo: string;
  firmware: string;
  /** Senha do painel criada no primeiro acesso (não guardamos a senha, só se já existe). */
  senhaAdmin: boolean;
  /** Passou pela configuração rápida. */
  configurado: boolean;
  wan: 'dhcp' | 'pppoe' | 'estatico';
  wifi: {
    ativo: boolean;
    ssid2g: string;
    ssid5g: string;
    senha: string;
    seguranca: SegurancaWifi;
    canal2g: number | 'auto';
    canal5g: number | 'auto';
    wps: boolean;
  };
  convidados: { ativo: boolean; ssid: string; senha: string; acessoLocal: boolean };
  /** Redes Wi-Fi dos vizinhos (aparecem na lista do celular). */
  vizinhos: { ssid: string; sinal: number; canal: number }[];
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

/** Backup do Windows Server (Get-WBSummary / wbadmin). */
export interface BackupWindows {
  /** Data e hora do último backup que deu certo, como aparece no Windows (dd/mm/aaaa hh:mm:ss). */
  ultimo: string;
  proximo: string;
  versoes: number;
  destino: string;
  /** 0 = sucesso. */
  resultado: number;
}

/* ============ Desempenho do servidor: processos e tarefas agendadas ============ */

export interface ProcessoWin {
  pid: number;
  /** Nome do executável (relatorio.exe). */
  imagem: string;
  /** O que aparece na aba Processos do Gerenciador de Tarefas. */
  descricao: string;
  /** Nome de usuário na aba Detalhes. */
  usuario: string;
  grupo: 'app' | 'segundo-plano' | 'windows';
  /** CPU que o processo pede, em % do total (o motor divide quando passa de 100). */
  cpu: number;
  memMB: number;
  discoMBs?: number;
  /** Tempo de CPU somado desde que abriu (coluna CPU(s) do Get-Process). */
  cpuSeg: number;
  /** Processo de um serviço: só aparece com o serviço rodando, e matar o processo para o serviço. */
  servico?: string;
  /** Matar derruba o Windows: o laboratório não deixa. */
  critico?: boolean;
  /** Instância de uma tarefa agendada (caminho completo, como \ERP\Relatorio fiscal). */
  tarefa?: string;
  /** Relógio (s) em que começou. */
  inicio?: number;
}

export interface GatilhoTarefa {
  tipo: 'uma-vez' | 'diario';
  /** Dia de início (dd/mm/aaaa) e hora (HH:MM). */
  data: string;
  hora: string;
  /** Repetir a tarefa a cada N minutos (indefinidamente). */
  repetirMin?: number;
}

export type RegraInstancia = 'paralelo' | 'nao-iniciar' | 'enfileirar' | 'parar';

export interface TarefaAgendada {
  pasta: string;
  nome: string;
  autor: string;
  descricao: string;
  usuario: string;
  programa: string;
  argumentos?: string;
  gatilho: GatilhoTarefa;
  regra: RegraInstancia;
  habilitada: boolean;
  /** Relógio (s) da última execução e o código do resultado (0x0, 0x41301 = em execução). */
  ultima?: number;
  resultado: string;
  /** O programa que a tarefa roda: imagem, descrição, CPU e memória de cada instância e quanto leva sozinho (s). */
  imagem: string;
  descricaoImagem: string;
  cpu: number;
  memMB: number;
  duracao: number;
  historico: { hora: number; id: number; texto: string }[];
}

export interface Desempenho {
  /** Segundos desde 00:00 do dia; anda 60 s a cada ação. */
  relogio: number;
  dia: string;
  nucleos: number;
  ghz: number;
  memGB: number;
  /** Relógio do último boot (s; negativo = dias atrás). O tempo ligado é relogio - boot. */
  boot: number;
  processos: ProcessoWin[];
  tarefas: TarefaAgendada[];
  proximoPid: number;
  /** CPU total a cada ação (para o gráfico). */
  historico: number[];
  /** O servidor publica a página do ERP (porta 80). */
  erp?: { nome: string; banco: string };
}

export interface Servidor {
  servicos: Servico[];
  pastas: Pasta[];
  eventos: EventoServidor[];
  discos: Disco[];
  backup?: BackupWindows;
  desempenho?: Desempenho;
  /** Controlador de domínio: usuários e grupos do AD. */
  ad?: { dominio: string; usuarios: { login: string; nome: string; grupos: string[] }[]; grupos: string[] };
}

/* ============ Hardware do servidor físico e a controladora de gerência (BMC) ============ */

export type EstadoDiscoFisico = 'online' | 'falha' | 'rebuild' | 'estrangeiro' | 'pronto';

export interface DiscoFisico {
  modelo: string;
  tamanhoGB: number;
  serie: string;
  estado: EstadoDiscoFisico;
  /** Rebuild: 0 a 100. */
  progresso?: number;
  /** Volume de que o disco faz parte (o disco guarda isso nele mesmo). */
  volume?: string;
}

export interface VolumeRaid {
  id: string;
  nome: string;
  nivel: 'RAID 1' | 'RAID 5' | 'RAID 6' | 'RAID 10';
  /** Baias que formam o volume. */
  baias: number[];
  tamanhoGB: number;
  /** Unidade que o Windows vê. */
  letra: string;
  /** A unidade sumiu do Windows (volume parado): guardada aqui até voltar. */
  guardado?: Disco;
}

export interface EventoHardware {
  /** Segundos do dia. */
  hora: number;
  dia: string;
  sev: 'critico' | 'aviso' | 'info';
  msg: string;
}

export interface Chassi {
  marca: string;
  modelo: string;
  serviceTag: string;
  /** 8 baias na frente; null = gaveta vazia. */
  baias: (DiscoFisico | null)[];
  volumes: VolumeRaid[];
  /** Fonte 1 e fonte 2: o cabo de energia está ligado e a tomada tem energia. */
  fontes: { watts: number; cabo: boolean }[];
  /** Disco que saiu da gaveta e está na mão do técnico. */
  naMao?: DiscoFisico | null;
  /** Discos novos na caixa que chegou da garantia. */
  caixa: DiscoFisico[];
  /** Discos com defeito separados para devolver ao fabricante. */
  devolucao?: DiscoFisico[];
  /** Baia com o LED de identificação piscando. */
  piscando?: number;
  log: EventoHardware[];
  /** Relógio da controladora (segundos do dia) e o dia. */
  relogio: number;
  dia: string;
}

/** A controladora de gerência (BMC) que mora dentro do servidor, com rede própria. */
export interface Bmc {
  /** Servidor em que ela está. */
  de: string;
  firmware: string;
  usuario: string;
}

/* ============ Nuvem ============ */

export type TipoRegra = 'SSH' | 'HTTP' | 'HTTPS' | 'RDP' | 'ICMP' | 'TCP personalizado';

/** Regra de entrada do grupo de segurança: o que pode chegar na VM, de onde. */
export interface RegraSG {
  tipo: TipoRegra;
  protocolo: 'tcp' | 'icmp';
  porta?: number;
  /** CIDR de origem: 0.0.0.0/0 é a internet inteira. */
  origem: string;
  descricao?: string;
}

export interface GrupoSeguranca {
  id: string;
  nome: string;
  descricao: string;
  regras: RegraSG[];
}

export interface SubRede {
  id: string;
  nome: string;
  cidr: string;
  /** Tem rota 0.0.0.0/0 para o internet gateway. */
  publica: boolean;
}

/** A conta no provedor de nuvem (fica no equipamento "nuvem" do desenho). */
export interface Nuvem {
  provedor: string;
  /** Endereço do console web. */
  console: string;
  conta: string;
  regiao: string;
  vpc: { id: string; nome: string; cidr: string; subredes: SubRede[] };
  grupos: GrupoSeguranca[];
  /** Pares de chaves criados (o .pem foi baixado no PC de quem criou). */
  chaves: string[];
  usuarios: { login: string; nome: string; mfa: boolean; admin: boolean }[];
  /** MFA ligado na conta root. */
  rootMfa: boolean;
  /** Onde as VMs novas aparecem no desenho, em ordem. */
  vagas: [number, number][];
}

export interface MaquinaVirtual {
  nuvem: string;
  imagem: 'ubuntu' | 'windows';
  tamanho: string;
  subrede: string;
  ipPrivado: string;
  ipPublico?: string;
  grupos: string[];
  chave?: string;
  estado: 'executando' | 'parada';
  /** Pacotes instalados pelo apt (ex.: nginx). */
  pacotes: string[];
  /** Serviços parados à mão (systemctl stop). */
  parados: string[];
  /** Ficou com o SSH aberto para a internet inteira: os robôs tentaram entrar (aparece no auth.log). */
  exposta?: boolean;
}

/* ============ Monitoramento (Zabbix) ============ */

/** As 6 severidades do Zabbix, da menor para a maior. */
export type Severidade = 'nao-classificada' | 'informacao' | 'atencao' | 'media' | 'alta' | 'desastre';

/** As linhas do zabbix_agent2.conf que importam no laboratório. */
export interface ConfAgente {
  /** Quem pode consultar o agente (checagens passivas). */
  server: string;
  /** Para onde o agente manda os dados ativos. */
  serverActive: string;
  hostname: string;
}

export interface AgenteZabbix {
  versao: string;
  /** O que está gravado no arquivo. */
  arquivo: ConfAgente;
  /** O que o serviço leu quando iniciou (o arquivo só vale depois de reiniciar). */
  emUso: ConfAgente;
  /** Relógio do Zabbix (segundos) quando o serviço subiu e parou pela última vez: alimenta o log. */
  inicio?: number;
  parada?: number;
}

export interface HostZabbix {
  id: string;
  nome: string;
  /** Equipamento do desenho. Sem ele, é host de outro cliente (valores fixos). */
  disp?: string;
  grupo: string;
  templates: string[];
  interface: { tipo: 'agent' | 'snmp'; ip: string; porta: number };
  /** Nome do proxy que coleta (sem: o próprio server coleta). */
  proxy?: string;
  ativo: boolean;
}

export interface AtualizacaoProblema {
  hora: number;
  usuario: string;
  texto: string;
  ack?: boolean;
  fechou?: boolean;
}

export interface ProblemaZabbix {
  id: number;
  host: string;
  trigger: string;
  severidade: Severidade;
  /** Segundos desde 00:00 do dia (o relógio do Zabbix). */
  inicio: number;
  fim?: number;
  /** Fechado à mão, sem a causa ter sumido. */
  fechadoAMao?: boolean;
  ack: boolean;
  atualizacoes: AtualizacaoProblema[];
}

export interface Zabbix {
  /** Endereço do frontend. */
  url: string;
  versao: string;
  proxies: { nome: string; disp: string }[];
  grupos: string[];
  hosts: HostZabbix[];
  problemas: ProblemaZabbix[];
  /** Relógio em segundos desde 00:00 (anda um pouco a cada ação). */
  agora: number;
  proximoId: number;
  /** Estado de cada trigger ("host|trigger" → em PROBLEM), para abrir e fechar problemas. */
  gatilhos?: Record<string, boolean>;
}

/** Uma porta do switch gerenciável (GigabitEthernet0/n). */
export interface PortaSwitch {
  n: number;
  /** dinamico = padrão de fábrica (dynamic auto): com um PC na ponta, funciona como access. */
  modo: 'access' | 'trunk' | 'dinamico';
  /** VLAN da porta quando ela é access. */
  acesso: number;
  /** VLAN que passa sem tag no trunk. */
  nativa: number;
  /** VLANs permitidas no trunk (null = todas). */
  permitidas: number[] | null;
  descricao?: string;
  /** shutdown */
  desligada?: boolean;
  /** Porta SFP vazia (sem módulo). */
  sfp?: boolean;
}

export interface SwitchGerenciavel {
  marca: string;
  modelo: string;
  firmware: string;
  vlans: { id: number; nome: string }[];
  portas: PortaSwitch[];
  /** Interface de gerência (SVI): a VLAN onde o switch tem IP. O IP fica em `ip` do equipamento. */
  gerencia: number;
  usuario: string;
  /** A configuração em uso não foi salva (some se o switch reiniciar). */
  naoSalvo: boolean;
  /** Relógio do log, em segundos desde 00:00. */
  relogio: number;
  log: string[];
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
  /** Rede Wi-Fi que o aparelho tenta usar (celular, notebook sem cabo). */
  wifi?: { ssid: string; senha: string };
  /** Está fora da empresa, no 4G: chega na internet sem passar pelo roteador. */
  movel?: boolean;
  /** Só no equipamento "internet": como o provedor entrega o link. */
  provedor?: { modo: 'dhcp' | 'pppoe' | 'fixo'; usuario?: string; plano?: string };
  /** Linhas extras embaixo do nome no desenho. */
  nota?: string;
  /** ONU de fibra: o conector óptico da traseira. Solto = não entra luz (LED LOS vermelho). */
  onu?: { conector: 'encaixado' | 'solto' };
  /** Onde está ligado na energia (visita técnica): na saída do nobreak ou na régua da parede. */
  tomada?: 'nobreak' | 'parede';
  /** Consumo normal em watts e, na impressora laser, o pico ao esquentar o fusor. */
  watts?: number;
  pico?: number;
  /** Conta do provedor de nuvem (equipamento "nuvem"). */
  nuvem?: Nuvem;
  /** Máquina virtual criada na nuvem. */
  vm?: MaquinaVirtual;
  /** Celular com app autenticador (MFA): o código muda a cada 30 s. */
  autenticador?: { conta: string; segredo: number }[];
  /** Hosts SSH em que já confiou (known_hosts do PC). */
  hostsConhecidos?: string[];
  /** Servidor Zabbix (com o frontend web). */
  zabbix?: Zabbix;
  /** Zabbix Agent 2 instalado. */
  agente?: AgenteZabbix;
  /** Zabbix proxy: nome dele no Zabbix. */
  proxyZabbix?: string;
  /** Servidor físico: discos, RAID e fontes. */
  chassi?: Chassi;
  /** Controladora de gerência (BMC) de um servidor físico. */
  bmc?: Bmc;
  /** Switch gerenciável: VLANs, portas access/trunk, console e painel web. */
  gerenciavel?: SwitchGerenciavel;
  /** Câmera IP (com o adesivo do MAC). */
  cameraIp?: { modelo: string; local: string; cena: 'entrada' | 'estoque' };
  /** Gravador de câmeras em rede (NVR): canal → câmera. */
  nvr?: { modelo: string; canais: { nome: string; camera: string }[] };
  /** Telefone IP: ramal. */
  ramal?: string;
}

export interface Cabo {
  id: string;
  a: string;
  b: string;
  /** Porta do roteador ou do switch, quando importa (ex.: ether1). */
  portaA?: string;
  portaB?: string;
  conectado: boolean;
  /** Ligação sem fio (Wi-Fi ou 4G): não tem plugue, conecta pelo SSID e pela senha. */
  semFio?: boolean;
  /** Cordão de fibra óptica (desenhado em amarelo). */
  fibra?: boolean;
}

export interface Rede {
  dispositivos: Dispositivo[];
  cabos: Cabo[];
  /** Domínio do AD, para montar nomes completos (empresa.local). */
  dominio?: string;
  /** Nobreak do rack (visita técnica). */
  nobreak?: Nobreak;
}

export interface Nobreak {
  modelo: string;
  va: number;
  /** Potência real que ele aguenta. Acima disso, desarma por sobrecarga. */
  watts: number;
  /** Energia útil das baterias, para estimar a autonomia. */
  bateriaWh: number;
  /** Último teste de queda de energia feito na visita. */
  teste?: { caiu: string[]; sobrecarga: boolean; autonomiaMin: number };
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

export type Tela =
  | 'terminal'
  | 'rede'
  | 'arquivos'
  | 'impressoras'
  | 'sessao'
  | 'pastas'
  | 'usuarios'
  | 'winbox'
  | 'painel'
  | 'portas'
  | 'provedor'
  | 'navegador'
  | 'traseira'
  | 'celular'
  | 'vpc'
  | 'vm'
  | 'agente'
  | 'monitor'
  | 'hardware'
  | 'tarefas'
  | 'agendador'
  | 'rack'
  | 'scanner';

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
  /** Grupo na lista de laboratórios. */
  trilha: 'computadores' | 'roteadores' | 'servidores' | 'nuvem' | 'monitoramento';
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
