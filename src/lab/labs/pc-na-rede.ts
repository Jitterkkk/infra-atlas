import { achar, cabo, houve, internet, pc, roteador, roteadorPronto, sw } from '../montar';
import type { Laboratorio } from '../tipos';

export const pcNaRede: Laboratorio = {
  id: 'pc-na-rede',
  titulo: 'Ligar um PC novo na rede',
  resumo: 'Do cabo desligado até navegar: veja o PC pedir IP ao DHCP e teste cada etapa como um técnico.',
  nivel: 'basico',
  icone: 'pc',
  trilha: 'computadores',
  ordem: 1,
  historia:
    'Chegou um PC novo para a recepção. A recepcionista liga e diz: **"não tem internet"**. Antes de mexer em qualquer configuração, faça o que um técnico faz: confira o básico, de baixo para cima (cabo, IP, gateway, internet, DNS).',
  relacionados: ['comandos-de-rede', 'dhcp', 'endereco-ip', 'gateway', 'ping-icmp', 'dns', 'diagnostico-sem-internet'],
  rede: () => ({
    dispositivos: [
      pc('pc', 'PC-RECEPCAO', [0, 0]),
      sw('sw', 'SW-01', [1, 0]),
      roteador('rt', [2, 0], roteadorPronto('RT-ESCRITORIO')),
      internet([3, 0]),
      pc('pc2', 'PC-FINANCEIRO', [1, 1], { nota: 'já funcionando' }),
    ],
    cabos: [
      cabo('pc', 'sw', { conectado: false }),
      cabo('pc2', 'sw'),
      cabo('sw', 'rt', { portaB: 'ether2' }),
      cabo('rt', 'internet', { portaA: 'ether1' }),
    ],
  }),
  telas: {
    pc: ['terminal', 'rede'],
    pc2: ['terminal'],
    sw: ['portas'],
    rt: ['winbox'],
    internet: ['provedor'],
  },
  missoes: [
    {
      id: 'olhar',
      titulo: 'Olhe a placa de rede',
      texto: 'No terminal do **PC-RECEPCAO**, rode `ipconfig` e veja o que o Windows diz sobre a placa.',
      onde: 'pc',
      dicas: ['O terminal já está aberto embaixo do desenho da rede. Clique nele e digite.', 'Procure a linha "Estado da mídia".'],
      comando: 'ipconfig',
      porque:
        '"Mídia desconectada" quer dizer que a placa não sente nada do outro lado: cabo solto, cabo ruim ou porta do switch morta. Nenhuma configuração resolve isso. Sempre comece pela camada física.',
      feito: (c) => houve(c, (e) => e.tipo === 'ipconfig' && e.disp === 'pc' && e.alvo === 'desconectado'),
    },
    {
      id: 'cabo',
      titulo: 'Ligue o cabo de rede',
      texto: 'No desenho da rede, clique no **plugue** do cabo tracejado entre o PC e o switch. Veja o que acontece logo depois.',
      onde: 'pc',
      dicas: ['O cabo desligado aparece tracejado, com um plugue no meio.', 'Repare nas bolinhas amarelas: é o PC gritando para a rede inteira "alguém me dá um IP?".'],
      porque:
        'Assim que o cabo liga, o Windows faz o DHCP sozinho: Discover (para todos), Offer (o roteador oferece um IP), Request (o PC aceita) e Ack (o roteador confirma). É o DORA que você viu andando pelos cabos.',
      feito: (c) => !!achar(c, 'pc').ip?.ip && !achar(c, 'pc').ip?.apipa,
    },
    {
      id: 'ip',
      titulo: 'Confira o IP que o PC recebeu',
      texto: 'Rode `ipconfig /all` e ache o **endereço IPv4**, a **máscara**, o **gateway** e o **servidor DNS**.',
      onde: 'pc',
      dicas: ['O /all mostra também o MAC (endereço físico) e quem é o servidor DHCP.'],
      comando: 'ipconfig /all',
      porque:
        'O DHCP entregou o pacote completo: IP (quem eu sou), máscara (qual é o meu bairro), gateway (a porta de saída) e DNS (quem traduz nomes). Se qualquer um vier errado, algo deixa de funcionar.',
      feito: (c) => houve(c, (e) => e.tipo === 'ipconfig' && e.disp === 'pc' && !!e.ok),
    },
    {
      id: 'gateway',
      titulo: 'Teste o gateway',
      texto: 'Faça `ping` no gateway que apareceu no ipconfig.',
      onde: 'pc',
      dicas: ['O gateway é o roteador: 192.168.1.1.'],
      comando: 'ping 192.168.1.1',
      porque: 'Se o gateway responde, o PC fala com a própria rede e chega até a saída. Se não respondesse, o problema estaria dentro do escritório (cabo, switch, VLAN, IP errado).',
      feito: (c) => houve(c, (e) => e.tipo === 'ping' && e.disp === 'pc' && !!e.ok && e.alvo === '192.168.1.1'),
    },
    {
      id: 'internet',
      titulo: 'Teste a internet pelo IP',
      texto: 'Faça `ping 8.8.8.8` (um servidor do Google na internet).',
      onde: 'pc',
      dicas: ['Usar um IP, e não um nome, separa o teste de internet do teste de DNS.'],
      comando: 'ping 8.8.8.8',
      porque: 'Resposta de 8.8.8.8 prova que o roteador tem rota para fora e faz o NAT. Repare no TTL e no tempo maiores: o pacote saiu do escritório.',
      feito: (c) => houve(c, (e) => e.tipo === 'ping' && e.disp === 'pc' && !!e.ok && e.alvo === '8.8.8.8'),
    },
    {
      id: 'dns',
      titulo: 'Teste o DNS',
      texto: 'Pergunte ao DNS o IP de um site: `nslookup google.com`.',
      onde: 'pc',
      dicas: ['Também vale `ping google.com`: se o nome virar IP, o DNS funciona.'],
      comando: 'nslookup google.com',
      porque:
        'Internet por IP funcionando e por nome não é o clássico problema de DNS. Com os cinco testes você sabe exatamente em que degrau está o defeito, em vez de sair reiniciando tudo.',
      feito: (c) => houve(c, (e) => (e.tipo === 'nslookup' || e.tipo === 'ping') && e.disp === 'pc' && !!e.ok && /[a-z]/i.test(e.texto ?? e.alvo ?? '')),
    },
  ],
  conclusao:
    'Você fez o roteiro de "sem internet" inteiro: **link → IP → gateway → internet por IP → DNS**. Quando um usuário reclamar, faça nessa ordem e anote onde parou. Repita o laboratório desligando o cabo no meio, ou vá para [[diagnostico-sem-internet]] e veja o procedimento completo.',
};
