import { achar, cabo, dhcp, houve, internet, pc, roteador, roteadorPronto, sw } from '../montar';
import type { Laboratorio } from '../tipos';

export const impressoraDeRede: Laboratorio = {
  id: 'impressora-de-rede',
  titulo: 'Instalar uma impressora de rede',
  resumo: 'Ligue a impressora, fixe o IP no painel dela, teste a porta 9100 e instale no Windows até sair a página de teste.',
  nivel: 'basico',
  icone: 'impressora',
  trilha: 'computadores',
  ordem: 2,
  historia:
    'Chegou uma impressora laser nova para a recepção. O cabo já está no switch. O pedido: **"deixa ela funcionando no PC da recepção e que não pare de imprimir toda semana"**. Esse "toda semana" é a dica: impressora com IP que muda some do Windows.',
  relacionados: ['dhcp', 'endereco-ip', 'mascara-de-rede', 'ping-icmp', 'tcp-udp-portas', 'switch', 'comandos-de-rede'],
  rede: () => ({
    dispositivos: [
      pc('pc', 'PC-RECEPCAO', [0, 0]),
      sw('sw', 'SW-01', [1, 0]),
      roteador('rt', [2, 0], roteadorPronto('RT-ESCRITORIO')),
      internet([3, 0]),
      {
        id: 'imp',
        tipo: 'impressora',
        nome: 'IMP-RECEPCAO',
        pos: [1, 1],
        sistema: 'impressora',
        ligado: false,
        mac: '00:68:eb:9c:41:07',
        ip: dhcp(),
        impressora: { modelo: 'Laser M400dn', paginas: 0 },
      },
    ],
    cabos: [cabo('pc', 'sw'), cabo('imp', 'sw'), cabo('sw', 'rt', { portaB: 'ether2' }), cabo('rt', 'internet', { portaA: 'ether1' })],
  }),
  telas: {
    pc: ['impressoras', 'terminal', 'rede'],
    imp: ['painel'],
    sw: ['portas'],
    rt: ['winbox'],
    internet: ['provedor'],
  },
  missoes: [
    {
      id: 'ligar',
      titulo: 'Ligue a impressora',
      texto: 'Clique na **IMP-RECEPCAO** no desenho e aperte o botão de energia no painel dela.',
      onde: 'imp',
      dicas: ['O painel da impressora abre embaixo do desenho.'],
      porque:
        'Ela pediu IP ao DHCP como um PC e ganhou um da faixa .100 a .200. Funciona hoje, mas esse IP pode mudar quando o empréstimo vencer, e o Windows vai continuar mandando para o IP antigo.',
      feito: (c) => {
        const i = achar(c, 'imp');
        return i.ligado && !!i.ip?.ip && !i.ip.apipa;
      },
    },
    {
      id: 'fixo',
      titulo: 'Fixe o IP pelo painel',
      texto: 'No painel: **Rede → TCP/IP → Manual**. Use IP `192.168.1.50`, máscara `255.255.255.0` e gateway `192.168.1.1`.',
      onde: 'imp',
      dicas: ['O .50 fica fora da faixa do DHCP (.100 a .200), então ninguém mais vai receber esse IP.', 'Confira no ipconfig do PC: a máscara e o gateway têm que bater com os dele.'],
      porque:
        'Equipamento que os outros procuram (impressora, servidor, câmera) precisa de endereço fixo. Outra opção é a reserva no DHCP, que amarra o IP ao MAC. Anote o IP numa etiqueta na impressora.',
      feito: (c) => {
        const ip = achar(c, 'imp').ip;
        return ip?.modo === 'estatico' && ip.ip === '192.168.1.50' && ip.prefixo === 24 && ip.gateway === '192.168.1.1';
      },
    },
    {
      id: 'ping',
      titulo: 'Teste do PC até a impressora',
      texto: 'No terminal do **PC-RECEPCAO**, rode `ping 192.168.1.50`.',
      onde: 'pc',
      dicas: ['Mude para a aba Terminal na janela do PC.'],
      comando: 'ping 192.168.1.50',
      porque: 'Responder ao ping prova que o IP novo está valendo e que o PC chega na impressora pela rede. Ainda não prova que ela aceita impressão.',
      feito: (c) => houve(c, (e) => e.tipo === 'ping' && e.disp === 'pc' && !!e.ok && e.alvo === '192.168.1.50'),
    },
    {
      id: 'porta',
      titulo: 'Teste a porta de impressão',
      texto: 'Impressora de rede recebe os trabalhos na porta TCP **9100**. Teste com `Test-NetConnection`.',
      onde: 'pc',
      dicas: ['Test-NetConnection <ip> -Port <porta>'],
      comando: 'Test-NetConnection 192.168.1.50 -Port 9100',
      porque: 'TcpTestSucceeded True quer dizer que o serviço de impressão está escutando. Ping bom com porta fechada é firewall ou serviço desligado, nunca "rede".',
      feito: (c) => houve(c, (e) => e.tipo === 'tcp' && e.disp === 'pc' && !!e.ok && e.alvo === '192.168.1.50:9100'),
    },
    {
      id: 'instalar',
      titulo: 'Adicione a impressora no Windows',
      texto: 'Na aba **Impressoras** do PC: Adicionar → "A impressora que eu quero não está na lista" → por **endereço TCP/IP** → `192.168.1.50`.',
      onde: 'pc',
      dicas: ['Adicionar pelo IP é mais confiável que deixar o Windows procurar sozinho.'],
      porque: 'O Windows cria uma "porta TCP/IP" apontando para 192.168.1.50:9100. É por isso que o IP não pode mudar: a porta fica gravada no PC.',
      feito: (c) => (achar(c, 'pc').impressoras ?? []).some((i) => i.ip === '192.168.1.50'),
    },
    {
      id: 'teste',
      titulo: 'Imprima a página de teste',
      texto: 'Clique em **Imprimir página de teste** e veja a folha sair na impressora.',
      onde: 'pc',
      dicas: ['O botão aparece ao lado da impressora instalada.'],
      porque: 'A página de teste fecha o chamado com prova: saiu papel. Tire uma foto dela com o IP e mande no chamado.',
      feito: (c) => houve(c, (e) => e.tipo === 'impressao' && !!e.ok),
    },
  ],
  conclusao:
    'Impressora entregue do jeito certo: **IP fixo fora da faixa do DHCP, testada com ping e porta 9100, instalada pelo IP e com página de teste**. Se um dia ela "sumir", comece pelo ping no IP dela e pelo [[dhcp]] (alguém mudou a faixa?).',
};
