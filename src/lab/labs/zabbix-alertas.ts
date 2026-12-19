import { achar, cabo, dhcp, fixo, houve, internet, notebook, roteador, roteadorPronto, sw } from '../montar';
import type { Contexto, Dispositivo, HostZabbix, Laboratorio, Zabbix } from '../tipos';
import { disponibilidade, GATILHO_PING } from '../zabbix';

const LOJA = 'Clientes/Loja Centro';
const zbx = (c: Contexto) => achar(c, 'zbx').zabbix!;
const hostDe = (c: Contexto, dispId: string) => zbx(c).hosts.find((h) => h.disp === dispId);
const verde = (c: Contexto, dispId: string) => {
  const h = hostDe(c, dispId);
  return !!h && disponibilidade(c.rede, zbx(c), h).estado === 'ok';
};
const pingAtivo = (c: Contexto, hostId: string) => !!zbx(c).gatilhos?.[`${hostId}|${GATILHO_PING}`];

/** Relógio do Zabbix: segundos desde 00:00. */
const as = (h: number, m: number, s = 0) => h * 3600 + m * 60 + s;

function servidorWindows(id: string, nome: string, pos: [number, number], ip: string, extra: Partial<Dispositivo>): Dispositivo {
  return {
    id,
    tipo: 'servidor',
    nome,
    pos,
    sistema: 'windows-server',
    ligado: true,
    mac: `00:15:5d:01:0b:${ip.split('.')[3].padStart(2, '0')}`,
    ip: fixo(ip, '192.168.1.1', ['192.168.1.1']),
    ...extra,
  };
}

const hosts: HostZabbix[] = [
  {
    id: 'zabbix-server',
    nome: 'Zabbix server',
    grupo: 'Zabbix servers',
    templates: ['Linux by Zabbix agent'],
    interface: { tipo: 'agent', ip: '127.0.0.1', porta: 10050 },
    ativo: true,
  },
  {
    id: 'srv-clinica',
    nome: 'SRV-CLINICA',
    grupo: 'Clientes/Clínica Vida',
    templates: ['Windows by Zabbix agent'],
    interface: { tipo: 'agent', ip: '10.20.0.10', porta: 10050 },
    proxy: 'proxy-clinica',
    ativo: true,
  },
  {
    id: 'fw-contabil',
    nome: 'FW-CONTABIL',
    grupo: 'Clientes/Escritório Contábil',
    templates: ['ICMP Ping'],
    interface: { tipo: 'snmp', ip: '172.16.5.1', porta: 161 },
    proxy: 'proxy-contabil',
    ativo: true,
  },
  {
    id: 'rt-loja',
    nome: 'RT-LOJA',
    disp: 'rt',
    grupo: LOJA,
    templates: ['ICMP Ping'],
    interface: { tipo: 'snmp', ip: '192.168.1.1', porta: 161 },
    proxy: 'proxy-loja',
    ativo: true,
  },
  {
    id: 'srv-arquivos',
    nome: 'SRV-ARQUIVOS',
    disp: 'srv',
    grupo: LOJA,
    templates: ['Windows by Zabbix agent'],
    interface: { tipo: 'agent', ip: '192.168.1.10', porta: 10050 },
    proxy: 'proxy-loja',
    ativo: true,
  },
  {
    id: 'imp-recepcao',
    nome: 'IMP-RECEPCAO',
    disp: 'imp',
    grupo: LOJA,
    templates: ['ICMP Ping'],
    interface: { tipo: 'snmp', ip: '192.168.1.50', porta: 161 },
    proxy: 'proxy-loja',
    ativo: true,
  },
];

