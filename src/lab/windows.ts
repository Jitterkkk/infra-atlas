/*
 * Terminal do Windows (PowerShell) do laboratório. Entende os comandos que o
 * Atlas ensina e responde do jeito que o Windows em português responde.
 */
import { finalizar, grupoAD, mapear, desmapear, relogar, renovar, MENSAGEM_ACESSO, compartilhar, definirNtfs } from './acoes';
import { ehIP, mascaraDe } from './ip';
import { animacaoDe, clonar, disp, donoDoIP, rastrear, resolver, semDominio, temLink, testarPorta, type RespostaDns } from './rede';
import type { Dispositivo, EtapaAnimacao, EventoLab, LinhaSaida, NivelNtfs, NivelPermissao, Pasta, Rede, Resultado } from './tipos';
import { CAMINHO_CONF, logAgente, pararAgente, recarregarAgente, SERVICO_AGENTE, textoConf } from './zabbix';
import { discosNoWindows } from './hardware';
import { AJUDA_DESEMPENHO, comandoDesempenho } from './desempenho';

/* ============ Utilidades ============ */

export function separar(linha: string): string[] {
  const out: string[] = [];
  let atual = '';
  let aspas: string | null = null;
  let tem = false;
  for (const ch of linha) {
    if (aspas) {
      if (ch === aspas) aspas = null;
      else atual += ch;
      continue;
    }
    if (ch === '"' || ch === "'") {
      aspas = ch;
      tem = true;
      continue;
    }
    if (/\s/.test(ch)) {
      if (atual || tem) out.push(atual);
      atual = '';
      tem = false;
      continue;
    }
    atual += ch;
  }
  if (atual || tem) out.push(atual);
  return out;
}

/** Valor de um parâmetro "-Nome valor" (aceita abreviação, como o PowerShell). */
function parametro(t: string[], ...nomes: string[]): string | undefined {
  for (let i = 1; i < t.length - 1; i++) {
    const x = t[i].toLowerCase();
    if (!x.startsWith('-') || x.length < 2) continue;
    if (nomes.some((n) => n.toLowerCase().startsWith(x.slice(1)))) return t[i + 1];
  }
  return undefined;
}

/** Argumentos sem "-" na frente (pula o valor dos parâmetros). */
function posicionais(t: string[]): string[] {
  const out: string[] = [];
  for (let i = 1; i < t.length; i++) {
    if (t[i].startsWith('-') && t[i].length > 1 && !/^-\d/.test(t[i])) {
      i++;
      continue;
    }
    out.push(t[i]);
  }
  return out;
}

const L = (texto: string, tipo?: LinhaSaida['tipo'], pausa?: boolean): LinhaSaida => ({ texto, tipo, ...(pausa ? { pausa } : {}) });
const campo = (rotulo: string, valor = '') => `${`   ${rotulo}${' .'.repeat(30)}`.slice(0, 46).trimEnd().padEnd(46)} : ${valor}`;
const col = (s: string | number, n: number) => String(s).padEnd(n);

function nao(comando: string): LinhaSaida[] {
  return [
    L(`${comando} : O termo '${comando}' não é reconhecido como nome de cmdlet, função, arquivo de script ou programa operável.`, 'erro'),
    L('Digite ajuda para ver os comandos que funcionam neste laboratório.', 'dica'),
  ];
}

const usuarioDe = (d: Dispositivo) => d.sessao?.usuario ?? (d.sistema === 'windows-server' ? `${d.nome}\\Administrador` : `${d.nome}\\usuario`);

export function promptWindows(d: Dispositivo): string {
  const u = semDominio(usuarioDe(d));
  return `PS C:\\Users\\${u.charAt(0).toUpperCase()}${u.slice(1)}>`;
}

/* ============ Comandos de rede ============ */

function ipconfig(r: Rede, d: Dispositivo, opcao: string): LinhaSaida[] {
  const all = opcao === '/all';
  const out = ['', 'Configuração de IP do Windows', ''];
  if (all) {
    out.push(campo('Nome do host', d.nome), campo('Sufixo DNS primário', r.dominio ?? ''), campo('Tipo de nó', 'híbrido'), '');
  }
  out.push('Adaptador Ethernet Ethernet:', '');
  const ip = d.ip;
  if (!temLink(r, d.id)) {
    out.push(campo('Estado da mídia', 'mídia desconectada'), campo('Sufixo DNS específico de conexão'));
    if (all) out.push(campo('Descrição', 'Intel(R) Ethernet Connection I219-V'), campo('Endereço Físico', d.mac.toUpperCase()), campo('DHCP Habilitado', ip?.modo === 'dhcp' ? 'Sim' : 'Não'));
    return out.map((t) => L(t));
  }
  out.push(campo('Sufixo DNS específico de conexão', ip?.modo === 'dhcp' && !ip.apipa ? (r.dominio ?? '') : ''));
  if (all) out.push(campo('Descrição', 'Intel(R) Ethernet Connection I219-V'), campo('Endereço Físico', d.mac.toUpperCase()), campo('DHCP Habilitado', ip?.modo === 'dhcp' ? 'Sim' : 'Não'));
  if (ip?.ip && ip.prefixo !== undefined) {
    out.push(ip.apipa ? campo('Endereço IPv4 de Configuração Automática', ip.ip) : campo('Endereço IPv4', `${ip.ip}${all ? '(Preferencial)' : ''}`));
    out.push(campo('Máscara de Sub-rede', mascaraDe(ip.prefixo)));
    out.push(campo('Gateway Padrão', ip.gateway ?? ''));
    if (all) {
      if (ip.modo === 'dhcp' && !ip.apipa) out.push(campo('Servidor DHCP', ip.gateway ?? ''));
      out.push(campo('Servidores DNS', ip.dns[0] ?? ''));
      ip.dns.slice(1).forEach((s) => out.push(`${' '.repeat(49)}${s}`));
    }
  } else {
    out.push(campo('Gateway Padrão'));
  }
  return out.map((t) => L(t));
}

const ttlDe = (r: Rede, id?: string) => {
  if (!id) return 64;
  const d = disp(r, id);
  if (d.tipo === 'internet') return 117;
  return d.sistema === 'windows' || d.sistema === 'windows-server' ? 128 : 64;
};

function animacaoDns(res: RespostaDns, nome: string): EtapaAnimacao[] {
  if (res.caminho.length < 2) return [];
  if (!res.ok && res.erro === 'tempo-esgotado') return [{ rotas: [{ caminho: res.caminho, tipo: 'normal', rotulo: `DNS: quem é ${nome}?`, bloqueado: true }] }];
  return [
    { rotas: [{ caminho: res.caminho, tipo: 'normal', rotulo: `DNS: quem é ${nome}?` }] },
    { rotas: [{ caminho: [...res.caminho].reverse(), tipo: res.ok ? 'resposta' : 'erro', rotulo: res.ok ? `${nome} = ${res.ip}` : 'não sei' }] },
  ];
}

