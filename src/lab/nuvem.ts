/*
 * A nuvem do laboratório: o console web (login com MFA, VMs, pares de chaves,
 * grupos de segurança e a VPC), o SSH do PowerShell até a VM e o shell Linux
 * dela. O provedor é fictício ("Atlas Cloud"), mas os nomes e o jeito de
 * trabalhar são os mesmos dos provedores de verdade.
 */
import { finalizar } from './acoes';
import { ehIP, mesmaRede, paraIP, paraNumero } from './ip';
import { animacaoDe, cidrContem, clonar, disp, rastrear, resolver, semDominio, testarPorta } from './rede';
import { separar } from './windows';
import type { Dispositivo, EtapaAnimacao, EventoLab, GrupoSeguranca, LinhaSaida, MaquinaVirtual, Nuvem, Rede, RegraSG, Resultado, TipoRegra } from './tipos';

const L = (texto: string, tipo?: LinhaSaida['tipo'], pausa?: boolean): LinhaSaida => ({ texto, tipo, ...(pausa ? { pausa } : {}) });

/* ============ Catálogo ============ */

export const IMAGENS: Record<MaquinaVirtual['imagem'], { nome: string; detalhe: string; usuario: string }> = {
  ubuntu: { nome: 'Ubuntu Server 24.04 LTS', detalhe: 'Linux · 64 bits · elegível ao nível gratuito', usuario: 'ubuntu' },
  windows: { nome: 'Windows Server 2022 Base', detalhe: 'Windows · licença incluída no preço/hora', usuario: 'Administrator' },
};

export const TAMANHOS = [
  { id: 'a1.micro', vcpu: 1, memoria: 1, hora: 0.06 },
  { id: 'a1.small', vcpu: 2, memoria: 2, hora: 0.12 },
  { id: 'a1.medium', vcpu: 2, memoria: 4, hora: 0.24 },
  { id: 'a1.large', vcpu: 2, memoria: 8, hora: 0.48 },
  { id: 'c1.xlarge', vcpu: 4, memoria: 16, hora: 0.96 },
];

/** Custo por mês (730 h), em reais, com o disco de 8 GB. */
export function custoMes(tamanho: string, imagem: MaquinaVirtual['imagem']): number {
  const t = TAMANHOS.find((x) => x.id === tamanho) ?? TAMANHOS[0];
  return t.hora * 730 * (imagem === 'windows' ? 1.6 : 1) + 4;
}

export const PORTA_DO_TIPO: Record<TipoRegra, number | undefined> = { SSH: 22, HTTP: 80, HTTPS: 443, RDP: 3389, ICMP: undefined, 'TCP personalizado': undefined };

export function regra(tipo: TipoRegra, origem: string, porta?: number, descricao?: string): RegraSG {
  return { tipo, protocolo: tipo === 'ICMP' ? 'icmp' : 'tcp', porta: tipo === 'TCP personalizado' ? porta : PORTA_DO_TIPO[tipo], origem, descricao };
}

export const contaDe = (r: Rede, id: string) => disp(r, id).nuvem!;
export const vmsDa = (r: Rede, nuvemId: string) => r.dispositivos.filter((d) => d.vm?.nuvem === nuvemId);

/** Regras que deixam o SSH (ou o RDP) aberto para a internet inteira. */
export const abertoAoMundo = (g: GrupoSeguranca) => g.regras.some((x) => (x.porta === 22 || x.porta === 3389) && x.origem === '0.0.0.0/0');

/* ============ MFA (código de 6 dígitos que muda a cada 30 s) ============ */

export const janelaMfa = (agora: number) => Math.floor(agora / 30000);