const zabbix = (): Zabbix => ({
  url: 'zabbix.suporte.example',
  versao: '7.0.6',
  proxies: [
    { nome: 'proxy-loja', disp: 'proxy' },
    { nome: 'proxy-clinica', disp: '' },
    { nome: 'proxy-contabil', disp: '' },
  ],
  grupos: ['Clientes/Clínica Vida', 'Clientes/Escritório Contábil', LOJA, 'Zabbix servers'],
  hosts: hosts.map((h) => ({ ...h, templates: [...h.templates], interface: { ...h.interface } })),
  problemas: [
    { id: 4102, host: 'fw-contabil', trigger: 'Unavailable by ICMP ping', severidade: 'alta', inicio: as(3, 12, 40), fim: as(3, 14, 2), ack: false, atualizacoes: [] },
    { id: 4117, host: 'srv-arquivos', trigger: 'Zabbix agent is not available (for 3m)', severidade: 'media', inicio: as(6, 7, 51), ack: false, atualizacoes: [] },
    { id: 4121, host: 'srv-clinica', trigger: 'High CPU utilization (over 90% for 5m)', severidade: 'atencao', inicio: as(7, 31, 12), ack: false, atualizacoes: [] },
    { id: 4125, host: 'imp-recepcao', trigger: 'Unavailable by ICMP ping', severidade: 'alta', inicio: as(7, 46, 3), ack: false, atualizacoes: [] },
  ],
  agora: as(8, 12, 30),
  proximoId: 4126,
});