function ping(r: Rede, d: Dispositivo, t: string[]): Resultado {
  const alvo = posicionais(t)[0];
  if (!alvo) return finalizar(r, [L('Uso: ping <endereço ou nome>   ex.: ping 192.168.1.1', 'dica')]);
  const n = Math.min(Math.max(Number(parametro(t, 'n')) || 4, 1), 6);
  const dns = resolver(r, d.id, alvo, true);
  const animDns = ehIP(alvo) ? [] : animacaoDns(dns, alvo);
  if (!dns.ok || !dns.ip) {
    return finalizar(
      r,
      [L(`A solicitação ping não pôde encontrar o host ${alvo}. Verifique o nome e tente novamente.`, 'erro')],
      [{ tipo: 'ping', disp: d.id, ok: false, alvo, texto: alvo }],
      animDns,
    );
  }
  const ip = dns.ip;
  const tr = rastrear(r, d.id, ip, { protocolo: 'icmp' });
  const out: LinhaSaida[] = [L(''), L(`Disparando ${ehIP(alvo) ? ip : `${alvo} [${ip}]`} com 32 bytes de dados:`)];
  let recebidos = 0;
  for (let i = 0; i < n; i++) {
    if (tr.ok) {
      recebidos++;
      const tempo = tr.internet ? `=${13 + ((i * 7) % 3)}ms` : '<1ms';
      out.push(L(`Resposta de ${ip}: bytes=32 tempo${tempo} TTL=${ttlDe(r, tr.alvo)}`, 'ok', true));
    } else if (tr.erro === 'falha-geral') {
      out.push(L('PING: falha na transmissão. Falha geral.', 'erro', true));
    } else if (tr.erro === 'host-inacessivel') {
      out.push(L(`Resposta de ${tr.quemRespondeu}: Host de destino inacessível.`, 'erro', true));
    } else if (tr.erro === 'rede-inacessivel') {
      out.push(L(`Resposta de ${tr.quemRespondeu}: Rede de destino inacessível.`, 'erro', true));
    } else {
      out.push(L('Esgotado o tempo limite do pedido.', 'erro', true));
    }
  }
  // "inacessível" conta como recebido no Windows (veio uma resposta, mesmo de erro)
  const contados = tr.ok ? recebidos : tr.erro === 'host-inacessivel' || tr.erro === 'rede-inacessivel' ? n : 0;
  const perdidos = n - contados;
  out.push(L(''), L(`Estatísticas do Ping para ${ip}:`), L(`    Pacotes: Enviados = ${n}, Recebidos = ${contados}, Perdidos = ${perdidos} (${Math.round((perdidos / n) * 100)}% de perda),`));
  if (tr.ok) {
    const ms = tr.internet ? [13, 15, 14] : [0, 1, 0];
    out.push(L('Aproximar um número redondo de viagens em milissegundos:'), L(`    Mínimo = ${ms[0]}ms, Máximo = ${ms[1]}ms, Média = ${ms[2]}ms`));
  }
  return finalizar(r, out, [{ tipo: 'ping', disp: d.id, ok: tr.ok, alvo: ip, texto: alvo }], [...animDns, ...animacaoDe(tr, `ping ${ip}`)]);
}

function tracert(r: Rede, d: Dispositivo, t: string[]): Resultado {
  // -d (não resolve nomes), -4 e -6 não levam valor; -h e -w levam
  const alvo = posicionais(t.filter((x) => !/^[-/][d46]$/i.test(x)))[0];
  if (!alvo) return finalizar(r, [L('Uso: tracert <endereço ou nome>', 'dica')]);
  const dns = resolver(r, d.id, alvo, true);
  if (!dns.ok || !dns.ip) return finalizar(r, [L(`Não foi possível resolver o nome do sistema de destino ${alvo}.`, 'erro')], [{ tipo: 'tracert', disp: d.id, ok: false, alvo }]);
  const tr = rastrear(r, d.id, dns.ip, { protocolo: 'icmp' });
  const out: LinhaSaida[] = [L(''), L(`Rastreando a rota para ${ehIP(alvo) ? dns.ip : `${alvo} [${dns.ip}]`}`), L('com no máximo 30 saltos:'), L('')];
  const saltos = tr.ok ? (tr.saltos.length ? tr.saltos : [dns.ip]) : tr.saltos;
  saltos.forEach((s, i) => {
    const ms = i === 0 ? '<1 ms' : `${i * 5 + 3} ms`;
    out.push(L(`  ${i + 1}    ${ms.padStart(5)}    ${ms.padStart(5)}    ${ms.padStart(5)}  ${s}`, undefined, true));
  });
  if (!tr.ok) {
    if (tr.erro === 'falha-geral') out.push(L('Falha na transmissão. Falha geral.', 'erro'));
    else if (tr.erro === 'rede-inacessivel' || tr.erro === 'host-inacessivel') out.push(L(`  ${saltos.length + 1}  ${tr.quemRespondeu}  relatórios: ${tr.erro === 'rede-inacessivel' ? 'Rede' : 'Host'} de destino inacessível.`, 'erro'));
    else for (let i = 0; i < 3; i++) out.push(L(`  ${saltos.length + i + 1}     *        *        *     Esgotado o tempo limite do pedido.`, 'erro', true));
  }
  out.push(L(''), L('Rastreamento concluído.'));
  return finalizar(r, out, [{ tipo: 'tracert', disp: d.id, ok: tr.ok, alvo: dns.ip, n: saltos.length, texto: tr.ok ? undefined : tr.erro }], animacaoDe(tr, 'tracert'));
}

function nslookup(r: Rede, d: Dispositivo, t: string[]): Resultado {
  const [nome, servidor] = posicionais(t);
  if (!nome) return finalizar(r, [L('Uso: nslookup <nome>   ex.: nslookup google.com', 'dica')]);
  const res = resolver(r, d.id, nome, false, servidor);
  const srvIP = res.servidor ?? servidor ?? d.ip?.dns[0];
  const srvNome = res.nomeServidor ?? 'UnKnown';
  const cab = [L(`Servidor:  ${srvNome}`), L(`Address:  ${srvIP ?? '-'}`), L('')];
  const ev: EventoLab = { tipo: 'nslookup', disp: d.id, ok: res.ok, alvo: nome };
  const anim = animacaoDns(res, nome);
  if (res.ok) {
    return finalizar(
      r,
      [...cab, ...(res.autoritativa ? [] : [L('Não é resposta autoritativa:')]), L(`Nome:    ${res.nome}`, 'ok'), L(`Address:  ${res.ip}`, 'ok'), L('')],
      [ev],
      anim,
    );
  }
  if (res.erro === 'sem-dns') return finalizar(r, [L('*** Nenhum servidor DNS configurado neste computador.', 'erro'), L('Confira a placa de rede (ipconfig /all).', 'dica')], [ev]);
  if (res.erro === 'tempo-esgotado') {
    return finalizar(r, [L('DNS request timed out.', 'erro', true), L('    timeout was 2 seconds.'), ...cab, L(`*** Tempo limite da solicitação para ${srvNome} esgotado`, 'erro')], [ev], anim);
  }
  if (res.erro === 'recusado') return finalizar(r, [...cab, L(`*** ${srvNome} não encontrou ${nome}: Query refused`, 'erro')], [ev], anim);
  return finalizar(r, [...cab, L(`*** ${srvNome} não encontrou ${nome}: Non-existent domain`, 'erro')], [ev], anim);
}

const PORTAS_COMUNS: Record<string, number> = { smb: 445, rdp: 3389, http: 80, winrm: 5985 };

