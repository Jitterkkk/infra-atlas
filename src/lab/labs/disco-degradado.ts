import { estadoVolume } from '../hardware';
import { achar, cabo, fixo, houve, notebook, roteador, roteadorPronto, sw } from '../montar';
import type { Chassi, Contexto, DiscoFisico, Dispositivo, Laboratorio, Roteador } from '../tipos';

const BAIA_RUIM = 3;
const SERIE_NOVO = 'WBN1R7T4';

const as = (h: number, m: number, s = 0) => h * 3600 + m * 60 + s;
const chassi = (c: Contexto) => achar(c, 'srv').chassi!;

const disco = (gb: number, serie: string, volume: string, estado: DiscoFisico['estado'] = 'online'): DiscoFisico => ({
  modelo: gb >= 1000 ? 'SAS 12Gb 10K 2.4TB' : 'SAS 12Gb 10K 600GB',
  tamanhoGB: gb,
  serie,
  estado,
  volume,
});

function hardware(): Chassi {
  return {
    marca: 'Atlas',
    modelo: 'S250',
    serviceTag: '7HX2K31',
    baias: [
      disco(600, 'WBM0A1C7', 'VD0'),
      disco(600, 'WBM0A1D2', 'VD0'),
      disco(2400, 'WBN0K2Q1', 'VD1'),
      disco(2400, 'WBN0K2R8', 'VD1', 'falha'),
      disco(2400, 'WBN0K2S3', 'VD1'),
      disco(2400, 'WBN0K2T6', 'VD1'),
      null,
      null,
    ],
    volumes: [
      { id: 'VD0', nome: 'Sistema', nivel: 'RAID 1', baias: [0, 1], tamanhoGB: 600, letra: 'C' },
      { id: 'VD1', nome: 'Dados', nivel: 'RAID 5', baias: [2, 3, 4, 5], tamanhoGB: 7200, letra: 'D' },
    ],
    fontes: [
      { watts: 750, cabo: true },
      { watts: 750, cabo: false },
    ],
    naMao: null,
    caixa: [{ modelo: 'SAS 12Gb 10K 2.4TB', tamanhoGB: 2400, serie: SERIE_NOVO, estado: 'pronto' }],
    log: [
      { dia: '15/12/2026', hora: as(7, 58, 10), sev: 'aviso', msg: 'Power supply redundancy is lost.' },
      { dia: '15/12/2026', hora: as(7, 58, 10), sev: 'aviso', msg: 'Power supply 2 lost AC input.' },
      { dia: '15/12/2026', hora: as(3, 12, 46), sev: 'critico', msg: 'Virtual disk VD1 (Dados) state changed to Degraded.' },
      { dia: '15/12/2026', hora: as(3, 12, 44), sev: 'critico', msg: `Disk ${BAIA_RUIM} in Bay ${BAIA_RUIM} failed.` },
      { dia: '11/12/2026', hora: as(14, 20, 3), sev: 'aviso', msg: `Predictive failure reported for Disk ${BAIA_RUIM} in Bay ${BAIA_RUIM} (S.M.A.R.T.).` },
      { dia: '08/12/2026', hora: as(6, 0, 12), sev: 'info', msg: 'The system was powered on.' },
    ],
    relogio: as(8, 40),
    dia: '15/12/2026',
  };
}

/** Roteador do escritório sem internet neste lab: LAN no ether2 e a rede de gerência no ether3. */
function roteadorEscritorio(): Roteador {
  const r = roteadorPronto('RT-ESCRITORIO');
  return {
    ...r,
    enderecos: [
      { ip: '192.168.1.1', prefixo: 24, interface: 'ether2', comentario: 'LAN' },
      { ip: '192.168.99.1', prefixo: 24, interface: 'ether3', comentario: 'GERENCIA' },
    ],
    rotas: [],
    nat: [],
  };
}

const servidor = (): Dispositivo => ({
  id: 'srv',
  tipo: 'servidor',
  nome: 'SRV-ARQUIVOS',
  pos: [1, 1],
  sistema: 'windows-server',
  ligado: true,
  mac: '00:0a:f7:3c:52:10',
  ip: fixo('192.168.1.10', '192.168.1.1', ['192.168.1.1']),
  chassi: hardware(),
  servidor: {
    servicos: [
      { nome: 'LanmanServer', exibicao: 'Servidor', porta: 445, rodando: true },
      { nome: 'WinRM', exibicao: 'Gerenciamento Remoto do Windows (WS-Management)', porta: 5985, rodando: true },
    ],
    discos: [
      { letra: 'C', rotulo: 'Sistema', totalGB: 558, usadoGB: 96.4 },
      { letra: 'D', rotulo: 'Dados', totalGB: 6705, usadoGB: 4120.8 },
    ],
    pastas: [],
    eventos: [
      { hora: '15/12 06:00:02', id: 4, nivel: 'Informações', fonte: 'Microsoft-Windows-Backup', mensagem: 'A operação de backup que começou em 14/12/2026 23:00 foi concluída com êxito.' },
      { hora: '14/12 23:00:01', id: 1, nivel: 'Informações', fonte: 'Microsoft-Windows-Backup', mensagem: 'A operação de backup foi iniciada.' },
      { hora: '08/12 06:02:40', id: 6005, nivel: 'Informações', fonte: 'EventLog', mensagem: 'O serviço de Log de eventos foi iniciado.' },
    ],
    backup: {
      ultimo: '14/12/2026 23:00:00',
      proximo: '15/12/2026 23:00:00',
      versoes: 21,
      destino: '\\\\?\\Volume{9c1e7d42-6b3a-4f0e-8d21-5a7c0e4b9f13}\\',
      resultado: 0,
    },
  },
});

