import { semDominio } from '../rede';
import { achar, cabo, fixo, houve, pc, roteador, roteadorPronto, sw } from '../montar';
import type { Contexto, Dispositivo, Laboratorio, Servico } from '../tipos';

const SERVICOS_BASE: Servico[] = [
  { nome: 'LanmanServer', exibicao: 'Servidor', porta: 445, rodando: true },
  { nome: 'W32Time', exibicao: 'Horário do Windows', rodando: true },
  { nome: 'WinRM', exibicao: 'Gerenciamento Remoto do Windows (WS-Management)', porta: 5985, rodando: true },
];

const pastaFin = (c: Contexto) => achar(c, 'arq').servidor!.pastas.find((p) => p.caminho === 'D:\\Dados\\Financeiro')!;
const mapeou = (c: Contexto, disp: string, ok: boolean, erro?: string) =>
  houve(c, (e) => e.tipo === 'mapear' && e.disp === disp && e.ok === ok && /\\financeiro$/i.test(e.alvo ?? '') && (!erro || e.texto === erro));

function servidorAD(): Dispositivo {
  return {
    id: 'ad',
    tipo: 'servidor',
    nome: 'SRV-AD01',
    pos: [2, 0],
    sistema: 'windows-server',
    ligado: true,
    mac: '00:15:5d:01:0a:10',
    ip: fixo('192.168.1.10', '192.168.1.1', ['192.168.1.10']),
    nota: 'AD e DNS',
    servidor: {
      servicos: [
        { nome: 'NTDS', exibicao: 'Serviços de Domínio Active Directory', rodando: true },
        { nome: 'DNS', exibicao: 'Servidor DNS', porta: 53, rodando: true },
        { nome: 'Kdc', exibicao: 'Centro de Distribuição de Chaves Kerberos', porta: 88, rodando: true },
        ...SERVICOS_BASE,
      ],
      pastas: [],
      eventos: [],
      discos: [{ letra: 'C', rotulo: 'Sistema', totalGB: 120, usadoGB: 48 }],
      ad: {
        dominio: 'empresa.local',
        grupos: ['GG-Financeiro', 'GG-Comercial', 'GG-TI'],
        usuarios: [
          { login: 'ana', nome: 'Ana Souza', grupos: [] },
          { login: 'joao', nome: 'João Pereira', grupos: ['GG-Financeiro'] },
          { login: 'carlos', nome: 'Carlos Lima', grupos: ['GG-Comercial'] },
          { login: 'suporte', nome: 'Suporte TI', grupos: ['GG-TI'] },
        ],
      },
    },
  };
}

function servidorArquivos(): Dispositivo {
  const base = [
    { quem: 'Administradores', nivel: 'Controle total' as const, herdada: true },
    { quem: 'SYSTEM', nivel: 'Controle total' as const, herdada: true },
    { quem: 'Usuários', nivel: 'Leitura' as const, herdada: true },
  ];
  return {
    id: 'arq',
    tipo: 'servidor',
    nome: 'SRV-ARQ01',
    pos: [2, 1],
    sistema: 'windows-server',
    ligado: true,
    mac: '00:15:5d:01:0a:12',
    ip: fixo('192.168.1.12', '192.168.1.1', ['192.168.1.10']),
    nota: 'arquivos',
    servidor: {
      servicos: [...SERVICOS_BASE],
      eventos: [],
      discos: [
        { letra: 'C', rotulo: 'Sistema', totalGB: 120, usadoGB: 41 },
        { letra: 'D', rotulo: 'Dados', totalGB: 1000, usadoGB: 312 },
      ],
      pastas: [
        { caminho: 'D:\\Dados', ntfs: base.map((x) => ({ ...x, herdada: false })), arquivos: [] },
        {
          caminho: 'D:\\Dados\\Comercial',
          compartilhamento: { nome: 'Comercial', permissoes: [{ quem: 'Usuários autenticados', nivel: 'Controle total' }] },
          ntfs: [
            { quem: 'Administradores', nivel: 'Controle total' },
            { quem: 'SYSTEM', nivel: 'Controle total' },
            { quem: 'GG-Comercial', nivel: 'Modificar' },
          ],
          arquivos: [{ nome: 'Propostas 2026.docx' }, { nome: 'Tabela de preços.xlsx' }],
        },
        {
          caminho: 'D:\\Dados\\Financeiro',
          ntfs: base,
          arquivos: [{ nome: 'Fluxo de caixa 2026.xlsx' }, { nome: 'Contas a pagar - dezembro.xlsx' }, { nome: 'Folha - rascunho.xlsx' }],
        },
      ],
    },
  };
}