function testNetConnection(r: Rede, d: Dispositivo, t: string[]): Resultado {
  const alvo = parametro(t, 'ComputerName') ?? posicionais(t)[0];
  if (!alvo) return finalizar(r, [L('Uso: Test-NetConnection <ip ou nome> -Port <porta>', 'dica')]);
  const comum = parametro(t, 'CommonTCPPort')?.toLowerCase();
  const porta = Number(parametro(t, 'Port')) || (comum ? PORTAS_COMUNS[comum] : undefined);
  const dns = resolver(r, d.id, alvo, true);
  if (!dns.ok || !dns.ip) {
    return finalizar(
      r,
      [L(`AVISO: Name resolution of ${alvo} failed`, 'aviso'), L(''), L(`ComputerName   : ${alvo}`), L('RemoteAddress  :'), L('PingSucceeded  : False', 'erro')],
      [{ tipo: porta ? 'tcp' : 'ping', disp: d.id, ok: false, alvo: porta ? `${alvo}:${porta}` : alvo }],
    );
  }
  const minha = d.ip?.ip ?? '';
  if (!porta) {
    const tr = rastrear(r, d.id, dns.ip, { protocolo: 'icmp' });
    const out = [
      ...(tr.ok ? [] : [L(`AVISO: Ping to ${dns.ip} failed with status: TimedOut`, 'aviso')]),
      L(''),
      L(`ComputerName           : ${alvo}`),
      L(`RemoteAddress          : ${dns.ip}`),
      L('InterfaceAlias         : Ethernet'),
      L(`SourceAddress          : ${minha}`),
      L(`PingSucceeded          : ${tr.ok ? 'True' : 'False'}`, tr.ok ? 'ok' : 'erro'),
      L(`PingReplyDetails (RTT) : ${tr.ok ? (tr.internet ? 14 : 1) : 0} ms`),
      L(''),
    ];
    return finalizar(r, out, [{ tipo: 'ping', disp: d.id, ok: tr.ok, alvo: dns.ip, texto: alvo }], animacaoDe(tr, `ping ${dns.ip}`));
  }
  const { rastreio, aberta } = testarPorta(r, d.id, dns.ip, porta);
  const out = [
    ...(aberta ? [] : [L(`AVISO: TCP connect to (${dns.ip} : ${porta}) failed`, 'aviso')]),
    ...(rastreio.ok || aberta ? [] : [L(`AVISO: Ping to ${dns.ip} failed with status: TimedOut`, 'aviso')]),
    L(''),
    L(`ComputerName     : ${alvo}`),
    L(`RemoteAddress    : ${dns.ip}`),
    L(`RemotePort       : ${porta}`),
    L('InterfaceAlias   : Ethernet'),
    L(`SourceAddress    : ${minha}`),
    L(`TcpTestSucceeded : ${aberta ? 'True' : 'False'}`, aberta ? 'ok' : 'erro'),
    L(''),
  ];
  const anim: EtapaAnimacao[] = rastreio.ok
    ? [
        { rotas: [{ caminho: rastreio.caminho, tipo: 'normal', rotulo: `TCP ${porta}: posso conectar?` }] },
        { rotas: [{ caminho: [...rastreio.caminho].reverse(), tipo: aberta ? 'resposta' : 'erro', rotulo: aberta ? 'porta aberta' : 'porta fechada' }] },
      ]
    : animacaoDe(rastreio, `TCP ${porta}`);
  return finalizar(r, out, [{ tipo: 'tcp', disp: d.id, ok: aberta, alvo: `${dns.ip}:${porta}`, texto: alvo }], anim);
}

function arp(r: Rede, d: Dispositivo): Resultado {
  if (!d.ip?.ip || d.ip.prefixo === undefined) return finalizar(r, [L('Nenhuma entrada ARP encontrada.')]);
  const vizinhos = r.dispositivos.filter((x) => x.id !== d.id && x.ligado && ((x.ip?.ip && rastrear(r, d.id, x.ip.ip).ok && rastrear(r, d.id, x.ip.ip).caminho.length) || x.roteador));
  const out = [L(''), L(`Interface: ${d.ip.ip} --- 0x5`), L('  Endereço IP           Endereço físico       Tipo')];
  for (const v of vizinhos) {
    const ip = v.roteador ? v.roteador.enderecos.find((e) => d.ip?.gateway === e.ip)?.ip : v.ip?.ip;
    if (!ip || ip === d.ip.ip) continue;
    const tr = rastrear(r, d.id, ip);
    if (!tr.ok || tr.saltos.length) continue;
    out.push(L(`  ${col(ip, 22)}${col(v.mac.replace(/:/g, '-').toLowerCase(), 22)}dinâmico`));
  }
  out.push(L(`  ${col('192.168.1.255', 22)}${col('ff-ff-ff-ff-ff-ff', 22)}estático`));
  return finalizar(r, out, [{ tipo: 'arp', disp: d.id }]);
}

/* ============ Sessão e pastas no PC ============ */

const ERRO_NET_USE: Record<string, [number, string]> = {
  nome: [53, 'O caminho da rede não foi encontrado.'],
  rede: [53, 'O caminho da rede não foi encontrado.'],
  compartilhamento: [67, 'Não foi possível encontrar o nome da rede.'],
  'acesso-negado': [5, 'Acesso negado.'],
};

function netUse(r: Rede, d: Dispositivo, t: string[]): Resultado {
  const args = t.slice(2);
  if (!args.length) {
    const lista = d.unidades ?? [];
    const out = [L('Novas conexões serão lembradas.'), L('')];
    if (!lista.length) out.push(L('Não há entradas na lista.'));
    else {
      out.push(L(`${col('Status', 13)}${col('Local', 10)}${col('Remoto', 30)}Rede`), L('-'.repeat(79)));
      lista.forEach((u) => out.push(L(`${col('OK', 13)}${col(u.letra, 10)}${col(u.caminho, 30)}Microsoft Windows Network`)));
      out.push(L('O comando foi concluído com êxito.'));
    }
    return finalizar(r, out);
  }
  let letra = args[0].toUpperCase();
  if (args.some((a) => a.toLowerCase() === '/delete' || a.toLowerCase() === '/d')) {
    const res = desmapear(r, d.id, letra);
    return { ...res, saida: [L(`${letra} foi excluído com êxito.`, 'ok')] };
  }
  if (letra === '*') {
    const usadas = new Set((d.unidades ?? []).map((u) => u.letra));
    letra = [...'ZYXWVUTSRQPONMLKJIHGFE'].map((x) => `${x}:`).find((x) => !usadas.has(x)) ?? 'Z:';
  }
  const unc = args.find((a) => a.startsWith('\\\\'));
  if (!/^[A-Z]:$/.test(letra) || !unc) {
    return finalizar(r, [L('A sintaxe deste comando é:', 'erro'), L('NET USE [letra:] \\\\servidor\\compartilhamento [/PERSISTENT:YES]'), L('ex.: net use F: \\\\SRV-ARQ01\\Financeiro', 'dica')]);
  }
  const res = mapear(r, d.id, letra, unc);
  if (res.erro && res.erro !== 'caminho') {
    const [n, msg] = ERRO_NET_USE[res.erro];
    return { ...res, saida: [L(`Erro de sistema ${n}.`, 'erro'), L(''), L(msg, 'erro')] };
  }
  if (res.erro) return { ...res, saida: [L(MENSAGEM_ACESSO.caminho, 'erro')] };
  return { ...res, saida: [L(`${letra === args[0].toUpperCase() ? '' : `A unidade ${letra} está conectada a ${unc}.\n`}Comando concluído com êxito.`, 'ok')] };
}

function whoami(r: Rede, d: Dispositivo, t: string[]): Resultado {
  const u = usuarioDe(d);
  if (t[1]?.toLowerCase() !== '/groups') return finalizar(r, [L(u.toLowerCase())]);
  const dom = r.dominio?.split('.')[0].toUpperCase() ?? d.nome;
  const grupos = ['Todos', 'BUILTIN\\Usuários', 'NT AUTHORITY\\Usuários autenticados', `${dom}\\Usuários do domínio`, ...(d.sessao?.grupos ?? []).map((g) => `${dom}\\${g}`)];
  const out = [L(''), L('INFORMAÇÕES DE GRUPO'), L('--------------------'), L(''), L(`${col('Nome do grupo', 44)}Tipo`), L(`${'='.repeat(43)} ${'='.repeat(16)}`)];
  grupos.forEach((g) => out.push(L(`${col(g, 44)}${g.includes('\\') && g.startsWith(dom) ? 'Grupo' : 'Grupo conhecido'}`, g.startsWith(`${dom}\\GG`) ? 'ok' : undefined)));
  return finalizar(r, out, [{ tipo: 'whoami', disp: d.id }]);
}

/* ============ Servidor ============ */

const livre = (dk: { totalGB: number; usadoGB: number }) => dk.totalGB - dk.usadoGB;
const fmtGB = (gb: number) => (gb < 1 ? `${Math.round(gb * 1024)} MB` : `${gb.toFixed(1).replace('.', ',')} GB`);

