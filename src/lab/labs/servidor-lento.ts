import { caminhoDe, instancias, instanciasAbertas, processo, uso } from '../desempenho';
import { achar, cabo, fixo, houve, pc, roteador, roteadorPronto, sw } from '../montar';
import type { Contexto, Desempenho, Laboratorio, ProcessoWin } from '../tipos';

const RELATORIO = '\\ERP\\Relatorio fiscal';
/** 09:12 da manhã. */
const AGORA = 9 * 3600 + 12 * 60;

const app = (c: Contexto) => achar(c, 'app');
const de = (c: Contexto) => app(c).servidor!.desempenho!;
const cpu = (c: Contexto) => uso(app(c)).cpu;
const sqlNoAr = (c: Contexto) => !!app(c).servidor!.servicos.find((s) => s.nome === 'MSSQLSERVER')?.rodando;

function desempenho(): Desempenho {
  const base = { relogio: AGORA, boot: AGORA - (12 * 86400 + 3 * 3600 + 41 * 60), nucleos: 4 };
  const P = (p: Omit<ProcessoWin, 'cpuSeg'>) => processo(base, p);
  const win = { usuario: 'SISTEMA', grupo: 'windows' as const, critico: true };
  const d: Desempenho = {
    ...base,
    dia: '15/12/2026',
    ghz: 2.1,
    memGB: 16,
    proximoPid: 7316,
    historico: [],
    erp: { nome: 'ERP', banco: 'MSSQLSERVER' },
    processos: [
      P({ pid: 4, imagem: 'System', descricao: 'Sistema', ...win, cpu: 0.3, memMB: 0.1 }),
      P({ pid: 92, imagem: 'Registry', descricao: 'Registry', ...win, cpu: 0, memMB: 31 }),
      P({ pid: 352, imagem: 'smss.exe', descricao: 'Gerenciador de sessão do Windows', ...win, cpu: 0, memMB: 1.1 }),
      P({ pid: 468, imagem: 'csrss.exe', descricao: 'Processo do Tempo de Execução Cliente-Servidor', ...win, cpu: 0.1, memMB: 2.2 }),
      P({ pid: 544, imagem: 'wininit.exe', descricao: 'Aplicativo de inicialização do Windows', ...win, cpu: 0, memMB: 1.6 }),
      P({ pid: 612, imagem: 'services.exe', descricao: 'Aplicativo de Serviços e Controlador', ...win, cpu: 0.1, memMB: 6.4 }),
      P({ pid: 628, imagem: 'lsass.exe', descricao: 'Processo da Autoridade de Segurança Local', ...win, cpu: 0.2, memMB: 14 }),
      P({ pid: 652, imagem: 'winlogon.exe', descricao: 'Aplicativo de Logon do Windows', ...win, cpu: 0, memMB: 2.9 }),
      P({ pid: 896, imagem: 'svchost.exe', descricao: 'Host de Serviço: Inicializador de Processos de Servidor DCOM', usuario: 'SISTEMA', grupo: 'windows', cpu: 0.1, memMB: 12 }),
      P({ pid: 1012, imagem: 'dwm.exe', descricao: 'Gerenciador de Janelas da Área de Trabalho', usuario: 'DWM-2', grupo: 'windows', cpu: 0.2, memMB: 38 }),
      P({ pid: 1340, imagem: 'svchost.exe', descricao: 'Host de Serviço: Agendador de Tarefas', usuario: 'SISTEMA', grupo: 'windows', cpu: 0.1, memMB: 9.2 }),
      P({ pid: 1488, imagem: 'svchost.exe', descricao: 'Host de Serviço: Serviço de Rede', usuario: 'SERVIÇO DE REDE', grupo: 'windows', cpu: 0.2, memMB: 16 }),
      P({ pid: 1736, imagem: 'svchost.exe', descricao: 'Host de Serviço: Instrumentação de Gerenciamento do Windows', usuario: 'SISTEMA', grupo: 'windows', cpu: 0.3, memMB: 22 }),
      P({ pid: 2216, imagem: 'MsMpEng.exe', descricao: 'Antimalware Service Executable', usuario: 'SISTEMA', grupo: 'segundo-plano', cpu: 1.2, memMB: 214, critico: true }),
      P({ pid: 2380, imagem: 'sqlservr.exe', descricao: 'SQL Server Windows NT - 64 Bit', usuario: 'MSSQLSERVER', grupo: 'segundo-plano', cpu: 7, memMB: 5820, discoMBs: 3.5, servico: 'MSSQLSERVER' }),
      P({ pid: 2412, imagem: 'SQLAGENT.EXE', descricao: 'SQL Server Agent Service', usuario: 'SQLSERVERAGENT', grupo: 'segundo-plano', cpu: 0.1, memMB: 38, servico: 'SQLSERVERAGENT' }),
      P({ pid: 2604, imagem: 'erpapp.exe', descricao: 'Servidor de aplicação do ERP', usuario: 'svc-erp', grupo: 'segundo-plano', cpu: 2.4, memMB: 410, servico: 'ERPApp' }),
      P({ pid: 3120, imagem: 'w3wp.exe', descricao: 'Processo de Trabalho do IIS', usuario: 'ERPPool', grupo: 'segundo-plano', cpu: 2.8, memMB: 640 }),
      P({ pid: 4528, imagem: 'explorer.exe', descricao: 'Windows Explorer', usuario: 'Administrador', grupo: 'windows', cpu: 0.1, memMB: 72 }),
      P({ pid: 5960, imagem: 'Taskmgr.exe', descricao: 'Gerenciador de Tarefas', usuario: 'Administrador', grupo: 'app', cpu: 0.7, memMB: 41 }),
      P({ pid: 6144, imagem: 'powershell.exe', descricao: 'Windows PowerShell', usuario: 'Administrador', grupo: 'app', cpu: 0.1, memMB: 68 }),
    ],
    tarefas: [
      {
        pasta: '\\ERP\\',
        nome: 'Relatorio fiscal',
        autor: 'EMPRESA\\fornecedor.erp',
        descricao: 'Gera o relatório fiscal do dia anterior para o Financeiro.',
        usuario: 'svc-erp',
        programa: 'C:\\ERP\\bin\\relatorio.exe',
        argumentos: '/fiscal /dia-anterior',
        gatilho: { tipo: 'uma-vez', data: '15/12/2026', hora: '08:40', repetirMin: 5 },
        regra: 'paralelo',
        habilitada: true,
        resultado: '0x0',
        imagem: 'relatorio.exe',
        descricaoImagem: 'Relatório fiscal - ERP',
        cpu: 25,
        memMB: 780,
        duracao: 12 * 60,
        historico: [
          { hora: -(6 * 3600 + 7 * 60), id: 140, texto: 'Tarefa registrada atualizada por EMPRESA\\fornecedor.erp' },
          { hora: -(6 * 3600 + 9 * 60), id: 102, texto: 'Tarefa concluída' },
          { hora: -(6 * 3600 + 13 * 60), id: 100, texto: 'Tarefa iniciada (execução manual)' },
          { hora: -(23 * 3600 + 56 * 60), id: 102, texto: 'Tarefa concluída' },
          { hora: -(24 * 3600), id: 100, texto: 'Tarefa iniciada' },
        ],
      },
      {
        pasta: '\\ERP\\',
        nome: 'Backup do banco',
        autor: 'EMPRESA\\Administrador',
        descricao: 'Backup completo do banco do ERP.',
        usuario: 'SISTEMA',
        programa: 'C:\\Program Files\\Microsoft SQL Server\\Client SDK\\ODBC\\170\\Tools\\Binn\\SQLCMD.EXE',
        argumentos: '-S . -i C:\\ERP\\scripts\\backup.sql',
        gatilho: { tipo: 'diario', data: '01/03/2025', hora: '01:00' },
        regra: 'nao-iniciar',
        habilitada: true,
        ultima: 3600,
        resultado: '0x0',
        imagem: 'SQLCMD.EXE',
        descricaoImagem: 'T-SQL execution command line utility',
        cpu: 6,
        memMB: 40,
        duracao: 40 * 60,
        historico: [
          { hora: 3600 + 38 * 60, id: 102, texto: 'Tarefa concluída' },
          { hora: 3600, id: 100, texto: 'Tarefa iniciada' },
        ],
      },
      {
        pasta: '\\Microsoft\\Windows\\Windows Defender\\',
        nome: 'Windows Defender Scheduled Scan',
        autor: 'Microsoft Corporation',
        descricao: 'Verificação periódica do Microsoft Defender Antivírus.',
        usuario: 'SISTEMA',
        programa: 'C:\\ProgramData\\Microsoft\\Windows Defender\\Platform\\4.18.24090.11-0\\MpCmdRun.exe',
        argumentos: 'Scan -ScheduleJob -ScanTrigger 55',
        gatilho: { tipo: 'diario', data: '01/03/2025', hora: '03:00' },
        regra: 'nao-iniciar',
        habilitada: true,
        ultima: 3 * 3600,
        resultado: '0x0',
        imagem: 'MpCmdRun.exe',
        descricaoImagem: 'Microsoft Malware Protection Command Line Utility',
        cpu: 10,
        memMB: 30,
        duracao: 25 * 60,
        historico: [{ hora: 3 * 3600, id: 100, texto: 'Tarefa iniciada' }],
      },
    ],
  };
  instanciasAbertas(d, RELATORIO, ['08:40', '08:45', '08:50', '08:55', '09:00', '09:05', '09:10']);
  return d;
}