export const discoDegradado: Laboratorio = {
  id: 'disco-degradado',
  titulo: 'Disco com falha no RAID',
  resumo: 'Servidor físico com um disco morto e uma fonte sem energia: controladora de gerência, LED de identificação, backup, troca a quente e rebuild.',
  nivel: 'intermediario',
  icone: 'disco',
  trilha: 'servidores',
  ordem: 10,
  historia:
    'Terça, 8h40. Chegou de madrugada o e-mail da controladora do **SRV-ARQUIVOS**, o servidor físico do escritório: *"Virtual disk VD1 (Dados) state changed to Degraded"*. Ninguém reclamou, os arquivos abrem normalmente. Mesmo assim é urgente: o RAID 5 está **sem proteção** e, se mais um disco falhar, o D: inteiro se perde.\n\nO disco de reposição da garantia já está na bancada. A controladora tem IP próprio, `192.168.99.10`, na rede de gerência, e o seu notebook chega nela pelo roteador.',
  relacionados: ['raid', 'idrac-ilo', 'servidor', 'backup', 'nobreak', 'rack-e-cabeamento', 'vlan', 'servidor-fora-do-ar'],
  rede: () => ({
    dispositivos: [
      notebook('pc', 'NOTE-ANALISTA', [0, 0], { nota: 'no escritório' }),
      sw('sw', 'SW-ESCRITORIO', [1, 0]),
      roteador('rt', [2, 0], roteadorEscritorio()),
      servidor(),
      {
        id: 'bmc',
        tipo: 'monitor',
        nome: 'RMC-SRV-ARQ',
        pos: [2, 1],
        sistema: 'nenhum',
        ligado: true,
        mac: '00:0a:f7:3c:52:99',
        ip: fixo('192.168.99.10', '192.168.99.1', []),
        bmc: { de: 'srv', firmware: '4.20.10', usuario: 'admin' },
        nota: 'gerência do servidor',
      },
    ],
    cabos: [cabo('pc', 'sw'), cabo('srv', 'sw'), cabo('sw', 'rt', { portaB: 'ether2' }), cabo('bmc', 'rt', { portaB: 'ether3' })],
  }),
  telas: {
    pc: ['navegador', 'terminal', 'rede'],
    srv: ['hardware', 'terminal', 'painel'],
    bmc: ['painel'],
    sw: ['portas'],
    rt: ['winbox'],
  },
  missoes: [
    {
      id: 'entrar',
      titulo: 'Entre na controladora do servidor',
      texto: 'No notebook, abra `https://192.168.99.10` e entre com o usuário **admin**.',
      onde: 'pc',
      dicas: [
        'A controladora é um site dentro do servidor: abra o Navegador do NOTE-ANALISTA e digite o IP dela.',
        'O notebook está na 192.168.1.0/24 e a controladora na 192.168.99.0/24: quem leva o pacote de uma rede para a outra é o roteador.',
        'Usuário admin. No laboratório, qualquer senha serve.',
      ],
      porque:
        'O Windows não sabe que um disco morreu: com controladora RAID, ele vê um disco só por volume e diz que está tudo *Healthy*. Quem vê os discos de verdade é a **controladora de gerência** ([[idrac-ilo|iDRAC, iLO, XClarity]]), que tem rede própria e funciona até com o Windows desligado.',
      feito: (c) => houve(c, (e) => e.tipo === 'bmc-login' && !!e.ok),
    },
    {
      id: 'achar',
      titulo: 'Ache o disco com falha e acenda o LED dele',
      texto: 'Em **Storage → Physical Disks**, ache o disco **Failed** e clique em **Blink**. Depois olhe a frente do servidor (aba **Hardware** do SRV-ARQUIVOS): a gaveta dele pisca em azul.',
      onde: 'pc',
      dicas: [
        'No Dashboard, Storage aparece vermelho. Clique nele ou em Storage no menu.',
        `Procure a linha com State "Failed": é o Disk ${BAIA_RUIM} in Bay ${BAIA_RUIM}.`,
        'O Blink acende o LED de identificação da gaveta: é o jeito de não puxar o disco errado.',
      ],
      porque:
        'Num RAID 5 degradado, puxar a gaveta errada tira um disco **bom** e derruba o volume inteiro. Por isso a regra: identifique pelo número da baia **e** pelo LED. Repare que o log mostra um aviso de *predictive failure* dias antes: o disco avisou que ia morrer. Veja [[raid]].',
      feito: (c) => {
        const ch = chassi(c);
        return ch.piscando !== undefined && ch.baias[ch.piscando]?.estado === 'falha';
      },
    },
    {
      id: 'backup',
      titulo: 'Confira o backup antes de mexer',
      texto: 'No PowerShell do **SRV-ARQUIVOS**, confira se o backup da noite passada deu certo.',
      onde: 'srv',
      comando: 'Get-WBSummary',
      dicas: [
        'Abra o terminal do SRV-ARQUIVOS (clique nele no desenho, aba PowerShell).',
        'Get-WBSummary mostra o último backup que deu certo (LastSuccessfulBackupTime) e o resultado (LastBackupResultHR 0 = sucesso).',
        'wbadmin get versions lista as cópias que dá para restaurar.',
      ],
      porque:
        'Durante a troca e o rebuild, o volume continua sem proteção: se outro disco falhar nesse meio tempo, é do backup que você vai precisar. Confira **antes** de mexer, nunca depois. E lembre: RAID não é [[backup]].',
      feito: (c) => houve(c, (e) => e.tipo === 'backup' && !!e.ok),
    },
    {
      id: 'trocar',
      titulo: 'Troque o disco da gaveta que está piscando',
      texto: `Na aba **Hardware** do SRV-ARQUIVOS, puxe o disco da gaveta ${BAIA_RUIM} (com o servidor ligado) e coloque o disco novo da caixa **na mesma gaveta**.`,
      onde: 'srv',
      dicas: [
        'Clique na gaveta que pisca (LED âmbar de falha e azul de identificação) para puxar o disco.',
        'Depois clique no disco novo da caixa da garantia e na gaveta vazia.',
        'Disco de servidor troca a quente (hot swap): não precisa desligar nada.',
      ],
      porque:
        'A controladora está com *auto rebuild* ligado: disco novo na mesma gaveta de um volume degradado começa a reconstrução sozinho, recalculando o conteúdo a partir da paridade dos outros três. O disco velho volta para o fabricante pela garantia (anote o número de série).',
      feito: (c) => {
        const d = chassi(c).baias[BAIA_RUIM];
        return !!d && d.serie === SERIE_NOVO && (d.estado === 'rebuild' || d.estado === 'online');
      },
    },
    {
      id: 'fonte',
      titulo: 'Devolva a redundância das fontes',
      texto: 'O Dashboard também mostra **Power Supplies** em alerta. Veja qual fonte está sem energia em **Power** e ligue o cabo dela na traseira do servidor.',
      onde: 'srv',
      dicas: [
        'Na página da controladora, Power mostra "No AC input" numa das fontes.',
        'Na aba Hardware, a traseira mostra o cabo da fonte 2 solto. Clique na fonte para ligar.',
        'Não mexa no cabo da fonte 1: é ela que está segurando o servidor ligado agora.',
      ],
      porque:
        'Servidor tem duas fontes para aguentar a queda de uma. Com uma só, ele funciona, mas a próxima falha daquele lado (o [[nobreak]], a régua, um cabo esbarrado) desliga tudo na hora. Cada fonte deve ir para um circuito ou nobreak diferente. Veja [[rack-e-cabeamento]].',
      feito: (c) => chassi(c).fontes.every((f) => f.cabo),
    },
    {
      id: 'rebuild',
      titulo: 'Acompanhe o rebuild até o volume voltar a Online',
      texto: 'Em **Storage**, acompanhe o progresso até o **VD1** voltar a **Online**.',
      onde: 'pc',
      dicas: [
        'O rebuild de um disco de 2,4 TB leva horas. Use o botão "Voltar daqui a 1 hora" na página Storage.',
        'Enquanto reconstrói, o volume continua Degraded e o servidor fica um pouco mais lento.',
      ],
      porque:
        'Só depois do rebuild o volume volta a aguentar a falha de um disco. Até lá, ele está tão frágil quanto antes da troca. Por isso não se encerra o chamado na hora em que o disco entra: encerra quando o volume está **Online**.',
      feito: (c) => {
        const ch = chassi(c);
        return ch.volumes.every((v) => estadoVolume(ch, v) === 'online') && houve(c, (e) => e.tipo === 'bmc-tela' || e.tipo === 'esperar' || e.tipo === 'rebuild-fim');
      },
    },
  ],
  conclusao:
    'Servidor verde: o VD1 está Online com o disco novo, as duas fontes têm energia e o backup de ontem estava em dia.\n\nNo chamado, registre: service tag do servidor, número de série do disco que saiu (para a garantia) e do que entrou, horário da troca e do fim do rebuild. E descubra por que o cabo da fonte 2 estava solto: se a régua daquele lado não tem energia, o problema volta.',
};
