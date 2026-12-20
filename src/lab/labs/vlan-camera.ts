import { cameraNoNvr } from '../cftv';
import { achar, cabo, dhcp, fixo, houve, internet, notebook, roteador, roteadorVazio } from '../montar';
import { permiteVlan } from '../rede';
import type { Contexto, Dispositivo, Laboratorio, PortaSwitch, Roteador } from '../tipos';

const porta = (n: number, modo: PortaSwitch['modo'], vlan: number, descricao?: string, extra: Partial<PortaSwitch> = {}): PortaSwitch => ({
  n,
  modo,
  acesso: modo === 'trunk' ? 1 : vlan,
  nativa: 1,
  permitidas: null,
  descricao,
  ...extra,
});

const portaDe = (c: Contexto, n: number) => achar(c, 'sw').gerenciavel!.portas.find((p) => p.n === n)!;

function switchCore(): Dispositivo {
  return {
    id: 'sw',
    tipo: 'switch',
    nome: 'SW-CORE',
    pos: [1, 0],
    sistema: 'switch-gerenciavel',
    ligado: true,
    mac: '00:1b:54:0c:21:80',
    ip: fixo('192.168.10.2', '192.168.10.1', ['192.168.10.1']),
    gerenciavel: {
      marca: 'Atlas',
      modelo: 'SG-2210P',
      firmware: '3.2.1 (build 20250611)',
      vlans: [
        { id: 1, nome: 'default' },
        { id: 10, nome: 'USUARIOS' },
        { id: 20, nome: 'VOIP' },
        { id: 30, nome: 'CAMERAS' },
      ],
      portas: [
        porta(1, 'access', 10, 'TI'),
        porta(2, 'access', 10, 'MESA-02'),
        porta(3, 'access', 10, 'MESA-03'),
        porta(4, 'access', 20, 'TEL-RECEPCAO'),
        porta(5, 'access', 30, 'CAM-ESTOQUE'),
        // a porta da câmera nova ficou como veio de fábrica: VLAN 1
        porta(6, 'dinamico', 1),
        porta(7, 'access', 30, 'NVR'),
        // o técnico quis liberar a VLAN 20 e digitou "allowed vlan 10,20", que SUBSTITUI a lista (a 30 saiu)
        porta(8, 'trunk', 1, 'UPLINK-RT', { permitidas: [10, 20] }),
        porta(9, 'dinamico', 1, undefined, { sfp: true }),
        porta(10, 'dinamico', 1, undefined, { sfp: true }),
      ],
      gerencia: 10,
      usuario: 'admin',
      naoSalvo: false,
      relogio: 8 * 3600 + 41 * 60,
      log: [
        '*Dec 14 16:58:21: %LINK-3-UPDOWN: Interface GigabitEthernet0/4, changed state to up',
        '*Dec 14 16:58:22: %LINEPROTO-5-UPDOWN: Line protocol on Interface GigabitEthernet0/4, changed state to up',
        '*Dec 14 17:06:40: %SYS-5-CONFIG_I: Configured from console by tecnico on vty0 (192.168.10.104)',
        '*Dec 14 17:31:09: %LINK-3-UPDOWN: Interface GigabitEthernet0/6, changed state to up',
        '*Dec 14 17:31:10: %LINEPROTO-5-UPDOWN: Line protocol on Interface GigabitEthernet0/6, changed state to up',
        '*Dec 14 17:33:52: %SYS-5-CONFIG_I: Configured from console by tecnico on vty0 (192.168.10.104)',
      ],
    },
  };
}

