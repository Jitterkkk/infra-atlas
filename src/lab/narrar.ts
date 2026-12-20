/* Uma frase curta, embaixo do desenho, contando o que acabou de acontecer na rede. */
import { hhmm, NOME_REGRA, uso } from './desempenho';
import type { EventoLab, Rede, RegraInstancia } from './tipos';

const ERROS_MAPEAR: Record<string, string> = {
  'acesso-negado': 'o servidor conferiu o crachá do usuário e negou o acesso',
  nome: 'o nome do servidor não foi encontrado (DNS)',
  rede: 'o servidor não respondeu na porta 445',
  compartilhamento: 'esse compartilhamento não existe no servidor',
  caminho: 'o caminho está em formato errado',
};

export function narrar(r: Rede, eventos: EventoLab[]): string | null {
  const nome = (id?: string) => {
    const d = r.dispositivos.find((x) => x.id === id);
    return d ? (d.roteador?.identidade ?? d.nome) : (id ?? '');
  };
  const hostZbx = (id?: string) => r.dispositivos.find((d) => d.zabbix)?.zabbix?.hosts.find((h) => h.id === id)?.nome ?? id ?? '';
  for (const e of [...eventos].reverse()) {
    switch (e.tipo) {
      case 'dhcp':
        if (e.ok) return `${nome(e.disp)} pediu um IP ao DHCP (Discover, Offer, Request, Ack) e recebeu ${e.alvo}.`;
        if (e.alvo?.startsWith('169.254.')) return `${nome(e.disp)} pediu IP e ninguém respondeu: ficou com ${e.alvo} (APIPA), que não sai da própria placa.`;
        return `${nome(e.disp)} ficou sem IP.`;
      case 'cabo': {
        const c = r.cabos.find((x) => x.id === e.alvo);
        if (c && c.a === c.b)
          return e.ok
            ? `Cabo com as duas pontas no ${nome(c.a)}: fechou um loop. O broadcast fica dando voltas e a rede inteira trava.`
            : `Loop desfeito: os LEDs do ${nome(c.a)} voltaram a piscar cada um no seu ritmo, e o tráfego voltou a passar.`;
        return e.ok ? 'Cabo ligado: a placa de rede acendeu o link.' : 'Cabo desligado: sem link, a placa não fala com ninguém.';
      }
      case 'rack-ver': {
        const PECAS: Record<string, [string, string]> = {
          switch: [
            'Switch de 16 portas, não gerenciável (sem STP). LEDs piscando normalmente, cada porta no seu ritmo.',
            'Switch: todos os LEDs piscando juntos, rápido e sem parar, mesmo com pouca gente usando a rede. Isso é tempestade de broadcast: procure um loop.',
          ],
          patch: ['Patch panel: cada tomada da clínica chega numa porta daqui. Sem etiqueta em nenhuma.', 'Patch panel: cada tomada da clínica chega numa porta daqui. Sem etiqueta em nenhuma.'],
          bandeja: ['Bandeja: roteador e ONU do provedor. Repare em que tomada eles estão ligados.', 'Bandeja: roteador e ONU do provedor. Repare em que tomada eles estão ligados.'],
          servidor: ['Servidor da clínica (sistema e arquivos), ligado no nobreak.', 'Servidor da clínica (sistema e arquivos), ligado no nobreak.'],
          nobreak: ['Nobreak: o visor mostra a carga agora. A impressora laser faz o pico subir quando imprime.', 'Nobreak: o visor mostra a carga agora. A impressora laser faz o pico subir quando imprime.'],
        };
        const par = PECAS[e.texto ?? ''];
        return par ? par[e.ok ? 0 : 1] : null;
      }
      case 'scanner':
        if (e.texto === 'tempestade') return 'Scanner: ninguém respondeu. Com a rede em loop, nem a varredura passa pelo switch.';
        return e.ok ? `Scanner: ${e.n} equipamento(s) responderam na faixa. Esse é o começo do inventário.` : 'Scanner: ninguém respondeu além deste computador.';
      case 'tomada': {
        const onde = e.texto === 'nobreak' ? 'na saída do nobreak' : 'na régua da parede';
        return e.ok ? `${nome(e.disp)} agora está ${onde}.` : `${nome(e.disp)} agora está ${onde}. Impressora laser no nobreak: quando o fusor esquenta, o pico de corrente estoura a capacidade dele.`;
      }
      case 'queda-teste':
        if (e.alvo === 'sobrecarga') return 'Teste de queda: o nobreak foi para a bateria, entrou em sobrecarga (a impressora laser) e desligou as saídas. Caiu tudo.';
        if (e.ok) return `Teste de queda: o disjuntor caiu e o nobreak segurou switch, roteador, ONU e servidor. Autonomia estimada: ${e.n} minutos.`;
        return `Teste de queda: caíram ${e.texto} (ligados na régua da parede). Sem roteador ou ONU, a internet some na hora.`;
      case 'energia':
        return `${nome(e.disp)} ${e.ok ? 'ligou' : 'desligou'}.`;
      case 'tracert':
        if (e.n === undefined) return `${nome(e.disp)} não resolveu o nome ${e.alvo}: o tracert nem começou. Tente pelo IP (ex.: 8.8.8.8).`;
        if (e.ok) return `tracert de ${nome(e.disp)} até ${e.alvo}: chegou, em ${e.n} salto(s).`;
        if (e.n === 0) return `tracert de ${nome(e.disp)}: nem o primeiro salto respondeu. O problema está no PC ou na rede local.`;
        if (e.texto === 'rede-inacessivel' || e.texto === 'host-inacessivel')
          return `tracert de ${nome(e.disp)} até ${e.alvo}: o salto ${e.n}${e.n === 1 ? ' (o roteador)' : ''} respondeu e avisou que não tem caminho para esse destino. Dali o pacote não passa.`;
        return `tracert de ${nome(e.disp)} até ${e.alvo}: ${e.n === 1 ? 'só o salto 1 (o roteador) respondeu' : `as respostas param depois do salto ${e.n}`}. Dali o pacote não passa.`;
      case 'onu-ver': {
        const LEDS: Record<string, [string, string]> = {
          LOS: ['LOS apagado: a luz está chegando pela fibra. Normal.', 'LOS vermelho piscando: não está chegando luz pela fibra. Reiniciar não resolve: confira o conector e o cordão na traseira.'],
          PON: ['PON aceso fixo: a ONU está registrada na central do provedor (OLT).', 'PON apagado: sem luz, a ONU nem consegue falar com a central do provedor.'],
          POWER: ['POWER verde: a ONU está ligada.', 'POWER verde: a ONU está ligada. A energia não é o problema.'],
          LAN: ['LAN aceso: o cabo de rede até o roteador está bom.', 'LAN aceso: o cabo até o roteador está bom. O problema está do outro lado, na fibra.'],
          traseira: ['Traseira da ONU: conector verde da fibra encaixado e cabo de rede indo para o roteador.', 'Traseira da ONU: o conector verde da fibra está alguns milímetros para fora, e o cordão ficou esticado.'],
        };
        const par = LEDS[e.texto ?? ''];
        return par ? par[e.ok ? 0 : 1] : null;
      }
      case 'onu-fibra': {
        if (e.texto === 'solto') return 'Conector da fibra puxado: o LOS ficou vermelho e a internet caiu na hora.';
        const conectou = r.dispositivos.some((x) => x.roteador?.pppoe?.status === 'conectado');
        return conectou
          ? 'Conector encaixado até o clique: o LOS apagou, o PON piscou e ficou fixo, e o roteador conectou o PPPoE sozinho.'
          : 'Conector encaixado: o LOS apagou e o PON ficou fixo. Agora a fibra está boa.';
      }
      case 'onu-reiniciar':
        return e.ok
          ? `${nome(e.disp)} reiniciou: em um minuto ela se registra de novo no provedor.`
          : `${nome(e.disp)} reiniciou e o LOS continua vermelho. Reiniciar não faz a luz chegar pela fibra.`;
      case 'ping':
        return e.ok ? `Ping de ${nome(e.disp)} para ${e.texto ?? e.alvo}: respondeu.` : `Ping de ${nome(e.disp)} para ${e.texto ?? e.alvo}: sem resposta.`;
      case 'tcp':
        return `${nome(e.disp)} testou a porta ${e.alvo?.split(':')[1]} de ${e.texto ?? e.alvo?.split(':')[0]}: ${e.ok ? 'aberta, o serviço atendeu' : 'fechada, ninguém atendeu'}.`;
      case 'nslookup':
        return e.ok ? `O DNS respondeu o IP de ${e.alvo}.` : `O DNS não resolveu ${e.alvo}.`;
      case 'mapear':
        return e.ok ? `${nome(e.disp)} abriu ${e.alvo}: o servidor conferiu as permissões e liberou.` : `${nome(e.disp)} tentou abrir ${e.alvo}: ${ERROS_MAPEAR[e.texto ?? ''] ?? 'falhou'}.`;
      case 'logon':
        return `${nome(e.disp)}: logon feito. O controlador de domínio entregou um crachá novo, com os grupos de agora.`;
      case 'ad-grupo': {
        const [u, g] = (e.alvo ?? '').split('>');
        return `No AD: ${u} ${e.ok ? 'entrou no' : 'saiu do'} grupo ${g}. Quem já está logado só percebe no próximo logon.`;
      }
      case 'compartilhar':
        return e.ok ? `Pasta compartilhada como \\\\${nome(e.disp)}\\${e.alvo}.` : 'Compartilhamento removido.';
      case 'ntfs':
        return `Permissões NTFS de ${e.alvo} atualizadas.`;
      case 'impressora-adicionada':
        return e.ok ? `O Windows achou a impressora em ${e.alvo} (porta 9100) e criou a porta TCP/IP.` : `Nenhuma impressora respondeu em ${e.alvo}.`;
      case 'impressao':
        return e.ok ? 'A impressora recebeu o trabalho na porta 9100 e imprimiu a página.' : 'O trabalho de impressão não chegou na impressora.';
      case 'arquivo':
        return e.ok ? `Arquivo ${e.alvo} gravado no servidor.` : 'Não deu para gravar o arquivo.';
      case 'config-ip':
        return e.alvo === 'dhcp' ? `${nome(e.disp)} voltou a pedir IP ao DHCP.` : `${nome(e.disp)} agora tem o IP fixo ${e.alvo}.`;
      case 'start-service':
        return e.ok ? `Serviço ${e.alvo} iniciado.` : `O serviço ${e.alvo} não subiu.`;
      case 'mover':
        return `Arquivo copiado pela rede para ${e.texto} e apagado da origem.`;
      case 'porta':
        if (!e.ok) return `Cabo de ${nome(e.disp)} solto da traseira do roteador.`;
        if (e.alvo === 'WAN') return nome(e.disp).startsWith('ONU') ? 'Cabo da ONU na porta WAN: é por ela que o roteador fala com o provedor.' : `${nome(e.disp)} foi ligado na porta WAN, que é a do provedor. Os computadores vão nas portas LAN.`;
        return nome(e.disp).startsWith('ONU')
          ? `A ONU foi ligada na ${e.alvo}: assim o provedor fica "dentro" da sua rede e o roteador continua sem internet. O lugar dela é a WAN.`
          : `${nome(e.disp)} ligado na ${e.alvo}: as portas LAN são um switch dentro do roteador.`;
      case 'wan':
        if (e.texto === 'conectado') return 'O provedor aceitou o login: o roteador recebeu IP público e a internet subiu.';
        if (e.texto === 'falha-autenticacao') return 'O provedor respondeu, mas recusou o usuário ou a senha do PPPoE. Confira no contrato, letra por letra.';
        return 'O roteador procurou o provedor na porta WAN e ninguém respondeu.';
      case 'wifi':
        if (e.texto === 'caiu') return `${nome(e.disp)} caiu do Wi-Fi: a rede mudou de nome ou de senha e ele ainda usa a antiga.`;
        if (e.texto === 'esquecer') return `${nome(e.disp)} esqueceu a rede Wi-Fi.`;
        return e.ok
          ? `${nome(e.disp)} entrou no Wi-Fi "${e.alvo}"${e.texto === 'CONVIDADOS' ? ' (rede de convidados)' : ''} e pediu IP ao DHCP.`
          : `${nome(e.disp)} não entrou no Wi-Fi "${e.alvo}": senha incorreta.`;
      case 'navegar':
        if (e.ok) {
          const o: Record<string, string> = {
            roteador: 'é o painel do roteador',
            camera: 'é o gravador das câmeras',
            impressora: 'é a página da impressora',
            nuvem: 'é o console do provedor de nuvem, um site como outro qualquer',
            'web-vm': 'o pedido entrou pelo IP público, passou pelo grupo de segurança e o nginx da VM respondeu',
            zabbix: 'é o frontend do Zabbix da empresa de suporte, lá na nuvem',
            bmc: 'é a controladora de gerência do servidor, na rede só da TI (o roteador levou o pacote da LAN até ela)',
            switch: 'é o painel web do switch, pela VLAN de gerência',
            nvr: 'é o gravador das câmeras, na VLAN 30 (o roteador passou o pacote de uma VLAN para a outra)',
            'camera-ip': 'é a página da própria câmera',
            telefone: 'é a página do telefone IP',
            erp: 'é o ERP, publicado pelo IIS do servidor (as telas vêm do banco SQL Server)',
          };
          return `${nome(e.disp)} abriu ${e.alvo}: ${o[e.texto ?? ''] ?? 'a página veio da internet'}.`;
        }
        if (e.texto === 'ERR_CONNECTION_TIMED_OUT' && /^198\.51\.100\.2[4-5]\d/.test(e.alvo ?? '')) return `${nome(e.disp)} não abriu ${e.alvo}: o pacote chegou na nuvem e o grupo de segurança descartou sem responder.`;
        return `${nome(e.disp)} não conseguiu abrir ${e.alvo} (${e.texto}).`;
      case 'painel-senha':
        return 'Senha de administrador criada. Ninguém mais entra no painel com a senha de fábrica.';
      case 'painel-login':
        return `Login feito no painel do ${nome(e.disp)}.`;
      case 'config-roteador':
        // o resumo do assistente cede a vez para o que aconteceu de fato (PPPoE, Wi-Fi)
        if (e.alvo === 'rapida' && eventos.length > 1) break;
        return e.alvo === 'wifi' ? 'Wi-Fi salvo no roteador.' : e.alvo === 'convidados' ? (e.ok ? 'Rede de convidados ligada.' : 'Rede de convidados desligada.') : 'Configuração salva no roteador.';
      case 'reserva':
        return e.ok ? `Reserva criada: o MAC ${e.texto?.toUpperCase()} sempre vai receber ${e.alvo}. Vale na próxima vez que ele pedir IP.` : 'Reserva removida.';
      case 'nuvem-login':
        if (e.ok) return e.alvo === 'root' ? 'Login feito como root: funciona, mas é a chave-mestra da conta. Use o seu usuário do IAM.' : `Login feito como ${e.texto}, com senha e código MFA.`;
        return e.texto === 'mfa' ? 'Código MFA errado ou vencido: o console recusou, mesmo com a senha certa.' : 'O console recusou o login.';
      case 'nuvem-chave':
        return `Par de chaves ${e.alvo} criado: a nuvem guardou a chave pública e o ${e.alvo}.pem foi para a pasta Downloads do PC.`;
      case 'nuvem-vm':
        return `VM ${nome(e.disp)} criada${r.dispositivos.find((x) => x.id === e.disp)?.vm?.ipPublico ? ` com IP público ${r.dispositivos.find((x) => x.id === e.disp)!.vm!.ipPublico}` : ' sem IP público'}. Ela já aparece no desenho, dentro da nuvem.`;
      case 'nuvem-estado':
        return { iniciar: `${nome(e.disp)} ligada de novo.`, parar: `${nome(e.disp)} parada: não cobra processamento, só o disco.`, reiniciar: `${nome(e.disp)} reiniciada.`, encerrar: 'VM encerrada: ela e o disco foram apagados.' }[e.alvo ?? ''] ?? null;
      case 'nuvem-sg':
        return 'Regras do grupo de segurança salvas. Valem na hora, para as VMs que usam esse grupo.';
      case 'ssh':
        if (e.ok) return `${nome(e.disp)} entrou na VM por SSH, com a chave privada. O terminal agora é o da VM.`;
        return (
          {
            sg: 'O SSH saiu do escritório e o grupo de segurança da nuvem descartou: a porta 22 não está liberada para esse IP.',
            timeout: 'O SSH não chegou: nenhuma resposta (VM parada, sem IP público ou sub-rede sem rota para a internet).',
            recusado: 'O pacote chegou na VM, mas nada escuta na porta 22.',
            chave: 'A VM recusou: sem a chave privada certa não entra (essas VMs não aceitam senha).',
            usuario: 'A VM recusou o usuário. Na imagem Ubuntu o usuário é ubuntu.',
            root: 'A VM não deixa entrar como root: use o usuário da imagem e o sudo.',
            dns: 'O nome não foi encontrado no DNS.',
          } as Record<string, string>
        )[e.texto ?? ''] ?? 'O SSH falhou.';
      case 'ssh-sair':
        return 'Conexão SSH encerrada. O terminal voltou a ser o PowerShell do PC.';
      case 'apt':
        return e.alvo === 'nginx' ? 'nginx instalado: o servidor web já subiu e escuta na porta 80, dentro da VM.' : 'Lista de pacotes atualizada.';
      case 'authlog':
        return e.ok ? 'No log, só o seu acesso: os robôs nem chegam na VM.' : 'O log mostra robôs tentando entrar: é o preço de deixar o SSH aberto para o mundo.';
      case 'bmc-login':
        return e.ok ? 'Login na controladora feito: daqui você vê o hardware do servidor por dentro.' : 'A controladora recusou o login: confira o usuário.';
      case 'bmc-piscar':
        if (!e.ok) return 'LED de identificação apagado.';
        return e.texto === 'falha'
          ? `O LED azul da gaveta ${e.alvo} está piscando: é o disco com falha. Na frente do servidor, é essa a gaveta que sai.`
          : `O LED azul da gaveta ${e.alvo} está piscando, mas esse disco está ${e.texto === 'online' ? 'bom (Online)' : e.texto}. Confira o número da gaveta do disco Failed.`;
      case 'esperar':
        return `Passou ${e.alvo} hora: o rebuild andou.`;
      case 'rebuild-fim':
        return `Rebuild terminado: o disco da gaveta ${e.alvo} está Online e o volume voltou a ter redundância.`;
      case 'bmc-estrangeiro':
        if (!e.ok) return 'Não há configuração estrangeira para importar.';
        return e.alvo === 'importar' ? 'Configuração importada: a controladora voltou a usar o disco e o volume voltou.' : 'Configuração estrangeira apagada: o disco virou um disco vazio (Ready).';
      case 'switch-login':
        if (e.texto === 'console') return 'Modo privilegiado (#): agora dá para ver tudo e entrar em configure terminal.';
        return e.ok ? 'Login no painel do switch.' : 'Usuário ou senha errados no painel do switch.';
      case 'switch-ver':
        return (
          {
            vlans: 'show vlan brief: cada VLAN e as portas access dela. Porta trunk não aparece aqui.',
            status: 'Status das portas: link e VLAN de cada uma (trunk aparece como "trunk").',
            trunk: 'show interfaces trunk: as VLANs que passam no trunk. VLAN fora dessa lista não chega no roteador.',
            mac: 'Tabela MAC: em que porta e em que VLAN o switch viu cada aparelho.',
            switchport: 'Detalhe da porta: modo (access/trunk) e a VLAN de acesso.',
            run: 'running-config: a configuração em uso agora.',
            portas: 'Lista de portas do switch.',
          } as Record<string, string>
        )[e.alvo ?? ''] ?? null;
      case 'switch-porta':
        return `${e.alvo} agora: ${e.texto}${e.ok === false ? ' (desligada)' : ''}. Vale na hora; falta salvar para não perder no reinício.`;
      case 'switch-vlan':
        return e.ok === false ? `VLAN ${e.n} apagada: portas que estavam nela param de passar tráfego.` : `VLAN ${e.n}${e.alvo ? ` (${e.alvo})` : ''} criada no switch.`;
      case 'tarefas-ver': {
        const d = r.dispositivos.find((x) => x.id === e.disp);
        const u = d?.servidor?.desempenho ? uso(d) : null;
        if (e.alvo === 'desempenho') return u ? `Gerenciador de Tarefas, aba Desempenho: CPU em ${u.cpu}% e memória em ${u.memPct}%.` : 'Aba Desempenho.';
        if (e.alvo === 'detalhes') return 'Aba Detalhes: o nome do executável, o PID e a conta de usuário de cada processo.';
        if (e.alvo === 'servicos') return 'Aba Serviços: os serviços do Windows e o PID do processo de cada um.';
        if (e.texto === 'cpu') return 'Processos ordenados por CPU: quem mais usa agora fica no topo de cada grupo.';
        if (e.texto === 'mem') return 'Processos ordenados por memória.';
        return 'Aba Processos: aplicativos, processos em segundo plano e processos do Windows.';
      }
      case 'processo-fim': {
        if (!e.ok) return 'Acesso negado: o Windows protege esse processo.';
        const iguais = eventos.filter((x) => x.tipo === 'processo-fim' && x.ok && x.alvo === e.alvo).length;
        if (iguais > 1) return `${iguais} cópias de ${e.alvo} finalizadas.`;
        return e.texto ? `${e.alvo} (PID ${e.n}) finalizado, e o serviço ${e.texto} parou junto: quem depende dele vai sentir.` : `${e.alvo} (PID ${e.n}) finalizado.`;
      }
      case 'tarefa-disparou': {
        const de = r.dispositivos.find((x) => x.id === e.disp)?.servidor?.desempenho;
        const hora = de ? `${hhmm(de.relogio)}: ` : '';
        const nomeT = (e.alvo ?? '').split('\\').pop();
        if (!e.ok) return `${hora}a tarefa "${nomeT}" disparou, mas a regra "Não iniciar uma nova instância" barrou a cópia nova.`;
        if (e.texto === 'manual') return `Tarefa "${nomeT}" executada na mão: ${e.n} cópia(s) rodando agora.`;
        return (e.n ?? 0) > 1 ? `${hora}a tarefa "${nomeT}" disparou de novo e abriu mais uma cópia: agora são ${e.n} disputando a CPU.` : `${hora}a tarefa "${nomeT}" disparou e abriu o programa.`;
      }
      case 'tarefa-terminou':
        return `O programa da tarefa "${(e.alvo ?? '').split('\\').pop()}" terminou sozinho: sem outra cópia disputando o banco, ele acaba no tempo normal.`;
      case 'tarefa-parar':
        return e.n ? `Finalizar: ${e.n} cópia(s) de "${(e.alvo ?? '').split('\\').pop()}" encerrada(s) de uma vez.` : 'Nada para finalizar: a tarefa não estava rodando.';
      case 'tarefa-gatilho':
        return `Disparador de "${(e.alvo ?? '').split('\\').pop()}" agora: ${e.texto}`;
      case 'tarefa-regra':
        return `Se a tarefa já estiver em execução: ${NOME_REGRA[e.texto as RegraInstancia] ?? e.texto}.`;
      case 'tarefa-habilitar':
        return e.ok ? 'Tarefa habilitada: volta a disparar nos horários dela.' : 'Tarefa desabilitada: não dispara mais até alguém habilitar.';
      case 'agendador-ver':
        if (e.texto === 'info') return 'Get-ScheduledTaskInfo: última e próxima execução e o código do último resultado (267009 = 0x41301, "em execução"; 0 = sucesso).';
        if (e.texto === 'triggers.repetition') return 'Repetition: o Interval diz de quanto em quanto tempo a tarefa dispara de novo (PT5M = 5 minutos).';
        if (e.texto === 'settings.multipleinstances') return 'MultipleInstances: o que fazer quando a tarefa dispara e a anterior ainda está rodando.';
        return 'Lista de tarefas agendadas: repare no estado e na próxima execução.';
      case 'contador':
        return `Get-Counter: CPU em ${e.n}% agora.`;
      case 'processos': {
        const rel = (e.texto ?? '').split(',').filter((x) => x === 'relatorio').length;
        return rel > 1 ? `${rel} cópias do relatorio.exe rodando ao mesmo tempo.` : `${e.n} processo(s) listado(s).`;
      }
      case 'switch-salvar':
        return 'Configuração salva (startup-config): sobrevive a um reinício do switch.';
      case 'disco-guardar':
        return e.ok ? `Disco com defeito (S/N ${e.alvo}) separado para devolver ao fabricante pela garantia.` : 'Disco deixado na bancada.';
      case 'disco-mao-cheia':
        return 'Sua mão já está ocupada: coloque o disco que está com você numa gaveta vazia antes de puxar outro.';
      case 'disco-tirar': {
        const [estado, volume] = (e.texto ?? '').split('|');
        if (estado === 'falha') return `Disco com falha fora da gaveta ${e.alvo}. A gaveta está vazia: coloque o disco novo nela, na mesma posição.`;
        if (volume === 'offline') return `Você puxou um disco BOM de um volume que já estava degradado: o volume parou e a unidade sumiu do Windows. Coloque o disco de volta na mesma gaveta.`;
        return `Disco funcionando fora da gaveta ${e.alvo}: o volume ficou sem redundância. Em servidor de cliente, só puxe o disco que a controladora mandou piscar.`;
      }
      case 'disco-colocar':
        return (
          {
            rebuild: `Disco na gaveta ${e.alvo}: a controladora começou o rebuild sozinha, copiando a paridade dos outros discos para ele.`,
            estrangeiro: `Disco de volta na gaveta ${e.alvo}, mas a controladora não confia mais nele: aparece como configuração estrangeira (Foreign). Importe na página da controladora.`,
            falha: `Você colocou de volta o disco com defeito na gaveta ${e.alvo}: ele continua Failed.`,
            pronto: `Disco novo na gaveta ${e.alvo}, mas ela não faz parte de nenhum volume: ficou como Ready, sem uso.`,
            online: `Disco na gaveta ${e.alvo}.`,
          } as Record<string, string>
        )[e.texto ?? ''] ?? `Disco na gaveta ${e.alvo}.`;
      case 'fonte-cabo':
        if (e.texto === 'desligou') return 'As duas fontes ficaram sem energia: o servidor desligou na hora, sem desligar o Windows direito.';
        if (!e.ok) return `Cabo da fonte ${e.alvo} desligado: o servidor segue pela outra fonte, mas sem redundância.`;
        return e.texto === 'redundante' ? `Cabo da fonte ${e.alvo} ligado: as duas fontes com energia, redundância de volta.` : `Cabo da fonte ${e.alvo} ligado.`;
      case 'backup':
        return e.ok ? 'O backup da noite passada rodou certo: se algo der errado na troca, há de onde restaurar.' : 'Não há backup para conferir neste servidor.';
      case 'discos-fisicos':
        return 'O Windows vê um disco por volume e diz Healthy: quem sabe dos discos de verdade é a controladora.';
      case 'zabbix-login':
        return e.ok ? 'Login no Zabbix feito.' : 'O Zabbix recusou o login: confira o usuário.';
      case 'zabbix-ack':
        return e.ok ? `Problema de ${hostZbx(e.alvo)} reconhecido: o time vê que você está cuidando dele.` : `Mensagem registrada no problema de ${hostZbx(e.alvo)}.`;
      case 'zabbix-fechar':
        return e.ok ? 'Problema fechado.' : 'Problema fechado à mão, mas a causa continua: o Zabbix só avisa de novo quando o host voltar e cair outra vez.';
      case 'zabbix-ok':
        return `O Zabbix confirmou: "${e.texto}" em ${hostZbx(e.alvo)} está resolvido.`;
      case 'zabbix-problema':
        return `Problema novo no Zabbix: ${hostZbx(e.alvo)}, "${e.texto}".`;
      case 'zabbix-host':
        return e.texto === 'removido' ? 'Host apagado do Zabbix.' : `Host ${hostZbx(e.alvo)} ${e.texto === 'criado' ? 'cadastrado: o proxy já começou a perguntar por ele' : 'atualizado'}.`;
      case 'zabbix_get':
        if (e.ok) return `O agente de ${e.alvo} respondeu ao proxy.`;
        return (
          {
            recusado: `Connection refused: ${e.alvo} está na rede, mas ninguém atende na porta 10050 (o serviço do agente não está rodando).`,
            acesso: `O agente de ${e.alvo} atendeu e fechou a conexão: o IP do proxy não está no Server= dele.`,
            timeout: `Sem resposta de ${e.alvo} na porta 10050: equipamento fora, firewall ou IP errado.`,
          } as Record<string, string>
        )[e.texto ?? ''] ?? 'O agente não respondeu.';
      case 'agente-conf':
        return 'zabbix_agent2.conf salvo. O agente só vai ler quando o serviço reiniciar.';
      case 'stop-service':
        return `Serviço ${e.alvo} parado.`;
      case 'encaminhamento':
        return e.ok ? `Redirecionamento criado: quem chegar de fora na porta ${e.alvo?.split('>')[0]} vai para ${e.alvo?.split('>')[1]}.` : 'Redirecionamento removido.';
    }
  }
  return null;
}
