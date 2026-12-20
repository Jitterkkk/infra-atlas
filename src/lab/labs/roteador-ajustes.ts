import { achar, cabo, celular, celular4g, comPppoe, dhcp, dvr, fibra, houve, internetFibra, notebook, onu, roteadorCasa, roteadorWeb, semFio } from '../montar';
import type { Contexto, Laboratorio } from '../tipos';

const rt = (c: Contexto) => achar(c, 'rt').roteador!;

export const roteadorAjustes: Laboratorio = {
  id: 'roteador-ajustes',
  titulo: 'Ajustes no roteador do escritório',
  resumo: 'Reserva de IP para a impressora, câmeras liberadas para o celular do dono e rede de convidados isolada, tudo no painel web.',
  nivel: 'intermediario',
  icone: 'camera',
  trilha: 'roteadores',
  ordem: 4,
  historia:
    'Um escritório de contabilidade usa um roteador Wi-Fi comum. O dono mandou três pedidos no mesmo chamado: **"a impressora some toda semana"**, **"quero ver as câmeras pelo celular quando estou fora"** e **"os clientes pedem a senha do Wi-Fi e a gente dá a da equipe"**. Tudo se resolve no painel do roteador, que abre no navegador do notebook.',
  relacionados: ['dhcp', 'endereco-mac', 'nat', 'tcp-udp-portas', 'rede-de-visitantes', 'wi-fi', 'roteador', 'vpn'],
  rede: () => ({
    dispositivos: [
      notebook('note', 'NOTE-ADM', [0, 0]),
      roteadorWeb('rt', [1, 0], comPppoe(roteadorCasa('ROTEADOR-WIFI', { senhaAdmin: true, configurado: true }, { ssid2g: 'Contabil_Equipe', ssid5g: 'Contabil_Equipe_5G', seguranca: 'wpa2-wpa3', wps: false }), 'escritorio@fibra')),
      onu('onu', [2, 0]),
      internetFibra([3, 0], 'escritorio@fibra'),
      {
        id: 'imp',
        tipo: 'impressora',
        nome: 'IMP-ESCRITORIO',
        pos: [0, 1],
        sistema: 'impressora',
        ligado: true,
        mac: '00:68:eb:9c:52:3a',
        ip: dhcp(),
        impressora: { modelo: 'Laser M400dn', paginas: 0 },
      },
      dvr('dvr', 'DVR-CAMERAS', [1, 1], '192.168.0.60', '192.168.0.1'),
      celular('visita', 'CEL-VISITANTE', [2, 1]),
      celular4g('dono', 'CEL-DONO', [3, 1]),
    ],
    cabos: [
      cabo('note', 'rt', { portaB: 'LAN1' }),
      cabo('imp', 'rt', { portaB: 'LAN2' }),
      cabo('dvr', 'rt', { portaB: 'LAN3' }),
      cabo('rt', 'onu', { portaA: 'WAN' }),
      fibra('onu', 'internet'),
      semFio('visita', 'rt'),
      semFio('dono', 'internet'),
    ],
  }),
  telas: {
    note: ['navegador', 'terminal', 'rede'],
    rt: ['traseira'],
    imp: ['painel'],
    dvr: ['painel'],
    onu: ['painel'],
    visita: ['celular'],
    dono: ['celular'],
    internet: ['provedor'],
  },
  missoes: [
    {
      id: 'login',
      titulo: 'Entre no painel',
      texto: 'No navegador do **NOTE-ADM**, abra `192.168.0.1` e faça login.',
      onde: 'note',
      dicas: ['A senha do painel fica no cofre de senhas da empresa. No laboratório, qualquer senha com 8 ou mais caracteres entra.'],
      porque:
        'Até roteador barato tem quase tudo de um roteador de empresa: DHCP com reserva, NAT com redirecionamento e rede de convidados. Muda a tela, os conceitos são os mesmos do MikroTik.',
      feito: (c) => houve(c, (e) => e.tipo === 'painel-login' && e.disp === 'rt'),
    },
    {
      id: 'reserva',
      titulo: 'Reserve um IP para a impressora',
      texto: 'Em **LAN e DHCP**, ache a **IMP-ESCRITORIO** nos clientes, clique em **Reservar IP** e reserve `192.168.0.50`.',
      onde: 'note',
      dicas: ['O botão "Reservar IP" copia o MAC da impressora para o formulário.', 'O .50 fica fora da faixa do DHCP (.100 a .199), então ninguém mais vai receber esse IP.'],
      porque:
        'A reserva amarra o IP ao [[endereco-mac]] da impressora. Ela continua pedindo IP automático, mas sempre recebe o mesmo. Vantagem sobre o IP fixo no aparelho: todas as reservas ficam numa tela só, e ninguém esquece que o .50 está ocupado.',
      feito: (c) => (rt(c).reservas ?? []).some((x) => x.mac === achar(c, 'imp').mac && x.ip === '192.168.0.50'),
    },
    {
      id: 'renovar',
      titulo: 'Faça a impressora pegar o IP novo',
      texto: 'A reserva só vale quando a impressora pedir IP de novo. Clique na **IMP-ESCRITORIO** e desligue e ligue a impressora no botão de energia.',
      onde: 'imp',
      dicas: ['O IP aparece embaixo da impressora no desenho e no visor dela.'],
      porque:
        'Ninguém recebe IP novo no meio do empréstimo: só quando reconecta, reinicia ou o tempo de concessão vence. Por isso, depois de criar a reserva, reinicie o aparelho. Depois, nos PCs, a porta da impressora tem que apontar para o 192.168.0.50.',
      feito: (c) => achar(c, 'imp').ip?.ip === '192.168.0.50',
    },
    {
      id: 'camera-local',
      titulo: 'Abra o gravador das câmeras',
      texto: 'No navegador do notebook, abra `192.168.0.60`, o IP fixo do DVR (está na etiqueta dele).',
      onde: 'note',
      dicas: ['Clique no DVR-CAMERAS no desenho para ver a etiqueta.'],
      porque: 'Antes de liberar de fora, confirme que funciona de dentro. Se não abre aqui, não vai abrir pelo 4G, e o problema é o DVR, não o roteador.',
      feito: (c) => houve(c, (e) => e.tipo === 'navegar' && e.disp === 'note' && !!e.ok && e.texto === 'camera'),
    },
    {
      id: 'redirecionar',
      titulo: 'Redirecione uma porta para o DVR',
      texto: 'Em **Redirecionar portas**: serviço `Câmeras`, porta externa `8080`, IP interno `192.168.0.60`, porta interna `80`, TCP.',
      onde: 'note',
      dicas: ['A porta externa é a que o celular vai usar de fora. A interna é a que o DVR escuta.'],
      porque:
        'Quem vem da internet bate no IP público do roteador. Sem regra, o [[nat]] não sabe para quem é aquilo e descarta. A regra diz: o que chegar na 8080 vai para o DVR na porta 80. Usar uma porta externa diferente da 80 tira o DVR da mira dos robôs que varrem a internet.',
      feito: (c) => (rt(c).encaminhamentos ?? []).some((x) => x.externa === 8080 && x.ip === '192.168.0.60' && x.interna === 80),
    },
    {
      id: 'teste-4g',
      titulo: 'Teste de fora, pelo 4G',
      texto: 'No **CEL-DONO** (fora da empresa, no 4G), abra o IP público do roteador na porta 8080: `IP-DA-WAN:8080`. O IP da WAN aparece no **Mapa da rede** do painel.',
      onde: 'dono',
      dicas: ['O IP público do roteador é 203.0.113.2.', 'Digite 203.0.113.2:8080 no navegador do celular.'],
      porque:
        'Redirecionamento se testa sempre de fora: de dentro da rede o caminho é outro. Se o IP da WAN fosse 100.64.x.x, seria CGNAT, e nada de fora chegaria: aí a saída é pedir IP público ao provedor ou usar [[vpn]].',
      feito: (c) => houve(c, (e) => e.tipo === 'navegar' && e.disp === 'dono' && !!e.ok && e.texto === 'camera'),
    },
    {
      id: 'convidados',
      titulo: 'Crie a rede de convidados',
      texto: 'Em **Rede de convidados**: ligue, dê um nome (ex.: `Contabil_Visitantes`), coloque uma senha de 8 ou mais caracteres e deixe **desmarcado** o acesso à rede local.',
      onde: 'note',
      dicas: ['O desenho no topo da página mostra o "muro" entre as duas redes.'],
      porque:
        'A rede de convidados sai para a internet mas não enxerga os computadores, a impressora nem as câmeras. Se o celular de um visitante tiver vírus, ele fica preso do lado de lá. E dá para trocar a senha dos convidados sem derrubar a equipe.',
      feito: (c) => {
        const g = rt(c).web!.convidados;
        return g.ativo && !g.acessoLocal && g.senha.length >= 8;
      },
    },
    {
      id: 'isolamento',
      titulo: 'Teste o isolamento',
      texto: 'No **CEL-VISITANTE**, entre na rede de convidados. Depois tente abrir a câmera (`192.168.0.60`) no navegador dele: **não pode abrir**.',
      onde: 'visita',
      dicas: ['A rede de convidados dá IP de outra faixa: 192.168.10.x.', 'Se quiser, abra também exemplo.com.br para ver que a internet funciona.'],
      porque:
        'Isolamento testado na prática: o visitante navega, mas a rede da empresa fica invisível para ele (nem o painel do roteador abre). Documente o nome da rede de convidados e que ela é isolada.',
      feito: (c) => {
        const v = achar(c, 'visita');
        return !!v.ip?.ip?.startsWith('192.168.10.') && houve(c, (e) => e.tipo === 'navegar' && e.disp === 'visita' && !e.ok && (e.alvo ?? '').startsWith('192.168.0.'));
      },
    },
  ],
  conclusao:
    'Três pedidos resolvidos no painel de um roteador comum: **reserva de DHCP** para a impressora, **redirecionamento de porta** testado de fora e **rede de convidados isolada**. São os mesmos conceitos do MikroTik e do firewall da empresa, em outra tela. Para ir mais fundo, veja [[nat]] e [[rede-de-visitantes]].',
};