export function codigoMfa(segredo: number, janela: number): string {
  let h = (segredo ^ Math.imul(janela, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return String(((h ^ (h >>> 16)) >>> 0) % 1_000_000).padStart(6, '0');
}

/** O app aceita o código atual e o anterior (o relógio do celular pode estar um pouco atrasado). */
function mfaConfere(segredo: number, codigo: string, agora: number): boolean {
  const c = codigo.replace(/\s/g, '');
  const j = janelaMfa(agora);
  return c === codigoMfa(segredo, j) || c === codigoMfa(segredo, j - 1);
}

/** O segredo do MFA de um usuário: está no celular que tem a conta cadastrada no app. */
function segredoDe(r: Rede, conta: Nuvem, login: string): number | undefined {
  const chave = `${login}@${conta.conta}`;
  for (const d of r.dispositivos) {
    const a = d.autenticador?.find((x) => x.conta === chave);
    if (a) return a.segredo;
  }
  return undefined;
}

/* ============ Console ============ */

export interface Login {
  tipo: 'root' | 'iam';
  usuario: string;
  temSenha: boolean;
  codigo?: string;
  agora: number;
}

export type ErroLogin = 'sem-senha' | 'usuario' | 'precisa-mfa' | 'mfa';

export function entrarNoConsole(r0: Rede, nuvemId: string, l: Login): Resultado & { ok: boolean; erro?: ErroLogin } {
  const r = clonar(r0);
  const conta = contaDe(r, nuvemId);
  const fim = (ok: boolean, erro?: ErroLogin) => ({
    ...finalizar(r, [], [{ tipo: 'nuvem-login', disp: nuvemId, ok, alvo: l.tipo, texto: erro ?? (l.tipo === 'iam' ? l.usuario.trim().toLowerCase() : 'root') }]),
    ok,
    erro,
  });
  if (!l.temSenha) return fim(false, 'sem-senha');
  if (l.tipo === 'root') return fim(true);
  const u = conta.usuarios.find((x) => x.login === l.usuario.trim().toLowerCase());
  if (!u) return fim(false, 'usuario');
  if (!u.mfa) return fim(true);
  if (l.codigo === undefined) return fim(false, 'precisa-mfa');
  const segredo = segredoDe(r, conta, u.login);
  if (segredo === undefined || !mfaConfere(segredo, l.codigo, l.agora)) return fim(false, 'mfa');
  return fim(true);
}

export function criarChave(r0: Rede, nuvemId: string, nome: string): Resultado & { erro?: string } {
  const n = nome.trim();
  if (!/^[a-z0-9][a-z0-9._-]{1,40}$/i.test(n)) return { ...finalizar(clonar(r0)), erro: 'Use só letras, números, ponto, hífen e sublinhado (2 a 40 caracteres).' };
  const r = clonar(r0);
  const conta = contaDe(r, nuvemId);
  if (conta.chaves.includes(n)) return { ...finalizar(r), erro: `Já existe um par de chaves chamado ${n}.` };
  conta.chaves.push(n);
  return finalizar(r, [], [{ tipo: 'nuvem-chave', disp: nuvemId, ok: true, alvo: n }]);
}

export interface NovaVM {
  nome: string;
  imagem: MaquinaVirtual['imagem'];
  tamanho: string;
  subrede: string;
  ipPublico: boolean;
  chave?: string;
  /** Grupo existente ou um novo, criado junto com a VM. */
  grupo: { existente: string } | { novo: { nome: string; regras: RegraSG[] } };
}

let contadorVm = 0;

export function criarVM(r0: Rede, nuvemId: string, n: NovaVM): Resultado & { erro?: string; vmId?: string } {
  const nome = n.nome.trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]{1,30}$/.test(nome)) return { ...finalizar(clonar(r0)), erro: 'O nome precisa ter de 2 a 31 caracteres: letras minúsculas, números e hífen.' };
  if (r0.dispositivos.some((d) => d.nome.toLowerCase() === nome)) return { ...finalizar(clonar(r0)), erro: `Já existe uma VM chamada ${nome}.` };
  const r = clonar(r0);
  const conta = contaDe(r, nuvemId);
  const vms = vmsDa(r, nuvemId);
  const vaga = conta.vagas[vms.length];
  if (!vaga) return { ...finalizar(r), erro: 'Limite de VMs deste laboratório atingido. Encerre uma antes de criar outra.' };
  const sub = conta.vpc.subredes.find((s) => s.id === n.subrede)!;

  let grupoId: string;
  if ('existente' in n.grupo) grupoId = n.grupo.existente;
  else {
    const nomeSg = n.grupo.novo.nome.trim() || `sg-${nome}`;
    grupoId = `sg-0${(0x4a1f + conta.grupos.length * 0x2b3).toString(16)}${conta.grupos.length}e9`;
    conta.grupos.push({ id: grupoId, nome: nomeSg, descricao: `Criado com a VM ${nome}`, regras: n.grupo.novo.regras });
  }
  const g = conta.grupos.find((x) => x.id === grupoId)!;

  const base = paraNumero(sub.cidr.split('/')[0]);
  const ocupados = new Set(vms.map((v) => v.vm!.ipPrivado));
  let ipPrivado = paraIP(base + 15);
  for (let i = 15; ocupados.has(ipPrivado); i += 7) ipPrivado = paraIP(base + i);
  const ipPublico = n.ipPublico ? `198.51.100.${240 + ((vms.length + contadorVm++) % 15)}` : undefined;

  const id = `vm-${nome}`;
  const vm: Dispositivo = {
    id,
    tipo: 'vm',
    nome,
    pos: vaga,
    sistema: n.imagem === 'windows' ? 'windows-server' : 'linux',
    ligado: true,
    mac: `0a:3f:5c:21:9b:${(0x7d + vms.length).toString(16)}`,
    vm: {
      nuvem: nuvemId,
      imagem: n.imagem,
      tamanho: n.tamanho,
      subrede: sub.id,
      ipPrivado,
      ipPublico,
      grupos: [grupoId],
      chave: n.chave,
      estado: 'executando',
      pacotes: [],
      parados: [],
      exposta: abertoAoMundo(g) && !!ipPublico,
    },
  };
  r.dispositivos.push(vm);
  r.cabos.push({ id: `${nuvemId}-${id}`, a: nuvemId, b: id, conectado: true });
  const ev: EventoLab = { tipo: 'nuvem-vm', disp: id, ok: true, alvo: sub.id, texto: n.imagem };
  return { ...finalizar(r, [], [ev], [{ rotas: [{ caminho: [nuvemId, id], tipo: 'normal', rotulo: `criando ${nome}` }] }]), vmId: id };
}

export function acaoVM(r0: Rede, vmId: string, acao: 'iniciar' | 'parar' | 'reiniciar' | 'encerrar'): Resultado {
  const r = clonar(r0);
  const d = disp(r, vmId);
  const vm = d.vm!;
  if (acao === 'encerrar') {
    r.dispositivos = r.dispositivos.filter((x) => x.id !== vmId);
    r.cabos = r.cabos.filter((c) => c.a !== vmId && c.b !== vmId);
  } else if (acao === 'parar') vm.estado = 'parada';
  else vm.estado = 'executando';
  if (acao === 'reiniciar') vm.parados = [];
  return finalizar(r, [], [{ tipo: 'nuvem-estado', disp: vmId, ok: acao !== 'parar' && acao !== 'encerrar', alvo: acao }]);
}