function servicoNaoSobe(d: Dispositivo, nome: string): string | undefined {
  const s = d.servidor!.servicos.find((x) => x.nome.toLowerCase() === nome.toLowerCase());
  if (!s) return undefined;
  if (s.precisaDisco) {
    const dk = d.servidor!.discos.find((x) => x.letra === s.precisaDisco);
    if (dk && livre(dk) < 1) return `não há espaço livre no disco ${dk.letra}: (${fmtGB(livre(dk))} livres). O banco de dados não consegue gravar.`;
  }
  return s.falha;
}

function getService(r: Rede, d: Dispositivo, t: string[]): Resultado {
  const filtro = (parametro(t, 'Name') ?? posicionais(t)[0])?.toLowerCase();
  const lista = d.servidor!.servicos.filter((s) => !filtro || s.nome.toLowerCase() === filtro || s.exibicao.toLowerCase().includes(filtro.replace(/\*/g, '')));
  if (!lista.length) return finalizar(r, [L(`Get-Service : Não é possível localizar um serviço com o nome de serviço '${filtro}'.`, 'erro')]);
  const out = [L(''), L(`${col('Status', 9)}${col('Name', 19)}DisplayName`), L(`${col('------', 9)}${col('----', 19)}-----------`)];
  lista.forEach((s) => out.push(L(`${col(s.rodando ? 'Running' : 'Stopped', 9)}${col(s.nome, 19)}${s.exibicao}`, s.rodando ? undefined : 'erro')));
  out.push(L(''));
  return finalizar(r, out, [{ tipo: 'get-service', disp: d.id, alvo: filtro }]);
}

function startService(r0: Rede, d0: Dispositivo, t: string[], reiniciar: boolean): Resultado {
  const nome = parametro(t, 'Name') ?? posicionais(t)[0];
  const r = clonar(r0);
  const d = disp(r, d0.id);
  const s = nome && d.servidor!.servicos.find((x) => x.nome.toLowerCase() === nome.toLowerCase());
  const cmd = reiniciar ? 'Restart-Service' : 'Start-Service';
  if (!s) return finalizar(r, [L(`${cmd} : Não é possível localizar um serviço com o nome de serviço '${nome ?? ''}'.`, 'erro')]);
  const motivo = servicoNaoSobe(d, s.nome);
  if (motivo) {
    s.rodando = false;
    d.servidor!.eventos.unshift({ hora: 'agora', id: 7000, nivel: 'Erro', fonte: 'Service Control Manager', mensagem: `O serviço ${s.exibicao} não pôde ser iniciado: ${motivo}` });
    return finalizar(
      r,
      [L(`${cmd} : Falha ao iniciar o serviço '${s.exibicao} (${s.nome})'.`, 'erro'), L(`    Motivo: ${motivo}`, 'erro'), L('Resolva a causa e tente de novo. O log (Get-WinEvent) conta o que aconteceu.', 'dica')],
      [{ tipo: 'start-service', disp: d.id, ok: false, alvo: s.nome }],
    );
  }
  const estava = s.rodando;
  s.rodando = true;
  // o agente do Zabbix só lê o zabbix_agent2.conf quando o serviço sobe
  if (s.nome === SERVICO_AGENTE) recarregarAgente(d, r, estava);
  return finalizar(r, [L(`✓ ${s.exibicao} em execução.`, 'ok')], [{ tipo: 'start-service', disp: d.id, ok: true, alvo: s.nome }]);
}

function stopService(r0: Rede, d0: Dispositivo, t: string[]): Resultado {
  const nome = parametro(t, 'Name') ?? posicionais(t)[0];
  const r = clonar(r0);
  const d = disp(r, d0.id);
  const s = nome && d.servidor!.servicos.find((x) => x.nome.toLowerCase() === nome.toLowerCase());
  if (!s) return finalizar(r, [L(`Stop-Service : Não é possível localizar um serviço com o nome de serviço '${nome ?? ''}'.`, 'erro')]);
  if (s.rodando && s.nome === SERVICO_AGENTE) pararAgente(d, r);
  s.rodando = false;
  return finalizar(r, [L(`${s.exibicao} parado.`, 'aviso')], [{ tipo: 'stop-service', disp: d.id, ok: true, alvo: s.nome }]);
}

/** Os botões Iniciar/Parar/Reiniciar do painel do servidor (o mesmo que os comandos). */
export function acaoServico(r: Rede, dispId: string, nome: string, acao: 'iniciar' | 'parar' | 'reiniciar'): Resultado {
  const d = disp(r, dispId);
  if (acao === 'parar') return stopService(r, d, ['Stop-Service', nome]);
  return startService(r, d, [acao === 'reiniciar' ? 'Restart-Service' : 'Start-Service', nome], acao === 'reiniciar');
}