export const servidorLento: Laboratorio = {
  id: 'servidor-lento',
  titulo: 'O sistema está lento',
  resumo: 'Todo mundo reclama que o ERP está "uma carroça". Descarte a rede, ache o processo no Gerenciador de Tarefas, descubra a tarefa agendada que empilha cópias e conserte a causa.',
  nivel: 'intermediario',
  icone: 'servidor',
  trilha: 'servidores',
  ordem: 7.2,
  historia:
    '9h12. O Financeiro liga: **"o sistema está muito lento desde que cheguei, cada tela leva meio minuto"**. Compras diz o mesmo. Ninguém mudou nada no PC.\n\nO ERP roda no **SRV-APP01** (Windows Server, 4 vCPU, 16 GB): o IIS publica as telas e o SQL Server guarda os dados. Ontem à tarde o fornecedor do ERP esteve conectado no servidor "testando o relatório fiscal".',
  conclusao:
    'Causa: o fornecedor mudou a tarefa **Relatorio fiscal** para repetir a cada 5 minutos, com cópias em paralelo, e esqueceu assim. Duas cópias travam no mesmo registro do banco e nenhuma termina: às 9h já eram sete brigando pela CPU. Você **mediu** antes de mexer, achou o processo, foi atrás de **quem o abria**, corrigiu o agendamento e só depois limpou as cópias. No registro do chamado: CPU de 100% para ~15%, ERP de 38 s para menos de 1 s, e a recomendação de que mudanças em tarefas de produção passem pela TI.',
  relacionados: ['servidor-lento', 'desempenho-de-servidor', 'servicos-do-sistema', 'windows-server', 'ping-icmp', 'logs-do-sistema'],
  rede: () => ({
    dispositivos: [
      pc('fin', 'PC-FINANCEIRO', [0, 0], { sessao: { usuario: 'EMPRESA\\joao', grupos: ['GG-Financeiro'] }, nota: 'reclamando' }),
      pc('compras', 'PC-COMPRAS', [0, 1], { sessao: { usuario: 'EMPRESA\\marina', grupos: [] }, nota: 'reclamando' }),
      sw('sw', 'SW-CORE', [1, 0.5]),
      {
        id: 'app',
        tipo: 'servidor',
        nome: 'SRV-APP01',
        pos: [2, 0],
        sistema: 'windows-server',
        ligado: true,
        mac: '00:15:5d:01:0a:10',
        ip: fixo('192.168.1.10', '192.168.1.1', ['192.168.1.1']),
        nota: 'ERP (IIS + SQL)',
        servidor: {
          servicos: [
            { nome: 'MSSQLSERVER', exibicao: 'SQL Server (MSSQLSERVER)', porta: 1433, rodando: true },
            { nome: 'SQLSERVERAGENT', exibicao: 'SQL Server Agent (MSSQLSERVER)', rodando: true },
            { nome: 'W3SVC', exibicao: 'Serviço de Publicação na World Wide Web', porta: 80, rodando: true },
            { nome: 'ERPApp', exibicao: 'Servidor de aplicação do ERP', porta: 8080, rodando: true },
            { nome: 'Schedule', exibicao: 'Agendador de Tarefas', rodando: true },
            { nome: 'WinDefend', exibicao: 'Serviço Microsoft Defender Antivírus', rodando: true },
            { nome: 'LanmanServer', exibicao: 'Servidor', porta: 445, rodando: true },
            { nome: 'WinRM', exibicao: 'Gerenciamento Remoto do Windows (WS-Management)', porta: 5985, rodando: true },
          ],
          discos: [
            { letra: 'C', rotulo: 'Sistema', totalGB: 120, usadoGB: 58.1 },
            { letra: 'D', rotulo: 'Dados', totalGB: 500, usadoGB: 231.6 },
          ],
          pastas: [],
          eventos: [
            { hora: '14/12 17:52:41', id: 4698, nivel: 'Informações', fonte: 'Microsoft-Windows-Security-Auditing', mensagem: 'Uma tarefa agendada foi atualizada: \\ERP\\Relatorio fiscal (por EMPRESA\\fornecedor.erp).' },
            { hora: '14/12 17:31:09', id: 4624, nivel: 'Informações', fonte: 'Microsoft-Windows-Security-Auditing', mensagem: 'Logon bem-sucedido: EMPRESA\\fornecedor.erp (tipo 10, Área de Trabalho Remota).' },
            { hora: '14/12 01:38:12', id: 18264, nivel: 'Informações', fonte: 'MSSQLSERVER', mensagem: "Backup do banco de dados 'ERP' concluído." },
          ],
          desempenho: desempenho(),
        },
      },
      roteador('rt', [3, 0.5], roteadorPronto('RT-ESCRITORIO')),
    ],
    cabos: [cabo('fin', 'sw'), cabo('compras', 'sw'), cabo('app', 'sw'), cabo('sw', 'rt', { portaB: 'ether2' })],
  }),
  telas: {
    fin: ['navegador', 'terminal'],
    compras: ['navegador', 'terminal'],
    app: ['tarefas', 'agendador', 'terminal', 'painel'],
    sw: ['portas'],
    rt: ['winbox'],
  },
  missoes: [
    {
      id: 'usuario',
      titulo: 'Veja o que o usuário vê',
      texto: 'No **PC-FINANCEIRO**, abra o ERP no navegador: o atalho da área de trabalho aponta para `http://192.168.1.10`.',
      onde: 'fin',
      dicas: ['Aba Navegador do PC-FINANCEIRO, digite 192.168.1.10 na barra de endereço.'],
      porque:
        'A tela leva mais de 30 segundos. Ver com os próprios olhos conta muito: "lento" pode ser uma tela só, o login, ou tudo. Aqui é tudo, e para dois setores ao mesmo tempo: quando vários usuários reclamam da mesma coisa, o suspeito é o **servidor**, não o PC de cada um.',
      feito: (c) => houve(c, (e) => e.tipo === 'navegar' && e.disp === 'fin' && e.texto === 'erp'),
    },
    {
      id: 'rede',
      titulo: 'A rede é a culpada?',
      texto: 'Ainda no **PC-FINANCEIRO**, teste a rede até o servidor com `ping`.',
      onde: 'fin',
      dicas: ['ping 192.168.1.10', 'Olhe o tempo de cada resposta e a perda no final.'],
      comando: 'ping 192.168.1.10',
      porque:
        'Respostas em menos de 1 ms e 0% de perda: a rede está ótima. **Lento não é sinônimo de rede ruim.** Ping bom com sistema lento aponta para dentro do servidor: CPU, memória ou disco ([[desempenho-de-servidor]]).',
      feito: (c) => houve(c, (e) => e.tipo === 'ping' && e.disp === 'fin' && !!e.ok && e.alvo === '192.168.1.10'),
    },
    {
      id: 'medir',
      titulo: 'Meça o servidor agora',
      texto: 'No **SRV-APP01**, abra o **Gerenciador de Tarefas** e vá na aba **Desempenho**. Pelo terminal, o mesmo número sai do `Get-Counter`.',
      onde: 'app',
      dicas: ['Clique no SRV-APP01 no desenho; a primeira aba é o Gerenciador de Tarefas.', 'No Windows em português, o contador é "\\Processador(_Total)\\% tempo de processador".'],
      comando: 'Get-Counter "\\Processador(_Total)\\% tempo de processador"',
      porque:
        'CPU em **100%** e memória perto de 90%. E o gráfico mostra que não é um pico: está colado no teto. Medir **durante** o problema vale ouro: reiniciar o servidor "para ver se melhora" apagaria todas as pistas. Agora falta saber **quem** está comendo a CPU.',
      feito: (c) => houve(c, (e) => e.disp === 'app' && ((e.tipo === 'tarefas-ver' && e.alvo === 'desempenho') || (e.tipo === 'contador' && (e.alvo ?? '').includes('processador')))),
    },
    {
      id: 'culpado',
      titulo: 'Ache quem está comendo a CPU',
      texto: 'Na aba **Processos**, clique no título da coluna **CPU** para ordenar (ou use a aba **Detalhes**). Pelo terminal, `Get-Process` mostra os processos pelo nome.',
      onde: 'app',
      dicas: [
        'Repare em quantas linhas iguais aparecem no topo.',
        'No Get-Process, a coluna CPU(s) é o tempo de CPU somado desde que o processo abriu, não o uso de agora: o SQL Server, ligado há 12 dias, aparece no topo mesmo usando pouco.',
      ],
      comando: 'Get-Process relatorio',
      porque:
        'Sete cópias do **relatorio.exe**, cada uma pegando um pedaço da CPU. É o relatório fiscal do ERP, que deveria rodar **uma vez por noite**. Na aba Detalhes elas rodam como **svc-erp**, a conta de serviço do ERP: não foi um usuário que abriu, foi alguma coisa automática. Matar agora seria enxugar gelo: primeiro descubra o que abre o programa.',
      feito: (c) =>
        houve(
          c,
          (e) =>
            e.disp === 'app' &&
            ((e.tipo === 'tarefas-ver' && ((e.alvo === 'processos' && e.texto === 'cpu') || e.alvo === 'detalhes')) || (e.tipo === 'processos' && (e.texto ?? '').split(',').includes('relatorio'))),
        ),
    },
    {
      id: 'agendamento',
      titulo: 'Corrija o que abre o relatório',
      texto:
        'Abra o **Agendador de Tarefas**, pasta **ERP**, tarefa **Relatorio fiscal**. Veja as abas **Disparadores** e **Configurações**, e deixe o disparador como o relatório precisa: **diariamente às 23:00, sem repetir**.',
      onde: 'app',
      dicas: [
        'Agendador de Tarefas → Biblioteca do Agendador de Tarefas → ERP → Relatorio fiscal → aba Disparadores → Editar.',
        'Desabilitar a tarefa resolve hoje, mas o Financeiro precisa do relatório toda noite: corrija o horário.',
        'Pelo terminal: Set-ScheduledTask com -Trigger (New-ScheduledTaskTrigger -Daily -At 23:00).',
      ],
      comando: 'Set-ScheduledTask -TaskPath "\\ERP\\" -TaskName "Relatorio fiscal" -Trigger (New-ScheduledTaskTrigger -Daily -At 23:00)',
      porque:
        'Ontem o fornecedor deixou a tarefa disparando **a cada 5 minutos**, com a regra **Executar uma nova instância em paralelo**. De dia o relatório leva 12 minutos, e duas cópias travam no mesmo registro do banco: nenhuma termina e a cada 5 minutos entra mais uma. Com o disparador certo, nenhuma cópia nova abre. Boa prática: em **Configurações**, troque a regra para **Não iniciar uma nova instância**; se um dia o relatório atrasar, ele não empilha.',
      feito: (c) => {
        const t = de(c).tarefas.find((x) => caminhoDe(x) === RELATORIO)!;
        return t.habilitada && t.gatilho.tipo === 'diario' && !t.gatilho.repetirMin && t.gatilho.hora === '23:00';
      },
    },
    {
      id: 'liberar',
      titulo: 'Libere a CPU',
      texto: 'Agora feche as cópias presas do relatório: no Agendador, **Finalizar**; no Gerenciador de Tarefas, **Finalizar tarefa** em cada uma; ou pelo terminal.',
      onde: 'app',
      dicas: ['Stop-Process -Name relatorio (sem o .exe)', 'Cuidado para não finalizar o sqlservr.exe: é o banco do ERP.'],
      comando: 'Stop-Process -Name relatorio',
      porque:
        'A CPU cai para uns 15% na hora e a memória volta para metade. Repare na ordem: **primeiro a causa** (o agendamento), **depois o efeito** (as cópias). Se você matasse os processos antes, em 5 minutos a tarefa abriria outra cópia e o chamado voltaria antes do almoço.',
      feito: (c) => !instancias(de(c), RELATORIO).length && cpu(c) < 50 && sqlNoAr(c),
    },
    {
      id: 'confirmar',
      titulo: 'Confirme com o usuário',
      texto: 'Volte no **PC-FINANCEIRO** e abra o ERP de novo.',
      onde: 'fin',
      dicas: ['Recarregue a página (ou digite o endereço de novo).', 'Se aparecer erro de banco, o SQL Server foi parado: Start-Service MSSQLSERVER no servidor.'],
      porque:
        'Resposta em menos de 1 segundo. Só feche o chamado depois que o usuário confirmar, e registre com números: **CPU de 100% para ~15%, ERP de 38 s para 0,4 s**, a causa (agendamento alterado no teste do fornecedor) e a recomendação de que mudança em tarefa de produção passe pela TI ([[servidor-lento]]).',
      feito: (c) => cpu(c) < 50 && sqlNoAr(c) && houve(c, (e) => e.tipo === 'navegar' && e.disp === 'fin' && e.texto === 'erp'),
    },
  ],
};