export function salvarRegras(r0: Rede, nuvemId: string, grupoId: string, regras: RegraSG[]): Resultado & { erro?: string } {
  for (const x of regras) {
    if (x.protocolo === 'tcp' && (!x.porta || x.porta < 1 || x.porta > 65535)) return { ...finalizar(clonar(r0)), erro: 'Porta inválida: use um número de 1 a 65535.' };
    if (!cidrValido(x.origem)) return { ...finalizar(clonar(r0)), erro: `Origem inválida: "${x.origem}". Use um bloco CIDR, por exemplo 203.0.113.2/32 ou 0.0.0.0/0.` };
  }
  const r = clonar(r0);
  const conta = contaDe(r, nuvemId);
  const g = conta.grupos.find((x) => x.id === grupoId)!;
  g.regras = regras.map((x) => ({ ...x, origem: x.origem.trim() }));
  // SSH aberto para o mundo numa VM ligada com IP público: os robôs aparecem em minutos
  for (const v of vmsDa(r, nuvemId)) if (v.vm!.grupos.includes(grupoId) && v.vm!.ipPublico && abertoAoMundo(g)) v.vm!.exposta = true;
  return finalizar(r, [], [{ tipo: 'nuvem-sg', disp: nuvemId, ok: true, alvo: grupoId }]);
}

export function cidrValido(s: string): boolean {
  const m = /^(\d+\.\d+\.\d+\.\d+)\/(\d{1,2})$/.exec(s.trim());
  if (!m || !ehIP(m[1]) || Number(m[2]) > 32) return false;
  return true;
}

/** O IP com que o escritório sai para a internet (o "Meu IP" do console): o da WAN do roteador que faz o NAT. */
export function meuIpPublico(r: Rede, origem: string): string | undefined {
  const t = rastrear(r, origem, '198.51.100.1');
  if (!t.internet) return undefined;
  for (const id of [...t.caminho].reverse()) {
    const cfg = r.dispositivos.find((d) => d.id === id)?.roteador;
    const rota = cfg?.rotas.find((x) => x.destino === '0.0.0.0/0');
    const wan = rota && cfg!.enderecos.find((e) => mesmaRede(e.ip, rota.gateway, e.prefixo));
    if (wan) return wan.ip;
  }
  return undefined;
}

/* ============ SSH no PowerShell ============ */

export type ComContexto = Resultado & { contexto: string[] };

const comContexto = (res: Resultado, contexto: string[]): ComContexto => ({ ...res, contexto });

/** Impressão digital da chave do host (fixa por VM). */
function digital(vm: Dispositivo): string {
  let h = 7;
  for (const c of vm.id + vm.mac) h = (h * 131 + c.charCodeAt(0)) >>> 0;
  const base = 'AbCdEfGhIjKlMnOpQrStUvWxYz0123456789+/';
  let s = '';
  for (let i = 0; i < 43; i++) {
    h = (Math.imul(h, 1103515245) + 12345) >>> 0;
    s += base[h % base.length];
  }
  return `SHA256:${s}`;
}

const usuarioLocal = (d: Dispositivo) => semDominio(d.sessao?.usuario ?? 'usuario');

const ev = (disp: string, linha: string): EventoLab => ({ tipo: 'comando', disp, texto: linha.trim().toLowerCase() });

/** `ssh [-i chave] [-p porta] usuario@host` digitado no PowerShell. */
export function iniciarSsh(r: Rede, pcId: string, linha: string): ComContexto {
  const pc = disp(r, pcId);
  const t = separar(linha.trim()).slice(1);
  let chave: string | undefined;
  let porta = 22;
  let usuario: string | undefined;
  let alvo: string | undefined;
  for (let i = 0; i < t.length; i++) {
    const x = t[i];
    if (x === '-i') chave = t[++i];
    else if (x === '-p') porta = Number(t[++i]) || 22;
    else if (x === '-l') usuario = t[++i];
    else if (x === '-o') i++;
    else if (!x.startsWith('-') && !alvo) alvo = x;
  }
  const eventos = [ev(pcId, linha)];
  if (!alvo) {
    return comContexto(
      finalizar(r, [
        L('usage: ssh [-46AaCfGgKkMNnqsTtVvXxYy] [-B bind_interface] [-b bind_address]'),
        L('           [-c cipher_spec] [-D [bind_address:]port] [-E log_file]'),
        L('           [-i identity_file] [-l login_name] [-p port] destination [command]'),
        L('Exemplo: ssh -i .\\Downloads\\minha-chave.pem ubuntu@198.51.100.240', 'dica'),
      ], eventos),
      [],
    );
  }
  if (alvo.includes('@')) [usuario, alvo] = [alvo.slice(0, alvo.lastIndexOf('@')), alvo.slice(alvo.lastIndexOf('@') + 1)];
  usuario ??= usuarioLocal(pc);
  let ip = alvo;
  if (!ehIP(alvo)) {
    const dns = resolver(r, pcId, alvo);
    if (!dns.ok || !dns.ip) return comContexto(finalizar(r, [L(`ssh: Could not resolve hostname ${alvo}: Este host não é conhecido.`, 'erro')], [...eventos, { tipo: 'ssh', disp: pcId, ok: false, alvo, texto: 'dns' }]), []);
    ip = dns.ip;
  }
  const { rastreio, aberta } = testarPorta(r, pcId, ip, porta);
  const anim: EtapaAnimacao[] = rastreio.ok
    ? [
        { rotas: [{ caminho: rastreio.caminho, tipo: 'normal', rotulo: `SSH :${porta}` }] },
        { rotas: [{ caminho: [...rastreio.caminho].reverse(), tipo: aberta ? 'resposta' : 'erro', rotulo: aberta ? 'chave do servidor' : 'porta fechada' }] },
      ]
    : animacaoDe(rastreio, `SSH :${porta}`);
  if (!aberta) {
    const recusou = rastreio.ok;
    return comContexto(
      finalizar(
        r,
        [L(`ssh: connect to host ${ip} port ${porta}: ${recusou ? 'Connection refused' : 'Connection timed out'}`, 'erro', true)],
        [...eventos, { tipo: 'ssh', disp: pcId, ok: false, alvo: ip, texto: recusou ? 'recusado' : rastreio.bloqueadoPor === 'sg' ? 'sg' : 'timeout' }],
        anim,
      ),
      [],
    );
  }
  const vm = disp(r, rastreio.alvo!);
  if (!vm.vm || vm.vm.imagem === 'windows') {
    return comContexto(finalizar(r, [L('(Neste laboratório o SSH abre só nas VMs Linux da nuvem.)', 'dica')], eventos, anim), []);
  }
  const pendente = ['ssh?', vm.id, usuario, chave ?? '', ip];
  if (!pc.hostsConhecidos?.includes(ip)) {
    return comContexto(
      finalizar(
        r,
        [
          L(`The authenticity of host '${ip} (${ip})' can't be established.`),
          L(`ED25519 key fingerprint is ${digital(vm)}.`),
          L('This key is not known by any other names.'),
          L('Are you sure you want to continue connecting (yes/no/[fingerprint])?'),
        ],
        eventos,
        anim,
      ),
      pendente,
    );
  }
  return autenticar(r, pcId, pendente, [], eventos, anim);
}