/** Get-Content: só os arquivos do agente do Zabbix existem neste laboratório. */
function getContent(r: Rede, d: Dispositivo, t: string[]): Resultado {
  const caminho = (parametro(t, 'Path') ?? posicionais(t)[0] ?? '').replace(/\//g, '\\');
  const cauda = Number(parametro(t, 'Tail', 'Last')) || 0;
  if (!caminho) return finalizar(r, [L('Get-Content : Não é possível associar o argumento ao parâmetro \'Path\' porque ele é nulo.', 'erro')]);
  const nome = caminho.toLowerCase().split('\\').pop() ?? '';
  if (d.agente && nome === 'zabbix_agent2.conf') return finalizar(r, textoConf(d.agente).map((x) => L(x, x.startsWith('#') || !x ? undefined : 'ok')), [{ tipo: 'ler-conf', disp: d.id }]);
  if (d.agente && nome === 'zabbix_agent2.log') {
    const linhas = logAgente(r, d);
    return finalizar(
      r,
      (cauda ? linhas.slice(-cauda) : linhas).map((x) => L(x, /rejected|fail/.test(x) ? 'erro' : /stopped/.test(x) ? 'aviso' : undefined)),
      [{ tipo: 'ler-log-agente', disp: d.id }],
    );
  }
  return finalizar(r, [L(`Get-Content : Não é possível localizar o caminho '${caminho}' porque ele não existe.`, 'erro'), ...(d.agente ? [L(`Os arquivos do agente ficam em "${CAMINHO_CONF.replace(/\\[^\\]+$/, '')}".`, 'dica')] : [])]);
}

function getWinEvent(r: Rede, d: Dispositivo, linha: string): Resultado {
  const ids = /id\s*=\s*([\d,\s]+)/i.exec(linha)?.[1].split(',').map((x) => Number(x.trim())).filter(Boolean);
  const lista = d.servidor!.eventos.filter((e) => !ids?.length || ids.includes(e.id)).slice(0, 10);
  if (!lista.length) return finalizar(r, [L('Get-WinEvent : Nenhum evento foi encontrado que corresponda aos critérios de seleção especificados.', 'erro')], [{ tipo: 'eventos', disp: d.id }]);
  const out = [L(''), L(`${col('TimeCreated', 18)}${col('Id', 7)}${col('Nível', 13)}${col('Fonte', 28)}Mensagem`), L(`${col('-----------', 18)}${col('--', 7)}${col('-----', 13)}${col('-----', 28)}--------`)];
  lista.forEach((e) => out.push(L(`${col(e.hora, 18)}${col(e.id, 7)}${col(e.nivel, 13)}${col(e.fonte, 28)}${e.mensagem}`, e.nivel === 'Erro' ? 'erro' : e.nivel === 'Aviso' ? 'aviso' : undefined)));
  out.push(L(''));
  return finalizar(r, out, [{ tipo: 'eventos', disp: d.id }]);
}

function getPhysicalDisk(r: Rede, d: Dispositivo): Resultado {
  if (!d.chassi) {
    const out = [L(''), L(`${col('Number', 7)}${col('FriendlyName', 26)}${col('MediaType', 12)}${col('HealthStatus', 13)}Size`), L(`${col('------', 7)}${col('------------', 26)}${col('---------', 12)}${col('------------', 13)}----`)];
    d.servidor!.discos.forEach((dk, i) => out.push(L(`${col(i, 7)}${col('Virtual HD', 26)}${col('Unspecified', 12)}${col('Healthy', 13)}${fmtGB(dk.totalGB)}`)));
    return finalizar(r, [...out, L('')], [{ tipo: 'discos-fisicos', disp: d.id }]);
  }
  return finalizar(
    r,
    [...discosNoWindows(d), L('Com controladora RAID, o Windows vê um disco por volume. O estado de cada disco de verdade fica na controladora (página de gerência do servidor).', 'dica')],
    [{ tipo: 'discos-fisicos', disp: d.id }],
  );
}

/** Get-WBSummary: o resumo do Backup do Windows Server. */
function getWbSummary(r: Rede, d: Dispositivo): Resultado {
  const b = d.servidor!.backup;
  if (!b) return finalizar(r, [L("Get-WBSummary : O termo 'Get-WBSummary' não é reconhecido. Instale o recurso Backup do Windows Server.", 'erro')], [{ tipo: 'backup', disp: d.id, ok: false }]);
  const linhas: [string, string][] = [
    ['NextBackupTime', b.proximo],
    ['NumberOfVersions', String(b.versoes)],
    ['LastSuccessfulBackupTime', b.ultimo],
    ['LastSuccessfulBackupTargetPath', b.destino],
    ['LastSuccessfulBackupTargetLabel', `${d.nome} 2025_03_10 18:12 DISK_01`],
    ['LastBackupTime', b.ultimo],
    ['LastBackupTarget', b.destino],
    ['DetailedMessage', ''],
    ['LastBackupResultHR', String(b.resultado)],
    ['LastBackupResultDetailedHR', String(b.resultado)],
    ['CurrentOperationStatus', 'NoOperationInProgress'],
  ];
  return finalizar(
    r,
    [L(''), ...linhas.map(([k, v]) => L(`${col(k, 36)}: ${v}`, k === 'LastSuccessfulBackupTime' || (k === 'LastBackupResultHR' && b.resultado === 0) ? 'ok' : undefined)), L('')],
    [{ tipo: 'backup', disp: d.id, ok: b.resultado === 0 }],
  );
}

/** wbadmin get versions: as cópias que dá para restaurar. */
function wbadmin(r: Rede, d: Dispositivo, t: string[]): Resultado {
  const b = d.servidor!.backup;
  const sub = t.slice(1).map((x) => x.toLowerCase()).join(' ');
  const cab = [L('wbadmin 1.0 - Ferramenta de linha de comando de backup'), L('(C) Copyright Microsoft Corporation. Todos os direitos reservados.'), L('')];
  if (sub !== 'get versions') return finalizar(r, [...cab, L('ERRO - Comando não suportado neste laboratório. Use: wbadmin get versions', 'erro')]);
  if (!b) return finalizar(r, [...cab, L('ERRO - Não há backups disponíveis.', 'erro')], [{ tipo: 'backup', disp: d.id, ok: false }]);
  const [dia, h] = b.ultimo.split(' ');
  const [dd, mm, aaaa] = dia.split('/');
  // o identificador da versão é em UTC (3 horas a mais que o horário de Brasília)
  const utc = new Date(Date.UTC(Number(aaaa), Number(mm) - 1, Number(dd), Number(h.slice(0, 2)) + 3, Number(h.slice(3, 5))));
  const id = `${String(utc.getUTCMonth() + 1).padStart(2, '0')}/${String(utc.getUTCDate()).padStart(2, '0')}/${utc.getUTCFullYear()}-${String(utc.getUTCHours()).padStart(2, '0')}:${String(utc.getUTCMinutes()).padStart(2, '0')}`;
  return finalizar(
    r,
    [
      ...cab,
      L(`Hora do backup: ${dia} ${h.slice(0, 5)}`, 'ok'),
      L(`Destino de backup: Disco rígido externo rotulado ${d.nome} 2025_03_10 18:12 DISK_01`),
      L(`Identificador da versão: ${id}`),
      L('Pode recuperar: Volume(s), Arquivo(s), Aplicativo(s), Recuperação bare metal, Estado do sistema'),
      L('Instantâneo ID: {6f1c2a9e-3b7d-4e52-9a18-0c4d7e2b5f31}'),
      L(''),
      L(`(${b.versoes} versões no disco de backup; esta é a mais recente.)`, 'dica'),
    ],
    [{ tipo: 'backup', disp: d.id, ok: b.resultado === 0 }],
  );
}

function getVolume(r: Rede, d: Dispositivo): Resultado {
  const out = [L(''), L(`${col('DriveLetter', 12)}${col('FriendlyName', 13)}${col('FileSystemType', 15)}${col('HealthStatus', 13)}${col('SizeRemaining', 15)}Size`), L(`${col('-----------', 12)}${col('------------', 13)}${col('--------------', 15)}${col('------------', 13)}${col('-------------', 15)}----`)];
  d.servidor!.discos.forEach((dk) => out.push(L(`${col(dk.letra, 12)}${col(dk.rotulo, 13)}${col('NTFS', 15)}${col('Healthy', 13)}${col(fmtGB(livre(dk)), 15)}${fmtGB(dk.totalGB)}`, livre(dk) < 1 ? 'erro' : undefined)));
  out.push(L(''));
  return finalizar(r, out, [{ tipo: 'volume', disp: d.id }]);
}

const normal = (p: string) => p.replace(/\//g, '\\').replace(/\\+$/, '').toLowerCase();

function listar(r: Rede, d: Dispositivo, t: string[]): Resultado {
  const caminho = (parametro(t, 'Path') ?? posicionais(t)[0] ?? 'C:\\').replace(/\*$/, '');
  const alvo = normal(caminho.length === 2 ? `${caminho}\\` : caminho);
  const pastas = d.servidor!.pastas;
  const filhos = new Set<string>();
  for (const p of pastas) {
    const c = normal(p.caminho);
    const base = alvo.endsWith(':') ? `${alvo}\\` : `${alvo}\\`;
    if (c.startsWith(base)) filhos.add(p.caminho.slice(base.length).split('\\')[0]);
  }
  const propria = pastas.find((p) => normal(p.caminho) === alvo);
  if (!filhos.size && !propria) return finalizar(r, [L(`Get-ChildItem : Não é possível localizar o caminho '${caminho}' porque ele não existe.`, 'erro')]);
  const out = [L(''), L(`    Diretório: ${caminho}`), L(''), L(''), L(`${col('Mode', 16)}${col('LastWriteTime', 22)}${col('Length', 16)}Name`), L(`${col('----', 16)}${col('-------------', 22)}${col('------', 16)}----`)];
  [...filhos].sort().forEach((f) => out.push(L(`${col('d-----', 16)}${col('14/12/2026   22:10', 22)}${col('', 16)}${f}`)));
  let maior = 0;
  propria?.arquivos.forEach((a) => {
    const gb = a.tamanhoGB ?? 0.001;
    maior = Math.max(maior, gb);
    out.push(L(`${col('-a----', 16)}${col('14/12/2026   23:58', 22)}${col(Math.round(gb * 1024 ** 3), 16)}${a.nome}`, gb > 10 ? 'aviso' : undefined));
  });
  out.push(L(''));
  if (maior > 10) out.push(L(`(Length é em bytes: o maior arquivo aqui tem uns ${Math.round(maior)} GB.)`, 'dica'));
  return finalizar(r, out, [{ tipo: 'listar', disp: d.id, alvo }]);
}

function moverItem(r0: Rede, d0: Dispositivo, t: string[]): Resultado {
  const [origem, destino] = [parametro(t, 'Path') ?? posicionais(t)[0], parametro(t, 'Destination') ?? posicionais(t)[1]];
  if (!origem || !destino) return finalizar(r0, [L('Uso: Move-Item <arquivo> <destino>   ex.: Move-Item D:\\Pasta\\arquivo.bak \\\\NAS01\\Backups\\', 'dica')]);
  const r = clonar(r0);
  const d = disp(r, d0.id);
  const o = normal(origem);
  const dirOrigem = o.slice(0, o.lastIndexOf('\\'));
  const padrao = o.slice(o.lastIndexOf('\\') + 1);
  const pasta = d.servidor!.pastas.find((p) => normal(p.caminho) === dirOrigem);
  const re = new RegExp(`^${padrao.replace(/[.+^${}()|[\]]/g, '\\$&').replace(/\*/g, '.*')}$`, 'i');
  const arquivos = pasta?.arquivos.filter((a) => re.test(a.nome)) ?? [];
  if (!pasta || !arquivos.length) return finalizar(r, [L(`Move-Item : Não é possível localizar o caminho '${origem}' porque ele não existe.`, 'erro')]);

  let destinoPasta: Pasta | undefined;
  let anim: EtapaAnimacao[] = [];
  const unc = /^\\\\([^\\]+)\\([^\\]+)/.exec(destino);
  if (unc) {
    const dns = resolver(r, d.id, unc[1], true);
    const teste = dns.ip ? testarPorta(r, d.id, dns.ip, 445) : undefined;
    if (!teste?.aberta) return finalizar(r, [L(`Move-Item : O caminho de rede '${destino}' não foi encontrado.`, 'erro')]);
    const alvo = disp(r, teste.rastreio.alvo!);
    destinoPasta = alvo.servidor?.pastas.find((p) => p.compartilhamento?.nome.toLowerCase() === unc[2].toLowerCase());
    if (!destinoPasta) return finalizar(r, [L(`Move-Item : O caminho de rede '${destino}' não foi encontrado.`, 'erro')]);
    const total = arquivos.reduce((s, a) => s + (a.tamanhoGB ?? 0), 0);
    anim = [{ rotas: [{ caminho: teste.rastreio.caminho, tipo: 'normal', rotulo: `Copiando ${Math.round(total)} GB` }] }, { rotas: [{ caminho: [...teste.rastreio.caminho].reverse(), tipo: 'resposta', rotulo: 'Gravado no NAS' }] }];
  } else {
    destinoPasta = d.servidor!.pastas.find((p) => normal(p.caminho) === normal(destino));
    if (!destinoPasta) return finalizar(r, [L(`Move-Item : Não é possível localizar o caminho '${destino}' porque ele não existe.`, 'erro')]);
  }
  const letraOrigem = pasta.caminho[0].toUpperCase();
  const letraDestino = unc ? undefined : destinoPasta.caminho[0].toUpperCase();
  for (const a of arquivos) {
    pasta.arquivos = pasta.arquivos.filter((x) => x !== a);
    destinoPasta.arquivos.push(a);
    if (letraDestino !== letraOrigem) {
      const dk = d.servidor!.discos.find((x) => x.letra === letraOrigem);
      if (dk) dk.usadoGB = Math.max(0, dk.usadoGB - (a.tamanhoGB ?? 0));
    }
  }
  return finalizar(r, [L(`✓ ${arquivos.length} arquivo(s) movido(s) para ${destino}.`, 'ok')], [{ tipo: 'mover', disp: d.id, ok: true, alvo: arquivos.map((a) => a.nome).join(','), texto: destino }], anim);
}

/* ---- compartilhamento e NTFS ---- */

const SIDS: Record<string, string> = {
  '*s-1-1-0': 'Todos',
  '*s-1-5-11': 'Usuários autenticados',
  '*s-1-5-32-544': 'Administradores',
  '*s-1-5-32-545': 'Usuários',
};

function quemDe(s: string): string {
  const x = s.trim();
  return SIDS[x.toLowerCase()] ?? x;
}

function acharPasta(d: Dispositivo, caminho?: string): Pasta | undefined {
  return caminho ? d.servidor!.pastas.find((p) => normal(p.caminho) === normal(caminho)) : undefined;
}

function newSmbShare(r: Rede, d: Dispositivo, t: string[]): Resultado {
  const nome = parametro(t, 'Name');
  const caminho = parametro(t, 'Path');
  const pasta = acharPasta(d, caminho);
  if (!nome || !caminho) return finalizar(r, [L("Uso: New-SmbShare -Name Financeiro -Path 'D:\\Dados\\Financeiro' -FullAccess 'Usuários autenticados'", 'dica')]);
  if (!pasta) return finalizar(r, [L(`New-SmbShare : O caminho '${caminho}' não existe.`, 'erro')]);
  if (d.servidor!.pastas.some((p) => p !== pasta && p.compartilhamento?.nome.toLowerCase() === nome.toLowerCase())) return finalizar(r, [L('New-SmbShare : O nome já foi compartilhado.', 'erro')]);
  const lista = (v: string | undefined, nivel: NivelPermissao) => (v ? v.split(',').map((q) => ({ quem: quemDe(q), nivel })) : []);
  let permissoes = [...lista(parametro(t, 'FullAccess'), 'Controle total'), ...lista(parametro(t, 'ChangeAccess'), 'Alteração'), ...lista(parametro(t, 'ReadAccess'), 'Leitura')];
  if (!permissoes.length) permissoes = [{ quem: 'Todos', nivel: 'Leitura' }];
  const res = compartilhar(r, d.id, pasta.caminho, { nome, permissoes });
  return {
    ...res,
    saida: [
      L(''),
      L(`${col('Name', 13)}${col('ScopeName', 10)}${col('Path', 24)}Description`),
      L(`${col('----', 13)}${col('---------', 10)}${col('----', 24)}-----------`),
      L(`${col(nome, 13)}${col('*', 10)}${col(pasta.caminho, 24)}`, 'ok'),
      L(''),
      L(`Permissões do compartilhamento: ${permissoes.map((p) => `${p.quem} (${p.nivel})`).join(', ')}`, 'dica'),
    ],
  };
}

function getSmbShare(r: Rede, d: Dispositivo): Resultado {
  const out = [L(''), L(`${col('Name', 13)}${col('ScopeName', 10)}${col('Path', 24)}Description`), L(`${col('----', 13)}${col('---------', 10)}${col('----', 24)}-----------`)];
  out.push(L(`${col('ADMIN$', 13)}${col('*', 10)}${col('C:\\Windows', 24)}Administração remota`), L(`${col('C$', 13)}${col('*', 10)}${col('C:\\', 24)}Compartilhamento padrão`), L(`${col('IPC$', 13)}${col('*', 10)}${col('', 24)}IPC remoto`));
  d.servidor!.pastas.filter((p) => p.compartilhamento).forEach((p) => out.push(L(`${col(p.compartilhamento!.nome, 13)}${col('*', 10)}${col(p.caminho, 24)}`, 'ok')));
  out.push(L(''));
  return finalizar(r, out, [{ tipo: 'get-smbshare', disp: d.id }]);
}

const LETRA_NTFS: Record<NivelNtfs, string> = { Leitura: 'RX', Modificar: 'M', 'Controle total': 'F' };

function nomeNtfs(r: Rede, quem: string): string {
  if (quem.includes('\\')) return quem;
  const dom = r.dominio?.split('.')[0].toUpperCase() ?? 'EMPRESA';
  if (['Administradores', 'Usuários'].includes(quem)) return `BUILTIN\\${quem}`;
  if (quem === 'SYSTEM' || quem === 'Usuários autenticados') return `NT AUTHORITY\\${quem}`;
  if (quem === 'Todos') return quem;
  return `${dom}\\${quem}`;
}

function icacls(r: Rede, d: Dispositivo, t: string[]): Resultado {
  const caminho = t[1];
  const pasta = acharPasta(d, caminho);
  if (!pasta) return finalizar(r, [L(`${caminho ?? ''}: O sistema não pode encontrar o caminho especificado.`, 'erro'), L('Processados com êxito 0 arquivos; falha no processamento de 1 arquivos', 'erro')]);
  let ntfs = pasta.ntfs.map((x) => ({ ...x }));
  const avisos: LinhaSaida[] = [];
  let mudou = false;
  for (let i = 2; i < t.length; i++) {
    const op = t[i].toLowerCase();
    if (op === '/inheritance:d') {
      ntfs = ntfs.map((x) => ({ ...x, herdada: false }));
      mudou = true;
    } else if (op === '/inheritance:r') {
      ntfs = ntfs.filter((x) => !x.herdada);
      mudou = true;
    } else if (op.startsWith('/grant')) {
      const v = t[++i] ?? '';
      const m = /^(.+?):(?:\([^)]*\))*\(?(F|M|RX|R|W)\)?$/i.exec(v);
      if (!m) {
        avisos.push(L(`Permissão inválida: ${v}   ex.: "EMPRESA\\GG-Financeiro:(OI)(CI)M"`, 'erro'));
        continue;
      }
      const nivel: NivelNtfs = m[2].toUpperCase() === 'F' ? 'Controle total' : m[2].toUpperCase() === 'M' ? 'Modificar' : 'Leitura';
      const quem = quemDe(m[1]);
      ntfs = [...ntfs.filter((x) => !(semDominio(x.quem) === semDominio(quem) && !x.herdada)), { quem, nivel }];
      mudou = true;
    } else if (op.startsWith('/remove')) {
      const quem = semDominio(quemDe(t[++i] ?? ''));
      const herdadas = ntfs.filter((x) => semDominio(x.quem) === quem && x.herdada);
      ntfs = ntfs.filter((x) => semDominio(x.quem) !== quem || x.herdada);
      if (herdadas.length) avisos.push(L('A permissão é herdada da pasta de cima e não sai com /remove. Rode antes: icacls <pasta> /inheritance:d', 'dica'));
      mudou = true;
    }
  }
  if (mudou) {
    const res = definirNtfs(r, d.id, pasta.caminho, ntfs);
    return { ...res, saida: [L(`arquivo processado: ${pasta.caminho}`, 'ok'), L('1 arquivo(s) processado(s) com êxito; falha no processamento de 0 arquivo(s)'), ...avisos] };
  }
  const out = ntfs.map((x, k) => L(`${k === 0 ? pasta.caminho : ' '.repeat(pasta.caminho.length)} ${nomeNtfs(r, x.quem)}:${x.herdada ? '(I)' : ''}(OI)(CI)(${LETRA_NTFS[x.nivel]})`));
  return finalizar(r, [...out, L(''), L('1 arquivo(s) processado(s) com êxito; falha no processamento de 0 arquivo(s)'), ...avisos], [{ tipo: 'icacls', disp: d.id, alvo: pasta.caminho }]);
}

/* ---- AD ---- */

function adGroupMember(r: Rede, d: Dispositivo, t: string[], adicionar: boolean | null): Resultado {
  const ad = d.servidor?.ad;
  if (!ad) return finalizar(r, [...nao(t[0]), L('(O módulo do Active Directory está no controlador de domínio deste laboratório.)', 'dica')]);
  const grupo = parametro(t, 'Identity') ?? posicionais(t)[0];
  if (adicionar === null) {
    const g = ad.grupos.find((x) => x.toLowerCase() === grupo?.toLowerCase());
    if (!g) return finalizar(r, [L(`Get-ADGroupMember : Não é possível localizar um objeto com a identidade: '${grupo ?? ''}'.`, 'erro')]);
    const membros = ad.usuarios.filter((u) => u.grupos.includes(g));
    const out = [L(''), L(`${col('name', 22)}SamAccountName`), L(`${col('----', 22)}--------------`)];
    membros.forEach((u) => out.push(L(`${col(u.nome, 22)}${u.login}`)));
    if (!membros.length) out.push(L('(o grupo está vazio)', 'dica'));
    return finalizar(r, [...out, L('')], [{ tipo: 'get-adgroupmember', disp: d.id, alvo: g }]);
  }
  const membros = (parametro(t, 'Members') ?? posicionais(t)[1] ?? '').split(',').map((x) => x.trim()).filter(Boolean);
  if (!grupo || !membros.length) return finalizar(r, [L('Uso: Add-ADGroupMember -Identity GG-Financeiro -Members ana', 'dica')]);
  let atual: Resultado = finalizar(r);
  for (const m of membros) {
    const res = grupoAD(atual.rede, d.id, semDominio(m), grupo, adicionar);
    if (!res.ok) return { ...atual, saida: [L(`${adicionar ? 'Add' : 'Remove'}-ADGroupMember : ${res.mensagem}`, 'erro')] };
    atual = { ...res, eventos: [...atual.eventos, ...res.eventos] };
  }
  return { ...atual, saida: [L(`✓ ${membros.join(', ')} ${adicionar ? 'adicionado(s) ao' : 'removido(s) do'} grupo ${grupo}.`, 'ok')] };
}

function getAdUser(r: Rede, d: Dispositivo, t: string[]): Resultado {
  const ad = d.servidor?.ad;
  if (!ad) return finalizar(r, nao(t[0]));
  const login = parametro(t, 'Identity') ?? posicionais(t)[0];
  const u = ad.usuarios.find((x) => x.login.toLowerCase() === semDominio(login ?? ''));
  if (!u) return finalizar(r, [L(`Get-ADUser : Não é possível localizar um objeto com a identidade: '${login ?? ''}'.`, 'erro')]);
  const dc = r.dominio?.split('.').map((p) => `DC=${p}`).join(',');
  return finalizar(r, [
    L(''),
    L(`DistinguishedName : CN=${u.nome},OU=Usuarios,${dc}`),
    L('Enabled           : True'),
    L(`Name              : ${u.nome}`),
    L(`SamAccountName    : ${u.login}`),
    L(`MemberOf          : {${u.grupos.map((g) => `CN=${g},OU=Grupos,${dc}`).join(', ')}}`),
    L(''),
  ]);
}

/* ============ Ajuda ============ */

const AJUDA_PC = [
  'ipconfig [/all | /renew | /release]   configuração de IP da placa',
  'ping <ip ou nome>                     testa se responde',
  'tracert <ip ou nome>                  mostra o caminho até o destino',
  'nslookup <nome>                       pergunta ao DNS',
  'Test-NetConnection <ip> -Port <n>     testa uma porta TCP',
  'arp -a                                vizinhos que o PC conhece',
  'net use [F: \\\\servidor\\pasta]        lista ou mapeia unidades de rede',
  'whoami [/groups]                      quem está logado e em quais grupos',
  'logoff                                sai e entra de novo (relê os grupos)',
  'gpupdate /force                       aplica as políticas de grupo',
  'hostname, cls',
];

const AJUDA_SERVIDOR = [
  'Get-Service [nome] / Start-Service / Restart-Service / Stop-Service',
  'Get-Content <arquivo> [-Tail 10]     lê um arquivo de texto (configuração, log)',
  'Get-WinEvent -LogName System -MaxEvents 10',
  'Get-Volume                            espaço nos discos',
  'Get-PhysicalDisk                      discos que o Windows enxerga',
  'Get-WBSummary / wbadmin get versions  o último backup do Windows Server',
  'Get-ChildItem <pasta>                 lista arquivos (dir e ls também)',
  'Move-Item <arquivo> <destino>',
  'New-SmbShare / Get-SmbShare           compartilhamentos',
  'icacls <pasta> [/grant | /remove | /inheritance:d]',
];

const AJUDA_AD = ['Add-ADGroupMember -Identity <grupo> -Members <usuário>', 'Get-ADGroupMember <grupo>', 'Get-ADUser <usuário>'];

/* ============ Entrada ============ */

export function executarWindows(r: Rede, id: string, linha: string): Resultado {
  const d = disp(r, id);
  const t = separar(linha.trim());
  if (!t.length) return finalizar(r);
  const cmd = t[0].toLowerCase();
  const servidor = !!d.servidor;
  const ev = (res: Resultado): Resultado => ({ ...res, eventos: [{ tipo: 'comando', disp: id, texto: linha.trim().toLowerCase() }, ...res.eventos] });

  switch (cmd) {
    case 'ajuda':
    case 'help':
    case 'get-help':
    case '?':
      return finalizar(r, [
        L('Comandos que funcionam neste laboratório:', 'dica'),
        ...AJUDA_PC.map((x) => L(`  ${x}`)),
        ...(servidor ? [L(''), L('No servidor:', 'dica'), ...AJUDA_SERVIDOR.map((x) => L(`  ${x}`))] : []),
        ...(d.servidor?.ad ? [L(''), L('Active Directory:', 'dica'), ...AJUDA_AD.map((x) => L(`  ${x}`))] : []),
        ...(d.servidor?.desempenho ? [L(''), L('Processos e tarefas agendadas:', 'dica'), ...AJUDA_DESEMPENHO.map((x) => L(`  ${x}`))] : []),
      ]);
    case 'cls':
    case 'clear':
    case 'clear-host':
      return finalizar(r, [L('\f')]);
    case 'hostname':
      return ev(finalizar(r, [L(d.nome)]));
    case 'ipconfig': {
      const op = (t[1] ?? '').toLowerCase();
      if (op === '/renew') {
        if (d.ip?.modo !== 'dhcp') return ev(finalizar(r, [L('Ocorreu um erro ao renovar a interface Ethernet: o DHCP não está habilitado neste adaptador.', 'erro')]));
        if (!temLink(r, id)) return ev(finalizar(r, [L('Nenhuma operação pode ser executada em Ethernet enquanto sua mídia estiver desconectada.', 'erro')]));
        const res = renovar(r, id);
        const novo = disp(res.rede, id);
        return ev({ ...res, saida: res.ok ? ipconfig(res.rede, novo, '') : [L('Ocorreu um erro ao renovar a interface Ethernet: não foi possível contatar o servidor DHCP. O tempo limite da solicitação expirou.', 'erro'), ...ipconfig(res.rede, novo, '')] });
      }
      if (op === '/release') {
        const r2 = clonar(r);
        const x = disp(r2, id);
        if (x.ip?.modo === 'dhcp') x.ip = { modo: 'dhcp', dns: [] };
        return ev({ rede: r2, saida: ipconfig(r2, x, ''), eventos: [{ tipo: 'release', disp: id }], animacao: [] });
      }
      if (op === '/flushdns') return ev(finalizar(r, [L(''), L('Configuração de IP do Windows'), L(''), L('Liberação do Cache do DNS Resolver bem-sucedida.', 'ok')]));
      return ev(finalizar(r, ipconfig(r, d, op), [{ tipo: 'ipconfig', disp: id, ok: !!d.ip?.ip && !d.ip.apipa && temLink(r, id), alvo: temLink(r, id) ? (d.ip?.ip ?? '') : 'desconectado' }]));
    }
    case 'ping':
      return ev(ping(r, d, t));
    case 'tracert':
    case 'traceroute':
      return ev(tracert(r, d, t));
    case 'nslookup':
    case 'resolve-dnsname':
      return ev(nslookup(r, d, t));
    case 'test-netconnection':
    case 'tnc':
      return ev(testNetConnection(r, d, t));
    case 'arp':
      return ev(arp(r, d));
    case 'net':
      if ((t[1] ?? '').toLowerCase() === 'use') return ev(netUse(r, d, t));
      return finalizar(r, [L('A sintaxe deste comando é: NET USE [letra:] \\\\servidor\\pasta', 'erro')]);
    case 'whoami':
      return ev(whoami(r, d, t));
    case 'logoff':
    case 'shutdown': {
      if (!d.sessao) return finalizar(r, [L('Neste laboratório, só os PCs dos usuários fazem logoff.', 'dica')]);
      const res = relogar(r, id);
      return ev({ ...res, saida: [L(`Saindo da sessão de ${d.sessao.usuario}...`), L('Entrando de novo com a mesma senha...', undefined, true), L('✓ Logon feito. O Windows leu de novo os grupos do usuário no AD.', 'ok')] });
    }
    case 'gpupdate':
      return ev(finalizar(r, [L('Atualizando a política...', undefined, true), L(''), L('A atualização da Política de Computador foi concluída com êxito.'), L('A atualização da Política de Usuário foi concluída com êxito.'), L('(O gpupdate aplica políticas, mas não muda os grupos da sessão: para isso é preciso logoff.)', 'dica')], [{ tipo: 'gpupdate', disp: id }]));
  }

  if (d.servidor?.desempenho) {
    const res = comandoDesempenho(r, d, linha, separar);
    if (res) return ev(res);
  }

  if (servidor) {
    switch (cmd) {
      case 'get-service':
      case 'gsv':
        return ev(getService(r, d, t));
      case 'start-service':
      case 'sasv':
        return ev(startService(r, d, t, false));
      case 'restart-service':
        return ev(startService(r, d, t, true));
      case 'stop-service':
      case 'spsv':
        return ev(stopService(r, d, t));
      case 'get-content':
      case 'gc':
      case 'cat':
      case 'type':
        return ev(getContent(r, d, t));
      case 'notepad':
      case 'notepad.exe':
        return finalizar(r, [L('(No laboratório o Bloco de Notas abre na aba "Agente Zabbix" deste servidor.)', 'dica')]);
      case 'get-winevent':
      case 'get-eventlog':
        return ev(getWinEvent(r, d, linha));
      case 'get-volume':
        return ev(getVolume(r, d));
      case 'get-physicaldisk':
        return ev(getPhysicalDisk(r, d));
      case 'get-wbsummary':
        return ev(getWbSummary(r, d));
      case 'wbadmin':
      case 'wbadmin.exe':
        return ev(wbadmin(r, d, t));
      case 'get-childitem':
      case 'dir':
      case 'ls':
      case 'gci':
        return ev(listar(r, d, t));
      case 'move-item':
      case 'move':
      case 'mv':
        return ev(moverItem(r, d, t));
      case 'remove-item':
      case 'del':
      case 'rm':
        return ev(
          finalizar(
            r,
            [L('Remove-Item : neste laboratório, nada de apagar na pressa.', 'erro'), L('Um .bak pode ser a única cópia do backup. Mova para o destino de backup com Move-Item.', 'dica')],
            [{ tipo: 'remover', disp: id, ok: false }],
          ),
        );
      case 'new-smbshare':
        return ev(newSmbShare(r, d, t));
      case 'get-smbshare':
        return ev(getSmbShare(r, d));
      case 'icacls':
        return ev(icacls(r, d, t));
      case 'add-adgroupmember':
        return ev(adGroupMember(r, d, t, true));
      case 'remove-adgroupmember':
        return ev(adGroupMember(r, d, t, false));
      case 'get-adgroupmember':
        return ev(adGroupMember(r, d, t, null));
      case 'get-aduser':
        return ev(getAdUser(r, d, t));
    }
  }
  if (['get-service', 'start-service', 'get-winevent', 'get-volume', 'new-smbshare', 'add-adgroupmember', 'icacls'].includes(cmd)) {
    return finalizar(r, [L(`${t[0]}: esse comando é de servidor. Abra o terminal do servidor no desenho da rede.`, 'dica')]);
  }
  return ev(finalizar(r, nao(t[0])));
}

/** Nome legível de quem tem um IP (para as telas). */
export function quemE(r: Rede, ip: string): string {
  const d = donoDoIP(r, ip);
  return d ? d.nome : ip;
}