/** MikroTik com uma interface VLAN por rede, todas no mesmo cabo (ether2, o trunk). */
function roteadorComVlans(): Roteador {
  const redes = [
    { vlan: 10, nome: 'USUARIOS', inicio: 100, fim: 200 },
    { vlan: 20, nome: 'VOIP', inicio: 100, fim: 150 },
    { vlan: 30, nome: 'CAMERAS', inicio: 100, fim: 150 },
  ];
  return {
    ...roteadorVazio(),
    identidade: 'RT-ESCRITORIO',
    vlans: redes.map((x) => ({ nome: `vlan${x.vlan}`, vlanId: x.vlan, interface: 'ether2' })),
    enderecos: [{ ip: '203.0.113.2', prefixo: 30, interface: 'ether1', comentario: 'WAN' }, ...redes.map((x) => ({ ip: `192.168.${x.vlan}.1`, prefixo: 24, interface: `vlan${x.vlan}`, comentario: x.nome }))],
    rotas: [{ destino: '0.0.0.0/0', gateway: '203.0.113.1' }],
    dns: { servidores: ['1.1.1.1', '8.8.8.8'], remoto: true },
    nat: [{ chain: 'srcnat', outInterface: 'ether1', acao: 'masquerade' }],
    pools: redes.map((x) => ({ nome: `pool-${x.nome.toLowerCase()}`, inicio: `192.168.${x.vlan}.${x.inicio}`, fim: `192.168.${x.vlan}.${x.fim}` })),
    dhcpRedes: redes.map((x) => ({ ip: `192.168.${x.vlan}.0`, prefixo: 24, gateway: `192.168.${x.vlan}.1`, dns: [`192.168.${x.vlan}.1`] })),
    dhcpServidores: redes.map((x) => ({ nome: `dhcp-${x.nome.toLowerCase()}`, interface: `vlan${x.vlan}`, pool: `pool-${x.nome.toLowerCase()}`, desativado: false })),
  };
}

const camera = (id: string, nome: string, pos: [number, number], cena: 'entrada' | 'estoque', mac: string, ip: Dispositivo['ip']): Dispositivo => ({
  id,
  tipo: 'camera',
  nome,
  pos,
  sistema: 'nenhum',
  ligado: true,
  mac,
  ip,
  cameraIp: { modelo: 'Atlas IPC-B4', local: cena === 'entrada' ? 'Entrada (recepção)' : 'Estoque', cena },
});

