import { achar, cabo, houve, internet, pc, roteador, roteadorVazio, sw } from '../montar';
import type { Laboratorio } from '../tipos';

const rt = (c: Parameters<Laboratorio['missoes'][number]['feito']>[0]) => achar(c, 'rt').roteador!;

export const roteadorDoZero: Laboratorio = {
  id: 'roteador-do-zero',
  titulo: 'Configurar um MikroTik do zero',
  resumo: 'Roteador zerado, link do provedor na mão: IP, rota, DNS, DHCP e NAT, comando por comando, até o PC navegar.',
  nivel: 'intermediario',
  icone: 'roteador',
  trilha: 'roteadores',
  ordem: 5,
  historia:
    'Uma loja nova vai abrir. O provedor instalou o link e mandou os dados (clique na **Internet** no desenho para ver). O MikroTik está **zerado** e o PC da loja ficou com um IP 169.254.x.x, porque ninguém entrega IP ainda. Configure o roteador pelo terminal até o PC navegar.',
  relacionados: ['configuracao-basica-roteador', 'mikrotik-routeros', 'roteador', 'gateway', 'dhcp', 'nat', 'dns', 'tabela-de-roteamento'],
  rede: () => ({
    dispositivos: [
      pc('pc', 'PC-LOJA', [0, 0]),
      sw('sw', 'SW-LOJA', [1, 0]),
      roteador('rt', [2, 0], roteadorVazio()),
      internet([3, 0]),
    ],
    cabos: [cabo('pc', 'sw'), cabo('sw', 'rt', { portaB: 'ether2' }), cabo('rt', 'internet', { portaA: 'ether1' })],
  }),
  telas: {
    rt: ['terminal', 'winbox'],
    pc: ['terminal', 'rede'],
    sw: ['portas'],
    internet: ['provedor'],
  },
  missoes: [
    {
      id: 'nome',
      titulo: 'Dê um nome ao roteador',
      texto: 'No terminal do **MikroTik**, mude a identidade para `RT-LOJA`.',
      onde: 'rt',
      dicas: ['O menu é /system identity e o comando é set.', 'Repare que o prompt muda: [admin@RT-LOJA].'],
      comando: '/system identity set name=RT-LOJA',
      porque: 'Parece bobagem, mas quando você tiver 30 roteadores abertos no WinBox e no Zabbix, o nome é o que evita configurar o cliente errado.',
      feito: (c) => rt(c).identidade.toLowerCase() !== 'mikrotik',
    },
    {
      id: 'wan',
      titulo: 'Coloque o IP do provedor na WAN',
      texto: 'O link do provedor está na **ether1**. Dados do provedor: IP `203.0.113.2/30`.',
      onde: 'rt',
      dicas: ['/ip address add address=... interface=...', 'Confira depois com /ip address print.'],
      comando: '/ip address add address=203.0.113.2/30 interface=ether1 comment=WAN',
      porque: 'O /30 é uma rede de só 2 IPs úteis: um do provedor (203.0.113.1) e um seu (203.0.113.2). É o "cabo" lógico entre você e a operadora.',
      feito: (c) => rt(c).enderecos.some((e) => e.ip === '203.0.113.2' && e.interface === 'ether1' && e.prefixo === 30),
    },
    {
      id: 'rota',
      titulo: 'Crie a rota padrão e teste',
      texto: 'Diga ao roteador que tudo que não for da rede local vai para o gateway do provedor (`203.0.113.1`). Depois teste com `/ping 8.8.8.8`.',
      onde: 'rt',
      dicas: ['Rota padrão é dst-address=0.0.0.0/0 (no MikroTik é o padrão se você não informar).', 'Antes da rota, o /ping 8.8.8.8 dá "no route to host". Teste antes e depois!'],
      comando: '/ip route add gateway=203.0.113.1\n/ping 8.8.8.8',
      porque: 'Sem rota padrão o roteador só conhece as redes ligadas nele. A rota 0.0.0.0/0 é o "se não sei para onde vai, manda para o provedor".',
      feito: (c) => houve(c, (e) => e.tipo === 'ping' && e.disp === 'rt' && !!e.ok && e.alvo === '8.8.8.8'),
    },
    {
      id: 'dns',
      titulo: 'Configure o DNS do roteador',
      texto: 'Use `1.1.1.1` e `8.8.8.8` e **permita que a rede pergunte ao roteador** (allow-remote-requests).',
      onde: 'rt',
      dicas: ['/ip dns set servers=... allow-remote-requests=yes'],
      comando: '/ip dns set servers=1.1.1.1,8.8.8.8 allow-remote-requests=yes',
      porque: 'Com allow-remote-requests=yes o roteador vira o DNS da rede e guarda as respostas em cache. Sem ele, quem perguntar ao roteador recebe "Query refused".',
      feito: (c) => rt(c).dns.servidores.length > 0 && rt(c).dns.remoto,
    },
    {
      id: 'lan',
      titulo: 'Coloque o IP da rede local na LAN',
      texto: 'A rede da loja (switch) está na **ether2**. Ela vai ser `192.168.1.0/24` e o roteador é o `.1`.',
      onde: 'rt',
      dicas: ['Mesmo comando da WAN, outra interface.'],
      comando: '/ip address add address=192.168.1.1/24 interface=ether2 comment=LAN',
      porque: 'Esse IP é o gateway que os PCs vão usar. Em todo escritório do Atlas o padrão é o .1 da rede.',
      feito: (c) => rt(c).enderecos.some((e) => e.ip === '192.168.1.1' && e.interface === 'ether2' && e.prefixo === 24),
    },
    {
      id: 'pool',
      titulo: 'Prepare o DHCP: faixa e dados da rede',
      texto: 'Crie a faixa de IPs que o DHCP pode entregar (`.100` a `.200`) e diga qual gateway e DNS ele entrega junto.',
      onde: 'rt',
      dicas: [
        'Faixa: /ip pool add name=pool-lan ranges=192.168.1.100-192.168.1.200',
        'Dados: /ip dhcp-server network add address=192.168.1.0/24 gateway=192.168.1.1 dns-server=192.168.1.1',
      ],
      comando: '/ip pool add name=pool-lan ranges=192.168.1.100-192.168.1.200\n/ip dhcp-server network add address=192.168.1.0/24 gateway=192.168.1.1 dns-server=192.168.1.1',
      porque: 'Deixar de .2 a .99 fora da faixa reserva espaço para IP fixo (servidores, impressoras, câmeras) sem risco de conflito.',
      feito: (c) => rt(c).pools.length > 0 && rt(c).dhcpRedes.some((n) => !!n.gateway),
    },
    {
      id: 'dhcp',
      titulo: 'Ligue o servidor DHCP na LAN',
      texto: 'Crie o servidor DHCP na **ether2** usando a faixa que você criou. Olhe o PC no desenho logo depois.',
      onde: 'rt',
      dicas: ['/ip dhcp-server add name=dhcp-lan interface=... address-pool=...', 'Depois veja quem pegou IP: /ip dhcp-server lease print'],
      comando: '/ip dhcp-server add name=dhcp-lan interface=ether2 address-pool=pool-lan',
      porque: 'O PC estava pedindo IP desde o começo e ninguém respondia, por isso o 169.254. Agora o roteador responde e o Windows troca de IP sozinho.',
      feito: (c) => {
        const ip = achar(c, 'pc').ip;
        return !!ip?.ip && !ip.apipa && ip.ip.startsWith('192.168.1.');
      },
    },
    {
      id: 'sem-nat',
      titulo: 'Teste a internet no PC',
      texto: 'No terminal do **PC-LOJA**, rode `ping 8.8.8.8`. Repare no resultado.',
      onde: 'pc',
      dicas: ['O roteador pinga a internet, mas e o PC?'],
      comando: 'ping 8.8.8.8',
      porque:
        'O pacote sai com origem 192.168.1.x, um IP particular. Na internet ninguém sabe voltar para ele, então a resposta nunca chega: "Esgotado o tempo limite". Falta o NAT.',
      feito: (c) => houve(c, (e) => e.tipo === 'ping' && e.disp === 'pc' && e.alvo === '8.8.8.8') || houve(c, (e) => e.tipo === 'ros' && /nat/.test(e.texto ?? '')),
    },
    {
      id: 'nat',
      titulo: 'Crie o NAT e teste de novo',
      texto: 'Crie a regra de **masquerade** saindo pela ether1 e repita o `ping 8.8.8.8` no PC.',
      onde: 'rt',
      dicas: ['/ip firewall nat add chain=srcnat out-interface=ether1 action=masquerade'],
      comando: '/ip firewall nat add chain=srcnat out-interface=ether1 action=masquerade',
      porque: 'O masquerade troca a origem do pacote pelo IP público da WAN (203.0.113.2) e anota a troca para desfazer na volta. É assim que uma rede inteira sai por um IP só.',
      feito: (c) => houve(c, (e) => e.tipo === 'ping' && e.disp === 'pc' && !!e.ok && e.alvo === '8.8.8.8'),
    },
    {
      id: 'nome-site',
      titulo: 'Teste o DNS no PC',
      texto: 'No PC, rode `nslookup google.com`. Quem respondeu?',
      onde: 'pc',
      dicas: ['O PC recebeu o DNS 192.168.1.1 do DHCP. Se der "Query refused", confira o allow-remote-requests.'],
      comando: 'nslookup google.com',
      porque: 'Pronto: o PC pegou IP, sai para a internet e traduz nomes. Para guardar o que você fez, rode /export no roteador: é o backup em texto da configuração.',
      feito: (c) => houve(c, (e) => (e.tipo === 'nslookup' || e.tipo === 'ping') && e.disp === 'pc' && !!e.ok && /[a-z]/i.test(e.texto ?? e.alvo ?? '')),
    },
  ],
  conclusao:
    'Você configurou um roteador de ponta a ponta: **identidade, WAN, rota padrão, DNS, LAN, DHCP e NAT**. É exatamente a sequência de [[configuracao-basica-roteador]]. Rode `/export` no MikroTik para ver tudo em texto, e guarde sempre esse backup ([[backup-configuracao-roteador]]).',
};
