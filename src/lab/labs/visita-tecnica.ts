import { essencial, naEnergia } from '../campo';
import { cabo, comPppoe, fibra, fixo, houve, internetFibra, notebook, onu, pc, roteadorCasa, roteadorWeb, sw } from '../montar';
import { switchesEmLoop } from '../rede';
import type { ConfigIP, Contexto, Dispositivo, Laboratorio } from '../tipos';

const tomadasCertas = (c: Contexto) => {
  const todos = naEnergia(c.rede);
  return todos.filter(essencial).every((d) => d.tomada === 'nobreak') && !todos.some((d) => d.pico && d.tomada === 'nobreak');
};

/** IP que o equipamento já tinha pegado do DHCP antes do loop (o lease continua valendo). */
const lease = (ip: string): ConfigIP => ({ modo: 'dhcp', ip, prefixo: 24, gateway: '192.168.0.1', dns: ['192.168.0.1'] });

export const visitaTecnica: Laboratorio = {
  id: 'visita-tecnica',
  titulo: 'Visita técnica: cliente novo',
  resumo: 'Primeira visita a uma clínica: a rede parou de vez e a internet cai quando falta luz. Rack desenhado, loop no switch, scanner de rede e as tomadas do nobreak.',
  nivel: 'intermediario',
  icone: 'switch',
  trilha: 'roteadores',
  ordem: 5.7,
  historia:
    'Primeira visita a uma clínica odontológica que acabou de fechar contrato. O dono reclama de duas coisas: **"hoje cedo a rede parou de vez, ninguém imprime nem abre o sistema"** e **"quando falta luz, a internet cai na hora, mesmo com o nobreak"**. O técnico anterior não deixou nada documentado. A recepcionista conta que ontem "arrumou" um cabo que estava solto no armário. Você ligou o seu notebook no switch do rack.',
  relacionados: ['checklist-visita-tecnica', 'switch', 'rack-e-cabeamento', 'nobreak', 'diagnostico-cliente-novo', 'endereco-mac', 'tcp-udp-portas'],
  rede: () => {
    const rt = roteadorWeb('rt', [2, 0], comPppoe(roteadorCasa('ROTEADOR-CLINICA', { senhaAdmin: true, configurado: true }, { ssid2g: 'Clinica', ssid5g: 'Clinica_5G', seguranca: 'wpa2-wpa3', wps: false }), 'clinica@fibra'));
    const recep = pc('recep', 'PC-RECEPCAO', [0, 0], { ip: lease('192.168.0.100'), tomada: 'parede', watts: 90 });
    const imp: Dispositivo = {
      id: 'imp',
      tipo: 'impressora',
      nome: 'IMP-RECEPCAO',
      pos: [1, 1],
      sistema: 'impressora',
      ligado: true,
      mac: '00:68:eb:9c:52:3b',
      ip: lease('192.168.0.101'),
      impressora: { modelo: 'Laser M400dn', paginas: 0 },
      tomada: 'nobreak',
      watts: 15,
      pico: 950,
    };
    const srv: Dispositivo = {
      id: 'srv',
      tipo: 'servidor',
      nome: 'SRV-CLINICA',
      pos: [2, 1],
      sistema: 'windows-server',
      ligado: true,
      mac: '00:15:5d:01:0b:10',
      ip: fixo('192.168.0.10', '192.168.0.1', ['192.168.0.1']),
      tomada: 'nobreak',
      watts: 180,
      servidor: {
        servicos: [
          { nome: 'MSSQLSERVER', exibicao: 'SQL Server (MSSQLSERVER)', porta: 1433, rodando: true },
          { nome: 'LanmanServer', exibicao: 'Servidor', porta: 445, rodando: true },
        ],
        discos: [{ letra: 'C', rotulo: 'Sistema', totalGB: 240, usadoGB: 131 }],
        pastas: [],
        eventos: [],
      },
    };
    const swr = { ...sw('sw', 'SW-RACK', [1, 0]), tomada: 'nobreak' as const, watts: 15 };
    const o = onu('onu', [3, 0], { tomada: 'parede', watts: 8 });
    rt.tomada = 'parede';
    rt.watts = 12;
    const note = notebook('note', 'NOTE-SUPORTE', [0, 1], { ip: lease('192.168.0.102') });
    rt.roteador!.leases = [recep, imp, note].map((d) => ({ ip: d.ip!.ip!, mac: d.mac, host: d.nome }));
    return {
      dispositivos: [recep, swr, rt, o, note, imp, srv, internetFibra([3, 1], 'clinica@fibra')],
      cabos: [
        cabo('recep', 'sw', { portaB: '1' }),
        cabo('imp', 'sw', { portaB: '2' }),
        cabo('srv', 'sw', { portaB: '3' }),
        cabo('note', 'sw', { portaB: '12' }),
        cabo('sw', 'rt', { portaA: '16', portaB: 'LAN1' }),
        cabo('rt', 'onu', { portaA: 'WAN' }),
        fibra('onu', 'internet'),
        // o cabo "arrumado" pela recepcionista: as duas pontas no mesmo switch
        { id: 'loop', a: 'sw', b: 'sw', portaA: '7', portaB: '8', conectado: true },
      ],
      nobreak: { modelo: 'Atlas NB-1200', va: 1200, watts: 600, bateriaWh: 80 },
    };
  },
  telas: {
    note: ['scanner', 'terminal', 'navegador'],
    recep: ['terminal', 'navegador'],
    sw: ['rack'],
    rt: ['rack'],
    onu: ['rack', 'painel'],
    srv: ['rack'],
    imp: ['painel'],
  },
  missoes: [
    {
      id: 'sintoma',
      titulo: 'Sinta o problema',
      texto: 'No **NOTE-SUPORTE**, pingue o roteador: `ping 192.168.0.1`.',
      onde: 'note',
      dicas: ['O notebook já está ligado no switch, com IP.'],
      comando: 'ping 192.168.0.1',
      porque:
        'O cabo tem link e o notebook tem IP, mas nem o roteador, a um switch de distância, responde. Quando a rede inteira para de uma vez, sem nada ter mudado nos computadores, o suspeito é o que todos dividem: o [[switch]].',
      feito: (c) => houve(c, (e) => e.tipo === 'ping' && e.disp === 'note' && !e.ok && e.alvo === '192.168.0.1'),
    },
    {
      id: 'rack',
      titulo: 'Olhe o rack',
      texto: 'Abra o **SW-RACK** (aba Rack) e clique no switch para olhar os LEDs de perto.',
      onde: 'sw',
      dicas: ['No desenho do rack, o switch é o equipamento preto com 16 portas.'],
      porque:
        'Todos os LEDs piscando **juntos e sem parar**, com pouca gente usando a rede: é **tempestade de broadcast**. Um quadro de broadcast entra num caminho que volta para o próprio switch, dá a volta, é copiado para todas as portas de novo e se multiplica até ocupar tudo. Ver [[switch]].',
      feito: (c) => houve(c, (e) => e.tipo === 'rack-ver' && e.texto === 'switch'),
    },
    {
      id: 'loop',
      titulo: 'Desfaça o loop',
      texto: 'Ache o cabo que a recepcionista "arrumou" e tire **uma** das pontas.',
      onde: 'sw',
      dicas: ['Olhe as portas 7 e 8 do switch.', 'Um cabo com as duas pontas no mesmo switch não leva a lugar nenhum: só faz o loop.'],
      porque:
        'Um cabo com as duas pontas no mesmo switch (ou dois cabos entre os mesmos dois switches) fecha um loop. Switch gerenciável tem **STP**, que percebe e bloqueia uma das portas; este é comum e não tem. Na hora em que o cabo sai, a tempestade acaba. Deixe um aviso no rack e, no projeto, troque por um switch com STP. Ver [[rack-e-cabeamento]].',
      feito: (c) => !switchesEmLoop(c.rede).size,
    },
    {
      id: 'inventario',
      titulo: 'Descubra o que tem na rede',
      texto: 'No **NOTE-SUPORTE**, abra o **Scanner** e varra a rede.',
      onde: 'note',
      dicas: ['Com o loop desfeito, a varredura passa pelo switch.'],
      porque:
        'O scanner pinga cada IP da faixa e testa as portas mais comuns: 9100 é impressora, 3389 e 445 são Windows, 80 e 443 são painel web. Junto com o [[endereco-mac]] de cada um, isso é o começo do inventário que o técnico anterior não deixou. Ver [[checklist-visita-tecnica]] e [[tcp-udp-portas]].',
      feito: (c) => houve(c, (e) => e.tipo === 'scanner' && !!e.ok && (e.n ?? 0) >= 4),
    },
    {
      id: 'tomadas',
      titulo: 'Arrume as tomadas',
      texto: 'Na aba **Rack**, deixe no nobreak o que segura a empresa (switch, roteador, ONU e servidor) e tire a impressora laser dele.',
      onde: 'sw',
      dicas: ['O roteador e a ONU estão na régua da parede.', 'Clique no nome de um equipamento para trocar de tomada.'],
      porque:
        'Com o roteador e a ONU na parede, qualquer piscada de luz derruba a internet, por isso o nobreak "não funcionava". E a impressora laser no nobreak é o erro oposto: quando o fusor esquenta, ela puxa perto de 1000 W e estoura a capacidade dele. Ver [[nobreak]].',
      feito: tomadasCertas,
    },
    {
      id: 'queda',
      titulo: 'Teste uma queda de luz',
      texto: 'Na aba Rack, clique em **Testar queda de energia**: o disjuntor cai por um minuto.',
      onde: 'sw',
      dicas: ['Na vida real, combine o horário com o cliente antes de desligar o disjuntor.'],
      porque:
        'O teste é a única prova de que o nobreak funciona com a carga de verdade. No relatório da visita: loop no switch (resolvido; recomendado switch com STP), roteador e ONU fora do nobreak (corrigido), impressora laser no nobreak (corrigido), cabos sem etiqueta e nenhuma documentação. Ver [[diagnostico-cliente-novo]].',
      feito: (c) => houve(c, (e) => e.tipo === 'queda-teste' && !!e.ok),
    },
  ],
  conclusao:
    'A primeira visita é quando o cliente decide se confia em você. Você resolveu o que estava parando a clínica (o loop), mapeou a rede sem depender de ninguém (o scanner) e corrigiu um risco que ia aparecer na próxima queda de luz (o nobreak), com teste. Tudo o que você viu vira relatório: o que foi feito, o que ficou de recomendação e com que urgência.',
};