export const pastaCompartilhada: Laboratorio = {
  id: 'pasta-compartilhada',
  titulo: 'Criar e mapear uma pasta compartilhada',
  resumo: 'Compartilhe a pasta do Financeiro no servidor, acerte as permissões por grupo no AD e mapeie a unidade F: no PC da usuária.',
  nivel: 'intermediario',
  icone: 'servidor',
  trilha: 'servidores',
  ordem: 6,
  historia:
    'Hoje as planilhas do Financeiro vivem no PC do João e circulam por e-mail e pendrive. Se o PC dele queimar, a empresa perde o fluxo de caixa. O gerente pediu: **"quero uma pasta do Financeiro no servidor, só o Financeiro entra, e a Ana (que acabou de chegar) precisa acessar"**.\n\nÉ para isso que serve o servidor de arquivos: um lugar só, com backup, onde quem entra é decidido por **grupo**, e não pessoa por pessoa.',
  relacionados: ['servidor-de-arquivos', 'criar-pasta-compartilhada', 'active-directory', 'windows-server', 'dns', 'tcp-udp-portas'],
  rede: () => ({
    dominio: 'empresa.local',
    dispositivos: [
      pc('ana', 'PC-ANA', [0, 0], { sessao: { usuario: 'EMPRESA\\ana', grupos: [] }, nota: 'Financeiro' }),
      pc('carlos', 'PC-CARLOS', [0, 1], { sessao: { usuario: 'EMPRESA\\carlos', grupos: ['GG-Comercial'] }, nota: 'Comercial', unidades: [{ letra: 'G:', caminho: '\\\\SRV-ARQ01\\Comercial' }] }),
      sw('sw', 'SW-CORE', [1, 0.5]),
      servidorAD(),
      servidorArquivos(),
      roteador('rt', [3, 0.5], roteadorPronto('RT-ESCRITORIO', ['192.168.1.10'])),
    ],
    cabos: [cabo('ana', 'sw'), cabo('carlos', 'sw'), cabo('ad', 'sw'), cabo('arq', 'sw'), cabo('sw', 'rt', { portaB: 'ether2' })],
  }),
  telas: {
    arq: ['pastas', 'terminal'],
    ad: ['usuarios', 'terminal'],
    ana: ['arquivos', 'sessao', 'terminal'],
    carlos: ['arquivos', 'sessao', 'terminal'],
    sw: ['portas'],
    rt: ['winbox'],
  },
  missoes: [
    {
      id: 'compartilhar',
      titulo: 'Compartilhe a pasta no servidor',
      texto: 'No **SRV-ARQ01**, compartilhe `D:\\Dados\\Financeiro` com o nome **Financeiro**, dando **Controle total** a **Usuários autenticados** no compartilhamento.',
      onde: 'arq',
      dicas: [
        'Na aba Pastas: escolha a pasta → Compartilhamento → Compartilhar esta pasta.',
        "Pelo PowerShell: New-SmbShare -Name Financeiro -Path 'D:\\Dados\\Financeiro' -FullAccess 'Usuários autenticados'",
      ],
      comando: "New-SmbShare -Name Financeiro -Path 'D:\\Dados\\Financeiro' -FullAccess 'Usuários autenticados'",
      porque:
        'Existem duas portas: a do **compartilhamento** (quem entra pela rede) e a do **NTFS** (quem mexe nos arquivos). A prática comum é abrir o compartilhamento para usuários autenticados e controlar de verdade no NTFS, que vale também para quem está logado no servidor.',
      feito: (c) => pastaFin(c).compartilhamento?.nome.toLowerCase() === 'financeiro',
    },
    {
      id: 'ntfs',
      titulo: 'Acerte as permissões NTFS',
      texto: 'Na aba **Segurança** da pasta: dê **Modificar** ao grupo **GG-Financeiro** e **tire o grupo Usuários** (senão a empresa toda lê as planilhas).',
      onde: 'arq',
      dicas: [
        'Usuários é herdado da pasta D:\\Dados. Para tirar, primeiro desabilite a herança (convertendo as permissões em explícitas).',
        'Pelo terminal: icacls D:\\Dados\\Financeiro /inheritance:d, depois /grant "EMPRESA\\GG-Financeiro:(OI)(CI)M" e /remove Usuários.',
      ],
      comando: 'icacls D:\\Dados\\Financeiro /inheritance:d\nicacls D:\\Dados\\Financeiro /grant "EMPRESA\\GG-Financeiro:(OI)(CI)M"\nicacls D:\\Dados\\Financeiro /remove Usuários',
      porque:
        'Permissão vai para o **grupo**, nunca para a pessoa. Quando alguém entra ou sai do Financeiro, você só mexe no grupo no AD e não precisa caçar pasta por pasta. Modificar deixa criar, editar e apagar, mas não mexer nas permissões.',
      feito: (c) => {
        const n = pastaFin(c).ntfs;
        return n.some((x) => semDominio(x.quem) === 'gg-financeiro' && x.nivel !== 'Leitura') && !n.some((x) => semDominio(x.quem) === 'usuários');
      },
    },
    {
      id: 'negado',
      titulo: 'Mapeie a unidade F: no PC da Ana',
      texto: 'No **PC-ANA**, mapeie `F:` para `\\\\SRV-ARQ01\\Financeiro`. (Spoiler: vai dar acesso negado, e isso é bom sinal.)',
      onde: 'ana',
      dicas: ['Aba Arquivos → Mapear unidade de rede.', 'Pelo terminal: net use F: \\\\SRV-ARQ01\\Financeiro'],
      comando: 'net use F: \\\\SRV-ARQ01\\Financeiro',
      porque: 'Acesso negado prova que a permissão está funcionando: a Ana ainda não está no GG-Financeiro. Antes de mexer, sempre descubra **quem** é a pessoa e **em quais grupos** ela está.',
      feito: (c) => mapeou(c, 'ana', false, 'acesso-negado'),
    },
    {
      id: 'grupo',
      titulo: 'Coloque a Ana no grupo do Financeiro',
      texto: 'No **SRV-AD01** (o controlador de domínio), adicione a usuária **ana** ao grupo **GG-Financeiro**.',
      onde: 'ad',
      dicas: ['Aba Usuários do AD → Ana Souza → Membro de → Adicionar.', 'Pelo terminal: Add-ADGroupMember -Identity GG-Financeiro -Members ana'],
      comando: 'Add-ADGroupMember -Identity GG-Financeiro -Members ana',
      porque: 'O grupo é a chave: a Ana passa a valer para tudo que o GG-Financeiro pode, em qualquer servidor.',
      feito: (c) => achar(c, 'ad').servidor!.ad!.usuarios.find((u) => u.login === 'ana')!.grupos.includes('GG-Financeiro'),
    },
    {
      id: 'ainda',
      titulo: 'Tente de novo no PC da Ana',
      texto: 'Volte ao **PC-ANA** e tente mapear o F: outra vez. Funcionou? Rode `whoami /groups` e procure o GG-Financeiro.',
      onde: 'ana',
      dicas: ['Os grupos da pessoa são lidos quando ela faz logon, e não a cada acesso.'],
      comando: 'whoami /groups',
      porque:
        'Ainda negado! O Windows pega a lista de grupos no **logon** (vem no "crachá" Kerberos) e usa essa lista até a pessoa sair. Mudou o grupo? A pessoa precisa fazer logoff e logon.',
      feito: (c) => mapeou(c, 'ana', false) || houve(c, (e) => (e.tipo === 'whoami' || e.tipo === 'logon') && e.disp === 'ana'),
    },
    {
      id: 'logon',
      titulo: 'Logoff, logon e mapeie',
      texto: 'Faça a Ana **sair e entrar de novo** e mapeie o `F:`.',
      onde: 'ana',
      dicas: ['Aba Sessão → Sair e entrar de novo. Ou digite logoff no terminal.', 'Depois: net use F: \\\\SRV-ARQ01\\Financeiro'],
      comando: 'logoff\nnet use F: \\\\SRV-ARQ01\\Financeiro',
      porque: 'Novo logon, novo crachá com o GG-Financeiro dentro. No dia a dia, depois de mudar um grupo, peça para a pessoa reiniciar ou sair e entrar.',
      feito: (c) => (achar(c, 'ana').unidades ?? []).some((u) => /\\financeiro$/i.test(u.caminho)),
    },
    {
      id: 'arquivo',
      titulo: 'Salve um arquivo na pasta',
      texto: 'No **PC-ANA**, abra a unidade do Financeiro na aba Arquivos e crie um arquivo novo.',
      onde: 'ana',
      dicas: ['Clique na unidade mapeada e use o botão Novo arquivo.'],
      porque: 'Ela grava porque o GG-Financeiro tem Modificar. A partir de agora o arquivo está no servidor: entra no backup e todo o setor enxerga a versão certa.',
      feito: (c) => houve(c, (e) => e.tipo === 'arquivo' && e.disp === 'ana' && !!e.ok),
    },
    {
      id: 'carlos',
      titulo: 'Confira que o Comercial não entra',
      texto: 'No **PC-CARLOS** (Comercial), tente abrir `\\\\SRV-ARQ01\\Financeiro`.',
      onde: 'carlos',
      dicas: ['Mapeie qualquer letra livre, como H:.'],
      comando: 'net use H: \\\\SRV-ARQ01\\Financeiro',
      porque: 'Teste sempre os dois lados: quem deve entrar entra, **quem não deve fica de fora**. Se o Carlos entrasse, o grupo Usuários ainda estaria na pasta.',
      feito: (c) => mapeou(c, 'carlos', false, 'acesso-negado'),
    },
  ],
  conclusao:
    'Você montou o ciclo inteiro de uma pasta de setor: **compartilhamento aberto para autenticados, NTFS por grupo, usuário no grupo do AD, logon novo e teste dos dois lados**. É o procedimento [[criar-pasta-compartilhada]] na prática. Lembre: arquivo no servidor só está seguro se o servidor tem [[backup]].',
};