export const zabbixAlertas: Laboratorio = {
  id: 'zabbix-alertas',
  titulo: 'Alerta vermelho no Zabbix',
  resumo: 'Do Problems ao host verde: reconheça o alerta, confirme do proxy, ache a causa na rede e cadastre um servidor novo no Zabbix.',
  nivel: 'intermediario',
  icone: 'monitor',
  trilha: 'monitoramento',
  ordem: 9,
  historia:
    'Segunda, 8h12. Você chegou na **Loja Centro** para a visita do mês e abriu o Zabbix da empresa no notebook. Tem vermelho no cliente: a **impressora da recepção** e o **SRV-ARQUIVOS** sumiram do monitoramento. Ninguém da loja reclamou ainda, e o monitoramento existe para isso: você fica sabendo antes do usuário.\n\nDe quebra, o cliente comprou um servidor de backup, o **SRV-BACKUP** (`192.168.1.11`). O técnico que montou deixou o Zabbix Agent 2 instalado, mas ninguém cadastrou o servidor no Zabbix.',
  relacionados: [
    'zabbix',
    'zabbix-proxy',
    'zabbix-itens-e-triggers',
    'acessar-zabbix-de-cliente',
    'tratar-alerta-zabbix',
    'adicionar-host-zabbix',
    'ping-icmp',
    'servicos-do-sistema',
    'dhcp',
  ],
  rede: () => ({
    dispositivos: [
      notebook('pc', 'NOTE-ANALISTA', [0, 0], { nota: 'no cliente hoje', sessao: { usuario: 'SUPORTE\\analista', grupos: [] } }),
      sw('sw', 'SW-LOJA', [1, 0]),
      roteador('rt', [2, 0], roteadorPronto('RT-LOJA')),
      internet([3, 0]),
      {
        id: 'imp',
        tipo: 'impressora',
        nome: 'IMP-RECEPCAO',
        pos: [0, 1],
        sistema: 'impressora',
        ligado: true,
        mac: '00:68:eb:9c:41:50',
        // resetaram de fábrica às 7h45: voltou pedindo IP ao DHCP
        ip: dhcp(),
        impressora: { modelo: 'Laser M400dn', paginas: 18342 },
      },
      servidorWindows('srv', 'SRV-ARQUIVOS', [0.67, 1], '192.168.1.10', {
        agente: {
          versao: '7.0.6',
          arquivo: { server: '192.168.1.5', serverActive: '192.168.1.5', hostname: 'SRV-ARQUIVOS' },
          emUso: { server: '192.168.1.5', serverActive: '192.168.1.5', hostname: 'SRV-ARQUIVOS' },
        },
        servidor: {
          servicos: [
            { nome: 'Zabbix Agent 2', exibicao: 'Zabbix Agent 2', porta: 10050, rodando: false },
            { nome: 'LanmanServer', exibicao: 'Servidor', porta: 445, rodando: true },
            { nome: 'WinRM', exibicao: 'Gerenciamento Remoto do Windows (WS-Management)', porta: 5985, rodando: true },
          ],
          discos: [
            { letra: 'C', rotulo: 'Sistema', totalGB: 120, usadoGB: 58.2 },
            { letra: 'D', rotulo: 'Arquivos', totalGB: 1000, usadoGB: 612.7 },
          ],
          pastas: [],
          eventos: [
            {
              hora: '18/12 06:01:44',
              id: 7034,
              nivel: 'Erro',
              fonte: 'Service Control Manager',
              mensagem: 'O serviço Zabbix Agent 2 foi encerrado inesperadamente. Isso aconteceu 1 vez(es).',
            },
            { hora: '18/12 06:00:31', id: 6005, nivel: 'Informações', fonte: 'EventLog', mensagem: 'O serviço de Log de eventos foi iniciado.' },
            {
              hora: '18/12 05:58:02',
              id: 1074,
              nivel: 'Informações',
              fonte: 'User32',
              mensagem: 'O processo TrustedInstaller.exe iniciou a reinicialização do computador SRV-ARQUIVOS: atualização do Windows (planejada).',
            },
            {
              hora: '18/12 05:41:17',
              id: 19,
              nivel: 'Informações',
              fonte: 'WindowsUpdateClient',
              mensagem: 'Instalação concluída com êxito: Atualização cumulativa para Windows Server 2022 (KB5048654).',
            },
          ],
        },
      }),
      servidorWindows('bkp', 'SRV-BACKUP', [1.33, 1], '192.168.1.11', {
        nota: 'novo',
        agente: {
          versao: '7.0.6',
          // instalado com os campos do instalador em branco: só aceita o próprio servidor
          arquivo: { server: '127.0.0.1', serverActive: '127.0.0.1', hostname: 'SRV-BACKUP' },
          emUso: { server: '127.0.0.1', serverActive: '127.0.0.1', hostname: 'SRV-BACKUP' },
        },
        servidor: {
          servicos: [
            { nome: 'Zabbix Agent 2', exibicao: 'Zabbix Agent 2', porta: 10050, rodando: true },
            { nome: 'AgenteBackup', exibicao: 'Agente de backup', rodando: true },
            { nome: 'LanmanServer', exibicao: 'Servidor', porta: 445, rodando: true },
          ],
          discos: [
            { letra: 'C', rotulo: 'Sistema', totalGB: 120, usadoGB: 31.4 },
            { letra: 'E', rotulo: 'Backups', totalGB: 4000, usadoGB: 118 },
          ],
          pastas: [],
          eventos: [
            { hora: '17/12 16:22:09', id: 1033, nivel: 'Informações', fonte: 'MsiInstaller', mensagem: 'O Windows Installer instalou o produto Zabbix Agent 2 (64-bit) 7.0.6.' },
          ],
        },
      }),
      {
        id: 'proxy',
        tipo: 'servidor',
        nome: 'ZBX-PROXY',
        pos: [2, 1],
        sistema: 'linux',
        ligado: true,
        mac: 'bc:24:11:5e:07:05',
        ip: fixo('192.168.1.5', '192.168.1.1', ['192.168.1.1']),
        proxyZabbix: 'proxy-loja',
        nota: 'Zabbix proxy',
      },
      { id: 'zbx', tipo: 'servidor', nome: 'ZABBIX', pos: [3, 1], sistema: 'linux', ligado: true, mac: '02:00:00:7a:bb:01', nota: 'server, na nuvem', zabbix: zabbix() },
    ],
    cabos: [
      cabo('pc', 'sw'),
      cabo('imp', 'sw'),
      cabo('srv', 'sw'),
      cabo('bkp', 'sw'),
      cabo('proxy', 'sw'),
      cabo('sw', 'rt', { portaB: 'ether2' }),
      cabo('rt', 'internet', { portaA: 'ether1' }),
      cabo('internet', 'zbx'),
    ],
  }),
  telas: {
    pc: ['navegador', 'terminal', 'rede'],
    imp: ['painel'],
    srv: ['painel', 'terminal', 'agente'],
    bkp: ['agente', 'terminal', 'painel'],
    proxy: ['terminal'],
    zbx: ['monitor'],
    sw: ['portas'],
    rt: ['winbox'],
    internet: ['provedor'],
  },
  missoes: [
    {
      id: 'entrar',
      titulo: 'Abra os problemas no Zabbix',
      texto: 'No notebook, abra `zabbix.suporte.example`, entre com o usuário **analista** e vá em **Monitoring → Problems**.',
      onde: 'pc',
      dicas: [
        'O Zabbix é um site: abra o Navegador do NOTE-ANALISTA e digite o endereço.',
        'Usuário analista. No laboratório, qualquer senha serve.',
        'No menu da esquerda: Monitoring → Problems.',
      ],
      porque:
        'O [[zabbix]] é a primeira tela do dia de quem cuida de clientes: mostra o que caiu antes de alguém ligar. Em **Monitoring → Problems** cada linha diz o host, o problema, a severidade e há quanto tempo está acontecendo (*Duration*).',
      feito: (c) => houve(c, (e) => e.tipo === 'zabbix-tela' && e.alvo === 'problemas'),
    },
    {
      id: 'ack',
      titulo: 'Reconheça o problema mais grave do cliente',
      texto: 'Filtre **Host groups** por `Clientes/Loja Centro`, ache o problema de severidade mais alta e clique em **Update**: escreva uma mensagem e marque **Acknowledge**.',
      onde: 'pc',
      dicas: [
        'Tem problema de outro cliente na lista. O filtro de grupo deixa só os da Loja Centro.',
        'High (vermelho-alaranjado) é mais grave que Average (laranja).',
        'Uma mensagem como "Verificando – seu nome" avisa o time que alguém já pegou o problema.',
      ],
      porque:
        'Reconhecer (*acknowledge*) é avisar o time: "esse é meu". Sem isso, duas pessoas investigam a mesma coisa, ou ninguém investiga. E a mensagem fica no histórico do problema. Veja [[tratar-alerta-zabbix]].',
      feito: (c) => zbx(c).problemas.some((p) => p.host === 'imp-recepcao' && p.ack && p.atualizacoes.some((a) => a.ack && a.texto.trim())),
    },
    {
      id: 'impressora',
      titulo: 'Descubra por que a impressora sumiu',
      texto: 'O alerta é **Unavailable by ICMP ping** em `192.168.1.50`. Confirme do **ZBX-PROXY** (é ele quem pinga), ache a causa e devolva a impressora ao IP fixo dela.',
      onde: 'proxy',
      comando: 'ping -c 4 192.168.1.50',
      dicas: [
        'No terminal do ZBX-PROXY: ping -c 4 192.168.1.50. "Destination Host Unreachable" quer dizer que ninguém tem esse IP na rede agora.',
        'Olhe o desenho: que IP está embaixo da IMP-RECEPCAO?',
        'Resetaram a impressora e ela voltou pedindo IP ao DHCP. No painel dela, fixe de novo 192.168.1.50, máscara 255.255.255.0, gateway 192.168.1.1.',
      ],
      porque:
        'O Zabbix monitora um **IP**. Impressora resetada volta em DHCP, pega outro endereço e some do monitoramento (e das filas de impressão dos PCs). O certo é IP fixo fora do pool do DHCP, ou uma reserva. Trocar o IP no Zabbix só esconde o problema: no próximo reinício ela muda de novo. Veja [[ping-icmp]] e [[dhcp]].',
      feito: (c) => {
        const imp = achar(c, 'imp');
        return imp.ip?.modo === 'estatico' && imp.ip.ip === '192.168.1.50' && !pingAtivo(c, 'imp-recepcao');
      },
    },
    {
      id: 'agente',
      titulo: 'Traga o agente do SRV-ARQUIVOS de volta',
      texto:
        'O SRV-ARQUIVOS está com **Zabbix agent is not available**. Do proxy, pergunte ao agente com `zabbix_get`. Depois, no servidor, ponha o serviço **Zabbix Agent 2** para rodar.',
      onde: 'srv',
      comando: 'Get-Service "Zabbix Agent 2"\nStart-Service "Zabbix Agent 2"',
      dicas: [
        'No ZBX-PROXY: zabbix_get -s 192.168.1.10 -k agent.ping. "Connection refused" quer dizer que o servidor está lá, mas ninguém atende na porta 10050.',
        'No SRV-ARQUIVOS: Get-Service "Zabbix Agent 2" e o log (Get-WinEvent) contam o que aconteceu às 6h.',
        'Start-Service "Zabbix Agent 2", ou o botão Iniciar no Painel do servidor.',
      ],
      porque:
        'Quando só o agente cai, o servidor continua no ar (o ping responde), mas o Zabbix fica cego: sem CPU, sem disco, sem serviços. *Connection refused* na 10050 aponta para o serviço parado; *timeout* apontaria para firewall ou rede. Reinício por atualização do Windows é a causa clássica. Veja [[zabbix]] e [[servicos-do-sistema]].',
      feito: (c) => verde(c, 'srv'),
    },
    {
      id: 'cadastrar',
      titulo: 'Cadastre o SRV-BACKUP no Zabbix',
      texto:
        'Em **Data collection → Hosts → Create host**: nome `SRV-BACKUP`, template **Windows by Zabbix agent**, grupo `Clientes/Loja Centro`, interface **Agent** `192.168.1.11` porta `10050` e **Monitored by: Proxy** `proxy-loja`.',
      onde: 'pc',
      dicas: [
        'Sem grupo, o Zabbix não deixa salvar. Sem interface Agent, o template não tem por onde perguntar.',
        'O server está na nuvem e não enxerga 192.168.1.11. Quem pergunta é o proxy da loja: por isso Monitored by: Proxy.',
        'Depois do Add, olhe a coluna Availability: o ícone ZBX mostra se o proxy conseguiu falar com o agente.',
      ],
      porque:
        'Cadastro certo tem o nome igual ao `Hostname=` do agente, o template do sistema, o grupo do cliente (é por ele que o time filtra) e o proxy que enxerga a rede dele. Veja [[adicionar-host-zabbix]] e [[zabbix-proxy]].',
      feito: (c) =>
        zbx(c).hosts.some(
          (h) =>
            h.nome.toUpperCase() === 'SRV-BACKUP' &&
            h.interface.tipo === 'agent' &&
            h.interface.ip === '192.168.1.11' &&
            h.interface.porta === 10050 &&
            h.templates.includes('Windows by Zabbix agent') &&
            h.grupo === LOJA &&
            h.proxy === 'proxy-loja',
        ),
    },
    {
      id: 'verde',
      titulo: 'Deixe o ZBX do SRV-BACKUP verde',
      texto: 'O ícone **ZBX** do host novo ficou vermelho. Leia o erro, corrija o `zabbix_agent2.conf` do SRV-BACKUP e reinicie o serviço do agente.',
      onde: 'bkp',
      comando: 'Restart-Service "Zabbix Agent 2"',
      dicas: [
        'Clique no ZBX vermelho (em Monitoring → Hosts): "Received empty response... access permissions" quer dizer que o agente recusou quem perguntou.',
        'Na aba Agente Zabbix do SRV-BACKUP: Server=127.0.0.1 só aceita o próprio servidor. Quem pergunta é o proxy, 192.168.1.5. Troque Server e ServerActive.',
        'O agente só lê o arquivo quando inicia: Restart-Service "Zabbix Agent 2", ou o botão Reiniciar.',
      ],
      porque:
        'O `Server=` do agente é a lista de quem pode perguntar. Instalador com os campos em branco deixa 127.0.0.1, e o agente recusa o proxy sem avisar ninguém (só o log dele mostra *connection rejected*). E não basta mudar o arquivo: o serviço só lê a configuração quando sobe.',
      feito: (c) => verde(c, 'bkp'),
    },
    {
      id: 'dados',
      titulo: 'Confira os dados chegando',
      texto: 'Abra **Monitoring → Latest data** com o host `SRV-BACKUP` no filtro e veja CPU, memória e disco chegando.',
      onde: 'pc',
      dicas: ['Monitoring → Latest data, campo Hosts: SRV-BACKUP.', 'Ícone verde é o começo. Dado chegando em Latest data é a prova.'],
      porque:
        'O ícone verde só diz que o agente respondeu. Valores novos em *Latest data* garantem que os gráficos e os triggers vão funcionar. Feito isso, registre no chamado o que você mudou e por quê.',
      feito: (c) => {
        const h = hostDe(c, 'bkp');
        return !!h && verde(c, 'bkp') && houve(c, (e) => e.tipo === 'zabbix-tela' && e.alvo === 'latest' && e.texto === h.id);
      },
    },
  ],
  conclusao:
    'Loja Centro toda verde: a impressora voltou ao IP fixo, o agente do servidor de arquivos está rodando e o servidor de backup novo é monitorado pelo proxy, com dados chegando.\n\nFalta registrar: um *Update* no problema com o que foi feito e, no chamado, causa, ação e horário. E vale combinar com a loja: impressora resetada some de novo se ninguém avisar o suporte.',
};