export const vlanCamera: Laboratorio = {
  id: 'vlan-camera',
  titulo: 'Câmera nova fora da VLAN',
  resumo: 'Switch gerenciável: porta na VLAN errada, trunk sem a VLAN das câmeras, tabela MAC e salvar a configuração.',
  nivel: 'intermediario',
  icone: 'switch',
  trilha: 'roteadores',
  ordem: 5.5,
  historia: `**Chamado: câmera da entrada não aparece no gravador**

Ontem à tarde um técnico terceirizado instalou os telefones IP novos e, de quebra, ligou a câmera nova da entrada no switch. Hoje cedo a gerente abriu o chamado: *"A câmera da entrada não aparece no gravador. E desde ontem ninguém consegue ver as câmeras pelo computador. A do estoque continua gravando."*

A rede é separada em VLANs: **10** usuários, **20** telefones e **30** câmeras. O **SW-CORE** é um switch gerenciável e o roteador faz o DHCP e o roteamento de cada VLAN pelo cabo da porta Gi0/8 (o trunk). Os cabos na topologia estão pintados com a cor da VLAN da porta.`,
  relacionados: ['vlan', 'switch', 'cisco-ios', 'dhcp', 'endereco-mac', 'gateway'],
  rede: () => ({
    dispositivos: [
      notebook('note', 'NOTE-ANALISTA', [0, 0]),
      switchCore(),
      roteador('rt', [2.5, 0], roteadorComVlans()),
      internet([3.5, 0]),
      camera('cam1', 'CAM-ESTOQUE', [0, 1], 'estoque', 'bc:32:5f:7a:41:0e', fixo('192.168.30.21', '192.168.30.1', ['192.168.30.1'])),
      camera('cam2', 'CAM-ENTRADA', [1, 1], 'entrada', 'bc:32:5f:7a:5c:93', dhcp()),
      {
        id: 'nvr',
        tipo: 'camera',
        nome: 'NVR-CAMERAS',
        pos: [2, 1],
        sistema: 'nenhum',
        ligado: true,
        mac: 'bc:32:5f:70:22:a8',
        ip: fixo('192.168.30.10', '192.168.30.1', ['192.168.30.1']),
        nvr: {
          modelo: 'Atlas NVR-8P',
          canais: [
            { nome: 'ESTOQUE', camera: 'cam1' },
            { nome: 'ENTRADA', camera: 'cam2' },
          ],
        },
      },
      { id: 'tel', tipo: 'telefone', nome: 'TEL-RECEPCAO', pos: [3, 1], sistema: 'nenhum', ligado: true, mac: '80:5e:c0:3a:19:d4', ip: dhcp(), ramal: '201' },
    ],
    cabos: [
      cabo('note', 'sw', { portaB: 'Gi0/1' }),
      cabo('sw', 'rt', { portaA: 'Gi0/8', portaB: 'ether2' }),
      cabo('rt', 'internet', { portaA: 'ether1' }),
      cabo('cam1', 'sw', { portaB: 'Gi0/5' }),
      cabo('cam2', 'sw', { portaB: 'Gi0/6' }),
      cabo('nvr', 'sw', { portaB: 'Gi0/7' }),
      cabo('tel', 'sw', { portaB: 'Gi0/4' }),
    ],
  }),
  telas: {
    note: ['navegador', 'terminal', 'rede'],
    sw: ['portas', 'terminal'],
    rt: ['winbox', 'terminal'],
    cam1: ['painel'],
    cam2: ['painel'],
    nvr: ['painel'],
    tel: ['painel'],
  },
  missoes: [
    {
      id: 'entrar',
      titulo: 'Entre no switch',
      texto: 'Abra o painel do **SW-CORE** pelo navegador do notebook (`https://192.168.10.2`, usuário **admin**) ou use a aba **Console** do switch e entre no modo privilegiado com `enable`.',
      onde: 'sw',
      comando: 'enable',
      dicas: [
        'O switch gerenciável tem IP na VLAN 10, a mesma do notebook: o navegador chega nele direto, sem passar pelo roteador.',
        'No Console, `SW-CORE>` é o modo usuário (só olha). `enable` leva para `SW-CORE#`, o modo privilegiado.',
      ],
      porque:
        'Switch gerenciável tem duas entradas: o painel web, pela rede, e o **console**, pelo cabo azul ligado direto no equipamento. O console funciona mesmo com a rede quebrada, por isso é a porta de emergência de quem mexe em VLAN e trunk.',
      feito: (c) => houve(c, (e) => e.tipo === 'switch-login' && e.disp === 'sw' && !!e.ok),
    },
    {
      id: 'achar',
      titulo: 'Ache a porta e a VLAN da câmera nova',
      texto: 'Clique na **CAM-ENTRADA** e anote o MAC do adesivo. Depois descubra em que porta e em que VLAN o switch viu esse MAC: **Tabela MAC** no painel, `show mac address-table` ou `show interfaces status` no console.',
      onde: 'sw',
      comando: 'show mac address-table dynamic',
      dicas: [
        'No console, a tabela MAC mostra o MAC no formato do Cisco: `bc32.5f7a.5c93`. É o mesmo do adesivo, só agrupado de 4 em 4.',
        'Porta que ninguém configurou fica na **VLAN 1** (default). É ali que a câmera caiu.',
      ],
      porque:
        'A tabela MAC é o mapa do switch: MAC → porta → VLAN. A câmera está na **Gi0/6**, na **VLAN 1**: a porta veio de fábrica e não foi configurada. Na VLAN 1 a câmera não enxerga o gravador (VLAN 30) nem o DHCP das câmeras, por isso ficou com 169.254.x.x.',
      feito: (c) => houve(c, (e) => e.tipo === 'switch-ver' && e.disp === 'sw' && ['mac', 'status', 'vlans', 'switchport', 'portas', 'run'].includes(e.alvo ?? '')),
    },
    {
      id: 'vlan30',
      titulo: 'Coloque a Gi0/6 na VLAN 30',
      texto: 'Deixe a porta da câmera nova como **access** na **VLAN 30 (CAMERAS)**, pelo console ou pelo painel (Portas → Gi0/6 → Editar). Aproveite e dê uma descrição a ela.',
      onde: 'sw',
      comando: 'enable\nconfigure terminal\ninterface gi0/6\nswitchport mode access\nswitchport access vlan 30\ndescription CAM-ENTRADA\nend',
      dicas: [
        'No console: `configure terminal`, depois `interface gi0/6`, `switchport mode access` e `switchport access vlan 30`. `end` volta ao `SW-CORE#`.',
        'No painel: Portas → Editar na Gi0/6 → Access → VLAN 30 → Aplicar.',
      ],
      porque:
        'Porta **access** entrega uma VLAN só, sem tag, que é o que câmera, PC e impressora entendem. `switchport mode access` também tira a porta do modo automático de fábrica, que tentaria negociar trunk com o que estiver na ponta. Repare: o cabo da câmera ficou laranja na topologia, mas ela **continua sem IP**.',
      feito: (c) => {
        const p = portaDe(c, 6);
        return p.modo !== 'trunk' && p.acesso === 30;
      },
    },
    {
      id: 'trunk',
      titulo: 'Libere a VLAN 30 no trunk',
      texto: 'O DHCP das câmeras está no roteador, do outro lado da **Gi0/8**. Veja que VLANs passam nesse trunk (`show interfaces trunk`, ou a aba VLANs do painel) e libere a **30** sem tirar as outras.',
      onde: 'sw',
      comando: 'enable\nconfigure terminal\ninterface gi0/8\nswitchport trunk allowed vlan add 30\nend',
      dicas: [
        '`show interfaces trunk` mostra "Vlans allowed on trunk: 10,20". A 30 não está lá.',
        'Use **add**: `switchport trunk allowed vlan add 30`. Sem o add, o comando troca a lista inteira e derruba a 10 e a 20 (inclusive o seu notebook).',
        'No painel: Portas → Editar na Gi0/8 → marque a VLAN 30 → Aplicar.',
      ],
      porque:
        'Foi isso que quebrou ontem: para liberar a VLAN 20 dos telefones, o técnico digitou `switchport trunk allowed vlan 10,20`, que **substitui** a lista. A 30 saiu do trunk e as câmeras ficaram ilhadas no switch: continuavam gravando (câmera e gravador no mesmo switch), mas ninguém do escritório via nada e a câmera nova não achava o DHCP. Com a 30 de volta, a câmera pediu IP de novo (DORA) e recebeu um da faixa 192.168.30.x.',
      feito: (c) => {
        const p = portaDe(c, 8);
        return p.modo === 'trunk' && [10, 20, 30].every((v) => permiteVlan(p, v));
      },
    },
    {
      id: 'gravador',
      titulo: 'Confira as câmeras no gravador',
      texto: 'No navegador do notebook, abra o gravador em `http://192.168.30.10` e confirme as duas câmeras **Online**.',
      onde: 'note',
      dicas: ['O notebook está na VLAN 10 e o gravador na 30: o pacote vai até o roteador (gateway 192.168.10.1), que devolve pela vlan30, no mesmo cabo do trunk.'],
      porque:
        'Quem leva o pacote de uma VLAN para outra é o **roteador** (roteamento entre VLANs): ele tem uma interface em cada VLAN (vlan10, vlan20, vlan30) em cima do mesmo cabo, a ether2. Por isso o trunk precisa carregar todas as VLANs que o roteador atende: se uma ficar de fora, essa rede fica isolada do resto.',
      feito: (c) =>
        houve(c, (e) => e.tipo === 'navegar' && e.disp === 'note' && !!e.ok && e.texto === 'nvr') && ['cam1', 'cam2'].every((cam) => cameraNoNvr(c.rede, 'nvr', cam).online),
    },
    {
      id: 'salvar',
      titulo: 'Salve a configuração do switch',
      texto: 'Grave a configuração: `copy running-config startup-config` (ou `write memory`) no console, ou o botão **Salvar configuração** no painel.',
      onde: 'sw',
      comando: 'enable\ncopy running-config startup-config',
      dicas: ['O painel mostra um aviso amarelo enquanto houver mudança não salva.'],
      porque:
        'O que você mudou está na **running-config**, na memória RAM. Sem salvar, a próxima queda de energia volta o switch para a configuração de ontem, com o problema junto. Depois de salvar, registre no chamado o que mudou: porta, VLAN e o motivo.',
      feito: (c) => !achar(c, 'sw').gerenciavel!.naoSalvo && houve(c, (e) => e.tipo === 'switch-salvar'),
    },
  ],
  conclusao: `Chamado resolvido: a câmera da entrada está gravando e o escritório voltou a ver as câmeras.

- A porta nova estava na **VLAN 1**, a padrão de fábrica. Porta de câmera é **access na VLAN das câmeras**.
- O trunk tinha perdido a **VLAN 30**: \`switchport trunk allowed vlan\` **sem o add substitui a lista**. Antes de mexer em trunk, rode \`show interfaces trunk\` e anote o que passa nele.
- Para achar um aparelho no switch: MAC do adesivo → **tabela MAC** → porta e VLAN.
- Mudou, testou, **salvou** (\`copy running-config startup-config\`) e anotou no chamado.`,
};
