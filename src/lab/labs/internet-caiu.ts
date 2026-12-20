import { achar, cabo, comPppoe, fibra, houve, internetFibra, notebook, onu, pc, roteadorCasa, roteadorWeb } from '../montar';
import type { Contexto, Laboratorio } from '../tipos';

const conectado = (c: Contexto) => achar(c, 'rt').roteador!.pppoe?.status === 'conectado';
const luz = (c: Contexto) => achar(c, 'onu').onu?.conector !== 'solto';
const externo = (ip?: string) => !!ip && !/^(192\.168\.|10\.|127\.)/.test(ip);

export const internetCaiu: Laboratorio = {
  id: 'internet-caiu',
  titulo: 'A internet caiu',
  resumo: 'Escritório inteiro sem internet numa segunda de manhã. Do ping ao tracert, do painel do roteador às luzes da ONU, até achar a fibra.',
  nivel: 'basico',
  icone: 'modem',
  trilha: 'roteadores',
  ordem: 3.5,
  historia:
    'Segunda-feira, 8h10. A recepcionista liga: **"a internet caiu, ninguém consegue fazer nada"**. O gerente já desligou e ligou o roteador duas vezes. No sábado a equipe de limpeza arrastou o armário dos equipamentos para limpar atrás. O link é fibra, com a ONU do provedor em modo bridge e o roteador Wi-Fi fazendo o login PPPoE.',
  relacionados: ['diagnostico-sem-internet', 'onu-fibra-optica', 'traceroute', 'ping-icmp', 'roteador', 'gateway', 'modelo-osi'],
  rede: () => ({
    dispositivos: [
      pc('pc', 'PC-RECEPCAO', [0, 0]),
      notebook('note', 'NOTE-GERENTE', [0, 1]),
      roteadorWeb(
        'rt',
        [1, 0.5],
        comPppoe(roteadorCasa('ROTEADOR-ESCRITORIO', { senhaAdmin: true, configurado: true }, { ssid2g: 'Escritorio', ssid5g: 'Escritorio_5G', seguranca: 'wpa2-wpa3', wps: false }), 'escritorio@fibra'),
      ),
      onu('onu', [2, 0.5], { onu: { conector: 'solto' } }),
      internetFibra([3, 0.5], 'escritorio@fibra'),
    ],
    cabos: [cabo('pc', 'rt', { portaB: 'LAN1' }), cabo('note', 'rt', { portaB: 'LAN2' }), cabo('rt', 'onu', { portaA: 'WAN' }), fibra('onu', 'internet')],
  }),
  telas: {
    pc: ['navegador', 'terminal', 'rede'],
    note: ['navegador', 'terminal'],
    rt: ['traseira'],
    onu: ['painel'],
    internet: ['provedor'],
  },
  missoes: [
    {
      id: 'usuario',
      titulo: 'Veja o que o usuário vê',
      texto: 'No **PC-RECEPCAO**, abra o navegador e tente entrar num site qualquer (ex.: `exemplo.com.br`).',
      onde: 'pc',
      dicas: ['Clique no PC-RECEPCAO, aba Navegador, e digite o endereço na barra.'],
      porque:
        'Reproduzir o problema é o primeiro passo: "não abre" pode ser um site só, um PC só ou o escritório todo. Aqui o próprio gerente confirma que no notebook também não abre. Isso já diz muito: quando **todo mundo** cai junto, o suspeito é o que todos dividem, o [[roteador]] ou o link. Ver [[diagnostico-sem-internet]].',
      feito: (c) => houve(c, (e) => e.tipo === 'navegar' && e.disp === 'pc' && !e.ok),
    },
    {
      id: 'local',
      titulo: 'A rede local está de pé?',
      texto: 'Do PC, pingue o roteador (o [[gateway]]): `ping 192.168.0.1`.',
      onde: 'pc',
      dicas: ['O gateway aparece no `ipconfig`.', 'Aba Terminal do PC-RECEPCAO.'],
      comando: 'ping 192.168.0.1',
      porque:
        'O roteador respondeu: cabo, switch, IP e o próprio roteador estão funcionando. Metade do caminho está descartada com um comando só. O problema está **do roteador para fora**. Ver [[ping-icmp]].',
      feito: (c) => houve(c, (e) => e.tipo === 'ping' && e.disp === 'pc' && !!e.ok && e.alvo === '192.168.0.1'),
    },
    {
      id: 'caminho',
      titulo: 'Onde o caminho para?',
      texto: 'Ainda no PC: `tracert -d 8.8.8.8`. Repare em qual salto as respostas acabam.',
      onde: 'pc',
      dicas: ['Use o IP 8.8.8.8, e não um nome: sem internet, o DNS também não responde e o tracert nem começa.'],
      comando: 'tracert -d 8.8.8.8',
      porque:
        'O salto 1 (o roteador) respondeu, e logo depois ele mesmo avisa: **Rede de destino inacessível**. O pacote chega no roteador e **não sai dali**: o roteador não tem caminho para fora (a WAN está sem IP, então não há rota padrão). Pode ser o link, a autenticação no provedor ou a fibra. O próximo passo é perguntar ao próprio roteador. Ver [[traceroute]].',
      feito: (c) => houve(c, (e) => e.tipo === 'tracert' && e.disp === 'pc' && !e.ok && e.n !== undefined && externo(e.alvo)),
    },
    {
      id: 'roteador',
      titulo: 'Pergunte ao roteador',
      texto: 'No navegador do PC, abra `192.168.0.1` e entre no painel. Veja o status da **Internet**.',
      onde: 'pc',
      dicas: ['No laboratório, qualquer senha com 8 ou mais caracteres entra.', 'O Mapa da rede mostra a Internet em vermelho e o motivo logo abaixo.'],
      porque:
        'Internet **desconectada**, e o PPPoE **sem resposta**: o roteador manda o login e ninguém do outro lado responde. Se fosse senha errada, o provedor responderia "falha na autenticação". Sem resposta nenhuma, o pedido nem chega no provedor. Reiniciar o roteador (como o gerente fez duas vezes) não muda isso. Ver [[roteador]].',
      feito: (c) => houve(c, (e) => e.tipo === 'painel-login' && e.disp === 'rt'),
    },
    {
      id: 'onu',
      titulo: 'Olhe as luzes da ONU',
      texto: 'Abra a **ONU-FIBRA** no desenho e clique no LED **LOS** para ver o que ele quer dizer.',
      onde: 'onu',
      dicas: ['Os LEDs ficam na frente da ONU: POWER, PON, LOS e LAN.'],
      porque:
        '**LOS vermelho** (*Loss of Signal*) e **PON apagado**: não está chegando luz pela fibra. A ONU está ligada (POWER) e o cabo até o roteador está bom (LAN), então o problema está no lado da fibra. Ver [[onu-fibra-optica]].',
      feito: (c) => houve(c, (e) => e.tipo === 'onu-ver' && e.disp === 'onu' && e.texto === 'LOS'),
    },
    {
      id: 'fibra',
      titulo: 'Arrume a fibra',
      texto: 'Na traseira da ONU, confira o **conector verde** da fibra. Ele saiu do lugar quando o armário foi arrastado: encaixe até o clique.',
      onde: 'onu',
      dicas: ['Reiniciar a ONU não resolve LOS: a luz tem que chegar.', 'Clique no conector verde (PON) na traseira da ONU.'],
      porque:
        'Com o conector no lugar, a luz voltou: o LOS apagou, o PON piscou e ficou fixo (a ONU se registrou na central do provedor) e o roteador, que tentava o PPPoE sem parar, conectou sozinho. Deixe uma folga no cordão, sem curva fechada. Se o LOS continuasse vermelho com tudo encaixado, seria fibra rompida na rua: chamado no provedor. Ver [[onu-fibra-optica]].',
      feito: (c) => luz(c) && conectado(c),
    },
    {
      id: 'confirmar',
      titulo: 'Confirme com o usuário',
      texto: 'Volte ao **PC-RECEPCAO** e abra um site de novo (ou rode o `tracert -d 8.8.8.8` e veja chegar até o fim).',
      onde: 'pc',
      dicas: ['Se o navegador ainda mostrar o erro, recarregue a página.'],
      comando: 'tracert -d 8.8.8.8',
      porque:
        'Chamado só fecha com o usuário navegando. No registro: "Todos sem internet. Gateway ok, tracert parava no salto 1, PPPoE sem resposta, ONU com LOS vermelho. Conector óptico solto após a mudança do armário; reencaixado, LOS normalizou, PPPoE conectou. Orientado a não esticar o cordão."',
      feito: (c) =>
        conectado(c) &&
        houve(c, (e) => e.disp === 'pc' && !!e.ok && (e.tipo === 'navegar' || e.tipo === 'tracert') && externo(e.alvo)),
    },
  ],
  conclusao:
    'Você seguiu o caminho de dentro para fora: o usuário, a rede local, o tracert, o roteador e, por fim, a camada física do link. Cada teste descartou uma parte. Em vez de reiniciar tudo e torcer, você chegou na causa com provas que cabem no chamado. E se tivesse sido fibra rompida na rua, o chamado no provedor sairia com o LED LOS, o horário e os testes, sem o "já reiniciou o modem?".',
};