/** Depois do "yes": confere usuário e chave e abre o shell. */
function autenticar(r0: Rede, pcId: string, ctx: string[], antes: LinhaSaida[], eventos: EventoLab[], anim: EtapaAnimacao[] = []): ComContexto {
  const r = clonar(r0);
  const [, vmId, usuario, chave, ip] = ctx;
  const vm = disp(r, vmId);
  const conta = contaDe(r, vm.vm!.nuvem);
  const out = [...antes];
  const esperado = IMAGENS[vm.vm!.imagem].usuario;
  const arquivo = chave ? chave.replace(/^["']|["']$/g, '').split(/[\\/]/).pop()!.replace(/\.pem$/i, '') : undefined;
  if (chave && (!arquivo || !conta.chaves.includes(arquivo))) {
    out.push(L(`Warning: Identity file ${chave} not accessible: No such file or directory.`, 'aviso'));
  }
  const chaveCerta = !!arquivo && arquivo === vm.vm!.chave && conta.chaves.includes(arquivo);
  if (usuario === 'root' && chaveCerta) {
    out.push(L(`Please login as the user "${esperado}" rather than the user "root".`, 'erro'), L(''), L(`Connection to ${ip} closed.`));
    return comContexto(finalizar(r, out, [...eventos, { tipo: 'ssh', disp: pcId, ok: false, alvo: ip, texto: 'root' }], anim), []);
  }
  if (!chaveCerta || usuario !== esperado) {
    out.push(L(`${usuario}@${ip}: Permission denied (publickey).`, 'erro'));
    return comContexto(finalizar(r, out, [...eventos, { tipo: 'ssh', disp: pcId, ok: false, alvo: ip, texto: chaveCerta ? 'usuario' : 'chave' }], anim), []);
  }
  const t = TAMANHOS.find((x) => x.id === vm.vm!.tamanho) ?? TAMANHOS[0];
  out.push(
    L(`Welcome to Ubuntu 24.04.1 LTS (GNU/Linux 6.8.0-1018-cloud x86_64)`),
    L(''),
    L(' * Documentation:  https://help.ubuntu.com'),
    L(' * Management:     https://landscape.canonical.com'),
    L(' * Support:        https://ubuntu.com/pro'),
    L(''),
    L(' System information as of Fri Dec 18 10:46:12 UTC 2026'),
    L(''),
    L(`  System load:  0.0               Processes:             ${100 + t.vcpu * 4}`),
    L('  Usage of /:   24.1% of 7.57GB   Users logged in:       0'),
    L(`  Memory usage: ${Math.round(22 / t.memoria)}%               IPv4 address for ens5: ${vm.vm!.ipPrivado}`),
    L('  Swap usage:   0%'),
    L(''),
    L('12 updates can be applied immediately.'),
    L("To see these additional updates run: apt list --upgradable"),
    L(''),
    L('(Digite ajuda para ver os comandos que funcionam nesta VM. exit fecha a conexão.)', 'dica'),
  );
  return comContexto(finalizar(r, out, [...eventos, { tipo: 'ssh', disp: pcId, ok: true, alvo: vmId, texto: usuario }], anim), ['ssh', vmId, usuario, '', ip]);
}

/** Uma linha digitada enquanto o terminal está no SSH (ou perguntando yes/no). */
export function executarSsh(r: Rede, pcId: string, linha: string, ctx: string[]): ComContexto {
  const resposta = linha.trim().toLowerCase();
  if (ctx[0] === 'ssh?') {
    const eventos = [ev(pcId, linha)];
    if (resposta === 'yes' || resposta === 'sim') {
      const r2 = clonar(r);
      const pc = disp(r2, pcId);
      pc.hostsConhecidos = [...(pc.hostsConhecidos ?? []), ctx[4]];
      return autenticar(r2, pcId, ctx, [L(`Warning: Permanently added '${ctx[4]}' (ED25519) to the list of known hosts.`, 'aviso')], eventos);
    }
    if (resposta === 'no' || resposta === 'nao' || resposta === 'não') return comContexto(finalizar(r, [L('Host key verification failed.', 'erro')], eventos), []);
    return comContexto(finalizar(r, [L("Please type 'yes', 'no' or the fingerprint:")], eventos), ctx);
  }
  const vm = r.dispositivos.find((d) => d.id === ctx[1]);
  if (!vm?.vm || vm.vm.estado !== 'executando') {
    return comContexto(finalizar(r, [L(`client_loop: send disconnect: Connection reset`, 'erro'), L('(A VM foi parada ou encerrada pelo console: a conexão caiu.)', 'dica')]), []);
  }
  if (ctx[5]?.startsWith('apt?')) return confirmarApt(r, vm.id, linha, ctx);
  return linux(r, pcId, vm.id, linha, ctx);
}

/* ============ O shell da VM Linux ============ */

const AJUDA_LINUX = [
  'hostname · whoami · pwd · uptime · df -h · free -h',
  'ip a                          endereços da VM (repare no IP privado)',
  'curl ifconfig.me              o IP público com que a VM sai',
  'sudo apt update               atualiza a lista de pacotes',
  'sudo apt install nginx        instala o servidor web',
  'systemctl status nginx        o serviço está rodando?',
  'sudo systemctl start|stop|restart nginx',
  'curl localhost                testa o site de dentro da VM',
  'sudo ss -tlnp                 portas escutando',
  'sudo tail /var/log/auth.log   quem tentou entrar por SSH',
  'sudo ufw status · ping -c 4 8.8.8.8 · cat /etc/os-release',
  'exit                          fecha a conexão SSH',
];

function linux(r0: Rede, pcId: string, vmId: string, linha: string, ctx: string[]): ComContexto {
  const r = clonar(r0);
  const d = disp(r, vmId);
  const vm = d.vm!;
  const t = separar(linha.trim());
  const eventos: EventoLab[] = [{ tipo: 'linux', disp: vmId, texto: linha.trim().toLowerCase() }];
  const ok = (saida: LinhaSaida[], mais: EventoLab[] = [], c = ctx): ComContexto => comContexto(finalizar(r, saida, [...eventos, ...mais]), c);
  if (!t.length) return ok([]);
  const sudo = t[0] === 'sudo';
  const a = sudo ? t.slice(1) : t;
  const cmd = (a[0] ?? '').toLowerCase();
  const resto = a.slice(1).join(' ');
  const naoAchou = (c: string, pacote: string) => [L(`Command '${c}' not found, but can be installed with:`), L(''), L(`sudo apt install ${pacote}`)];
  const negado = (msg: string) => [L(msg, 'erro'), L('(Comandos de administrador precisam de sudo na frente.)', 'dica')];
  const t2 = TAMANHOS.find((x) => x.id === vm.tamanho) ?? TAMANHOS[0];
  const nginx = vm.pacotes.includes('nginx');
  const nginxRodando = nginx && !vm.parados.includes('nginx');

  switch (cmd) {
    case 'ajuda':
    case 'help':
      return ok([L('Comandos que funcionam nesta VM:', 'dica'), ...AJUDA_LINUX.map((x) => L(`  ${x}`))]);
    case 'clear':
      return ok([L('\f')]);
    case 'exit':
    case 'logout':
      return ok([L('logout'), L(`Connection to ${ctx[4]} closed.`)], [{ tipo: 'ssh-sair', disp: pcId, alvo: vmId }], []);
    case 'hostname':
      return ok([L(d.nome)]);
    case 'whoami':
      return ok([L(sudo ? 'root' : ctx[2])]);
    case 'pwd':
      return ok([L(`/home/${ctx[2]}`)]);
    case 'ls':
      return ok([]);
    case 'uptime':
      return ok([L(' 10:47:31 up 6 min,  1 user,  load average: 0.00, 0.02, 0.00')]);
    case 'df':
      return ok([
        L('Filesystem      Size  Used Avail Use% Mounted on'),
        L('/dev/root       7.6G  1.9G  5.7G  25% /'),
        L(`tmpfs           ${Math.round(t2.memoria * 479)}M     0  ${Math.round(t2.memoria * 479)}M   0% /dev/shm`),
        L('tmpfs           192M  880K  191M   1% /run'),
        L('/dev/nvme0n1p15 105M  6.1M   99M   6% /boot/efi'),
      ]);
    case 'free':
      return ok([
        L('               total        used        free      shared  buff/cache   available'),
        L(`Mem:           ${String(t2.memoria * 957).padStart(4)}Mi       214Mi       ${String(t2.memoria * 957 - 445).padStart(4)}Mi       2.7Mi       382Mi       ${String(t2.memoria * 957 - 214).padStart(4)}Mi`),
        L('Swap:             0B          0B          0B'),
      ]);
    case 'cat':
      if (resto.includes('os-release'))
        return ok([L('PRETTY_NAME="Ubuntu 24.04.1 LTS"'), L('NAME="Ubuntu"'), L('VERSION_ID="24.04"'), L('VERSION="24.04.1 LTS (Noble Numbat)"'), L('ID=ubuntu'), L('ID_LIKE=debian')]);
      return ok([L(`cat: ${resto || '?'}: No such file or directory`, 'erro')]);
    case 'ip':
      if (!/^(a|addr|address|-br a|-4 a)/.test(resto)) return ok([L('Usage: ip [ OPTIONS ] OBJECT { COMMAND | help }'), L('Exemplo: ip a', 'dica')]);
      return ok([
        L('1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 qdisc noqueue state UNKNOWN group default qlen 1000'),
        L('    link/loopback 00:00:00:00:00:00 brd 00:00:00:00:00:00'),
        L('    inet 127.0.0.1/8 scope host lo'),
        L('       valid_lft forever preferred_lft forever'),
        L('2: ens5: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 9001 qdisc mq state UP group default qlen 1000'),
        L(`    link/ether ${d.mac} brd ff:ff:ff:ff:ff:ff`),
        L('    altname enp0s5'),
        L(`    inet ${vm.ipPrivado}/24 metric 100 brd ${vm.ipPrivado.replace(/\.\d+$/, '.255')} scope global dynamic ens5`),
        L('       valid_lft 3388sec preferred_lft 3388sec'),
        L(`(O IP público ${vm.ipPublico ?? '(nenhum)'} não aparece aqui: quem traduz é o internet gateway da nuvem, como o NAT do roteador do escritório.)`, 'dica'),
      ]);
    case 'curl': {
      const url = a.slice(1).filter((x) => !x.startsWith('-'))[0] ?? '';
      if (/ifconfig\.me|ipinfo\.io\/ip|icanhazip/.test(url)) return ok([L(vm.ipPublico ?? '(sem IP público: a VM sai pela internet só com NAT gateway)')]);
      if (/^(https?:\/\/)?(localhost|127\.0\.0\.1)/.test(url)) {
        if (!nginxRodando) return ok([L("curl: (7) Failed to connect to localhost port 80 after 0 ms: Couldn't connect to server", 'erro')], [{ tipo: 'curl', disp: vmId, ok: false }]);
        return ok(
          [
            L('<!DOCTYPE html>'),
            L('<html>'),
            L('<head>'),
            L('<title>Welcome to nginx!</title>'),
            L('...'),
            L('<h1>Welcome to nginx!</h1>'),
            L('...'),
            L('</html>'),
          ],
          [{ tipo: 'curl', disp: vmId, ok: true }],
        );
      }
      if (!url) return ok([L("curl: try 'curl --help' or 'curl --manual' for more information")]);
      return ok([L(`(Neste laboratório: curl localhost ou curl ifconfig.me.)`, 'dica')]);
    }
    case 'ping': {
      const destino = a.slice(1).filter((x) => !x.startsWith('-') && !/^\d+$/.test(x))[0];
      if (!destino) return ok([L('ping: usage error: Destination address required', 'erro')]);
      const ip = ehIP(destino) ? destino : '198.51.100.31';
      const n = Math.min(Number(a[a.indexOf('-c') + 1]) || 4, 6);
      const out = [L(`PING ${destino} (${ip}) 56(84) bytes of data.`)];
      for (let i = 1; i <= n; i++) out.push(L(`64 bytes from ${ip}: icmp_seq=${i} ttl=116 time=1.9${i} ms`, undefined, true));
      if (!a.includes('-c')) out.push(L('^C'));
      out.push(L(`--- ${destino} ping statistics ---`), L(`${n} packets transmitted, ${n} received, 0% packet loss, time ${n * 1001}ms`), L('rtt min/avg/max/mdev = 1.871/1.902/1.944/0.027 ms'));
      return ok(out);
    }
    case 'apt':
    case 'apt-get': {
      const sub = (a[1] ?? '').toLowerCase();
      if (sub === 'update') {
        if (!sudo) return ok(negado('E: Could not open lock file /var/lib/apt/lists/lock - open (13: Permission denied)'));
        return ok(
          [
            L('Hit:1 http://archive.ubuntu.com/ubuntu noble InRelease'),
            L('Get:2 http://archive.ubuntu.com/ubuntu noble-updates InRelease [126 kB]', undefined, true),
            L('Get:3 http://security.ubuntu.com/ubuntu noble-security InRelease [126 kB]', undefined, true),
            L('Fetched 252 kB in 1s (310 kB/s)'),
            L('Reading package lists... Done'),
            L('Building dependency tree... Done'),
            L('Reading state information... Done'),
            L("12 packages can be upgraded. Run 'apt list --upgradable' to see them."),
          ],
          [{ tipo: 'apt', disp: vmId, ok: true, alvo: 'update' }],
        );
      }
      if (sub === 'install') {
        const pacotes = a.slice(2).filter((x) => !x.startsWith('-'));
        if (!pacotes.length) return ok([L('0 upgraded, 0 newly installed, 0 to remove and 12 not upgraded.')]);
        if (!sudo)
          return ok([
            L('E: Could not open lock file /var/lib/dpkg/lock-frontend - open (13: Permission denied)', 'erro'),
            L('E: Unable to acquire the dpkg frontend lock (/var/lib/dpkg/lock-frontend), are you root?', 'erro'),
            L('(Comandos de administrador precisam de sudo na frente.)', 'dica'),
          ]);
        const p = pacotes[0].toLowerCase();
        if (p !== 'nginx') return ok([L('Reading package lists... Done'), L(`(Neste laboratório, instale o nginx: sudo apt install nginx)`, 'dica')]);
        if (nginx) return ok([L('Reading package lists... Done'), L('Building dependency tree... Done'), L('Reading state information... Done'), L('nginx is already the newest version (1.24.0-2ubuntu7.1).'), L('0 upgraded, 0 newly installed, 0 to remove and 12 not upgraded.')]);
        const inicio = [
          L('Reading package lists... Done'),
          L('Building dependency tree... Done'),
          L('Reading state information... Done'),
          L('The following additional packages will be installed:'),
          L('  nginx-common'),
          L('Suggested packages:'),
          L('  fcgiwrap nginx-doc ssl-cert'),
          L('The following NEW packages will be installed:'),
          L('  nginx nginx-common'),
          L('0 upgraded, 2 newly installed, 0 to remove and 12 not upgraded.'),
          L('Need to get 552 kB of archives.'),
          L('After this operation, 1596 kB of additional disk space will be used.'),
        ];
        if (!a.includes('-y') && !a.includes('--yes')) return ok([...inicio, L('Do you want to continue? [Y/n]')], [], [...ctx.slice(0, 5), 'apt?nginx']);
        return instalarNginx(r, vmId, inicio, eventos, ctx);
      }
      return ok([L('apt 2.7.14 (amd64)'), L('Usage: apt [options] command'), L('Exemplo: sudo apt update', 'dica')]);
    }
    case 'systemctl': {
      const acao = (a[1] ?? '').toLowerCase();
      const svc = (a[2] ?? '').replace(/\.service$/, '').toLowerCase();
      if (!svc) return ok([L('Exemplo: systemctl status nginx', 'dica')]);
      const existe = svc === 'ssh' || svc === 'sshd' || (svc === 'nginx' && nginx);
      if (!existe) return ok([L(`Unit ${svc}.service could not be found.`, 'erro')]);
      const nomeSvc = svc === 'sshd' ? 'ssh' : svc;
      if (acao === 'status') {
        const rodando = !vm.parados.includes(nomeSvc);
        const desc = nomeSvc === 'nginx' ? 'A high performance web server and a reverse proxy server' : 'OpenBSD Secure Shell server';
        return ok(
          [
            L(`${rodando ? '●' : '○'} ${nomeSvc}.service - ${desc}`, rodando ? 'ok' : undefined),
            L(`     Loaded: loaded (/usr/lib/systemd/system/${nomeSvc}.service; enabled; preset: enabled)`),
            L(rodando ? `     Active: active (running) since Fri 2026-12-18 10:42:11 UTC; 4min 3s ago` : `     Active: inactive (dead) since Fri 2026-12-18 10:47:02 UTC; 12s ago`, rodando ? 'ok' : 'erro'),
            L(`       Docs: man:${nomeSvc === 'nginx' ? 'nginx(8)' : 'sshd(8)'}`),
            ...(rodando ? [L(`   Main PID: ${nomeSvc === 'nginx' ? 2154 : 1021} (${nomeSvc === 'nginx' ? 'nginx' : 'sshd'})`), L('      Tasks: 2 (limit: 1130)'), L('     Memory: 1.7M (peak: 1.9M)')] : []),
          ],
          [{ tipo: 'systemctl', disp: vmId, alvo: nomeSvc, ok: rodando }],
        );
      }
      if (['start', 'stop', 'restart', 'enable', 'reload'].includes(acao)) {
        if (!sudo) return ok([L(`Failed to ${acao} ${nomeSvc}.service: Access denied`, 'erro'), L('(Use sudo na frente.)', 'dica')]);
        if (nomeSvc === 'ssh' && acao === 'stop') return ok([L('(Parar o SSH derrubaria a sua própria conexão. Neste laboratório, não.)', 'dica')]);
        if (acao === 'stop') vm.parados = [...new Set([...vm.parados, nomeSvc])];
        if (acao === 'start' || acao === 'restart') vm.parados = vm.parados.filter((x) => x !== nomeSvc);
        return ok([], [{ tipo: 'systemctl', disp: vmId, alvo: nomeSvc, ok: acao !== 'stop', texto: acao }]);
      }
      return ok([L(`Unknown command verb '${acao}'.`, 'erro')]);
    }
    case 'ss':
    case 'netstat': {
      const linhas = [
        L('State  Recv-Q Send-Q Local Address:Port  Peer Address:Port Process'),
        L('LISTEN 0      4096   127.0.0.53%lo:53         0.0.0.0:*     users:(("systemd-resolve",pid=512,fd=15))'),
        L('LISTEN 0      4096         0.0.0.0:22         0.0.0.0:*     users:(("sshd",pid=1021,fd=3))'),
      ];
      if (nginxRodando) linhas.push(L('LISTEN 0      511          0.0.0.0:80         0.0.0.0:*     users:(("nginx",pid=2154,fd=5))', 'ok'));
      linhas.push(L('(Escutar na porta não basta: o grupo de segurança da nuvem também precisa liberar.)', 'dica'));
      return ok(linhas, [{ tipo: 'portas-vm', disp: vmId }]);
    }
    case 'ufw':
      if (!sudo) return ok([L('ERROR: You need to be root to run this script', 'erro')]);
      return ok([L('Status: inactive'), L('(Na nuvem, quem filtra a entrada é o grupo de segurança. O ufw desligado é o padrão das imagens.)', 'dica')]);
    case 'tail':
    case 'grep':
    case 'journalctl':
    case 'less': {
      if (!/auth\.log|ssh/.test(resto)) return ok([L('(Neste laboratório: sudo tail /var/log/auth.log)', 'dica')]);
      if (!sudo && cmd !== 'journalctl') return ok(negado(`${cmd}: cannot open '/var/log/auth.log' for reading: Permission denied`));
      const out: LinhaSaida[] = [];
      if (vm.exposta) {
        const robos: [string, string, number][] = [
          ['admin', '198.51.100.77', 50212],
          ['oracle', '203.0.113.199', 39874],
          ['test', '198.51.100.153', 61022],
          ['ubnt', '203.0.113.88', 44310],
          ['postgres', '198.51.100.77', 50388],
        ];
        robos.forEach(([u, ip, p], i) => {
          const hora = `10:4${2 + Math.floor(i / 2)}:${String(7 + (i % 2) * 31).padStart(2, '0')}`;
          out.push(L(`2026-12-18T${hora}.51182+00:00 ${d.nome} sshd[${2301 + i * 4}]: Invalid user ${u} from ${ip} port ${p}`, 'aviso'));
          out.push(L(`2026-12-18T${hora}.90211+00:00 ${d.nome} sshd[${2301 + i * 4}]: Connection closed by invalid user ${u} ${ip} port ${p} [preauth]`, 'aviso'));
        });
      }
      out.push(L(`2026-12-18T10:46:12.20453+00:00 ${d.nome} sshd[2390]: Accepted publickey for ${ctx[2]} from ${meuIpPublico(r, pcId) ?? '?'} port 52144 ssh2: ED25519 ${digital(d).slice(0, 30)}...`, 'ok'));
      out.push(
        L(
          vm.exposta
            ? '(Robôs do mundo inteiro tentando usuários comuns: é o que acontece quando a porta 22 fica aberta para 0.0.0.0/0. A última linha é você, vindo do IP público do escritório.)'
            : '(Só você, vindo do IP público do escritório: com a porta 22 liberada só para esse IP, os robôs nem chegam na VM.)',
          'dica',
        ),
      );
      return ok(out, [{ tipo: 'authlog', disp: vmId, ok: !vm.exposta }]);
    }
    case 'nginx':
      if (!nginx) return ok(naoAchou('nginx', 'nginx'));
      return ok([L('nginx version: nginx/1.24.0 (Ubuntu)')]);
    case 'reboot':
    case 'shutdown':
      if (!sudo) return ok([L('Call to Reboot failed: Access denied', 'erro')]);
      vm.parados = [];
      return ok([L(`Connection to ${ctx[4]} closed by remote host.`), L(`Connection to ${ctx[4]} closed.`), L('(A VM está reiniciando. Espere um pouco e conecte de novo.)', 'dica')], [{ tipo: 'ssh-sair', disp: pcId, alvo: vmId }], []);
    case 'nano':
    case 'vim':
    case 'vi':
      return ok([L('(Editor de texto não disponível no laboratório.)', 'dica')]);
    case 'ipconfig':
    case 'get-service':
    case 'dir':
      return ok([L(`${cmd}: command not found`, 'erro'), L('(Você está dentro da VM Linux pelo SSH. Comandos do Windows só depois do exit.)', 'dica')]);
  }
  return ok([L(`${a[0]}: command not found`, 'erro')]);
}

function confirmarApt(r: Rede, vmId: string, linha: string, ctx: string[]): ComContexto {
  const resp = linha.trim().toLowerCase();
  const eventos: EventoLab[] = [{ tipo: 'linux', disp: vmId, texto: linha.trim().toLowerCase() }];
  const volta = ctx.slice(0, 5);
  if (resp === 'n' || resp === 'no' || resp === 'nao' || resp === 'não') return comContexto(finalizar(r, [L('Abort.')], eventos), volta);
  if (resp !== '' && resp !== 'y' && resp !== 'yes' && resp !== 's' && resp !== 'sim') return comContexto(finalizar(r, [L('Abort.')], eventos), volta);
  return instalarNginx(clonar(r), vmId, [], eventos, volta);
}

function instalarNginx(r: Rede, vmId: string, antes: LinhaSaida[], eventos: EventoLab[], ctx: string[]): ComContexto {
  const vm = disp(r, vmId).vm!;
  vm.pacotes = [...vm.pacotes, 'nginx'];
  vm.parados = vm.parados.filter((x) => x !== 'nginx');
  const out = [
    ...antes,
    L('Get:1 http://archive.ubuntu.com/ubuntu noble-updates/main amd64 nginx-common all 1.24.0-2ubuntu7.1 [31.2 kB]', undefined, true),
    L('Get:2 http://archive.ubuntu.com/ubuntu noble-updates/main amd64 nginx amd64 1.24.0-2ubuntu7.1 [521 kB]', undefined, true),
    L('Fetched 552 kB in 1s (612 kB/s)'),
    L('Selecting previously unselected package nginx-common.'),
    L('Unpacking nginx-common (1.24.0-2ubuntu7.1) ...', undefined, true),
    L('Selecting previously unselected package nginx.'),
    L('Unpacking nginx (1.24.0-2ubuntu7.1) ...', undefined, true),
    L('Setting up nginx-common (1.24.0-2ubuntu7.1) ...'),
    L('Created symlink /etc/systemd/system/multi-user.target.wants/nginx.service → /usr/lib/systemd/system/nginx.service.'),
    L('Setting up nginx (1.24.0-2ubuntu7.1) ...', undefined, true),
    L(' * Upgrading binary nginx                                                [ OK ]'),
    L('Processing triggers for ufw (0.36.2-6) ...'),
    L('Processing triggers for man-db (2.12.0-4build2) ...'),
    L('(O nginx já subiu sozinho e escuta na porta 80 dentro da VM.)', 'dica'),
  ];
  return comContexto(finalizar(r, out, [...eventos, { tipo: 'apt', disp: vmId, ok: true, alvo: 'nginx' }]), ctx);
}

/** Prompt do terminal quando está no SSH. */
export function promptSsh(r: Rede, ctx: string[]): string {
  if (ctx[0] === 'ssh?' || ctx[5]?.startsWith('apt?')) return '';
  const vm = r.dispositivos.find((d) => d.id === ctx[1]);
  return `${ctx[2]}@${vm?.nome ?? 'vm'}:~$`;
}

/** Regra da VM que deixa a origem entrar nesta porta (para a aba Segurança). */
export function quemLibera(r: Rede, vmId: string, porta: number, origem: string): RegraSG | undefined {
  const vm = disp(r, vmId).vm!;
  const conta = contaDe(r, vm.nuvem);
  for (const g of conta.grupos.filter((x) => vm.grupos.includes(x.id))) {
    const x = g.regras.find((y) => y.protocolo === 'tcp' && y.porta === porta && cidrContem(y.origem, origem));
    if (x) return x;
  }
  return undefined;
}
