/*
 * O que as telas fazem: ligar cabo, ligar a impressora, trocar o IP, mapear
 * unidade, imprimir, compartilhar pasta, mexer em permissão e em grupo do AD.
 * Cada ação recebe a rede atual e devolve uma rede nova (nunca muda a original).
 */
import {
  acessar,
  animacaoDe,
  clonar,
  disp,
  gruposNoAD,
  nivelEfetivo,
  rastrear,
  recalcular,
  renovarDhcp,
  semLuz,
  testarPorta,
  type ErroAcesso,
} from './rede';
import type { ConfigIP, EtapaAnimacao, EventoLab, LinhaSaida, NivelNtfs, NivelPermissao, Rede, Resultado } from './tipos';
import { atualizarZabbix } from './zabbix';
import { avancarHardware } from './hardware';
import { avancarDesempenho } from './desempenho';

export function finalizar(r: Rede, saida: LinhaSaida[] = [], eventos: EventoLab[] = [], animacao: EtapaAnimacao[] = []): Resultado {
  // o tempo anda na controladora do servidor físico (rebuild de RAID)
  const hw = avancarHardware(r);
  // e no servidor: tarefas agendadas disparam, programas terminam
  const de = avancarDesempenho(r);
  const rec = recalcular(r);
  // o Zabbix confere os hosts depois de qualquer mudança (cabo, serviço, configuração)
  const zb = atualizarZabbix(r);
  return { rede: r, saida, eventos: [...eventos, ...hw, ...de, ...rec.eventos, ...zb], animacao: [...animacao, ...rec.animacao] };
}

export function alternarCabo(r0: Rede, caboId: string): Resultado {
  const r = clonar(r0);
  const c = r.cabos.find((x) => x.id === caboId)!;
  c.conectado = !c.conectado;
  return finalizar(r, [], [{ tipo: 'cabo', alvo: caboId, ok: c.conectado, disp: c.a }]);
}

export function alternarEnergia(r0: Rede, id: string): Resultado {
  const r = clonar(r0);
  const d = disp(r, id);
  d.ligado = !d.ligado;
  if (!d.ligado && d.ip?.modo === 'dhcp') d.ip = { modo: 'dhcp', dns: [] };
  return finalizar(r, [], [{ tipo: 'energia', disp: id, ok: d.ligado }]);
}

/* ============ ONU (fibra) ============ */

/** Quem está em cada lado da ONU: o provedor (fibra) e o roteador (cabo de rede). */
function ladosDaOnu(r: Rede, id: string) {
  const viz = r.cabos.filter((c) => c.conectado && (c.a === id || c.b === id)).map((c) => disp(r, c.a === id ? c.b : c.a));
  return { net: viz.find((x) => x.tipo === 'internet'), rt: viz.find((x) => !!x.roteador) };
}

/** Olhar a ONU de perto: um LED (POWER, PON, LOS, LAN) ou a traseira. */
export function verOnu(r0: Rede, id: string, oque: string): Resultado {
  const r = clonar(r0);
  return finalizar(r, [], [{ tipo: 'onu-ver', disp: id, texto: oque, ok: !semLuz(disp(r, id)) }]);
}

/** Encaixar (ou puxar) o conector da fibra na traseira da ONU. */
export function alternarFibra(r0: Rede, id: string): Resultado {
  const r = clonar(r0);
  const d = disp(r, id);
  const agora = semLuz(d) ? 'encaixado' : 'solto';
  d.onu = { conector: agora };
  const fim = finalizar(r, [], [{ tipo: 'onu-fibra', disp: id, texto: agora, ok: agora === 'encaixado' }]);
  const { net, rt } = ladosDaOnu(fim.rede, id);
  if (agora === 'encaixado' && net) {
    const anim: EtapaAnimacao[] = [{ rotas: [{ caminho: [net.id, id], tipo: 'resposta', rotulo: 'luz' }] }];
    if (rt?.roteador?.pppoe?.status === 'conectado')
      anim.push({ rotas: [{ caminho: [rt.id, id, net.id], tipo: 'normal', rotulo: 'PPPoE' }] }, { rotas: [{ caminho: [net.id, id, rt.id], tipo: 'resposta', rotulo: 'IP público' }] });
    fim.animacao = [...anim, ...fim.animacao];
  }
  if (agora === 'solto' && net) fim.animacao = [{ rotas: [{ caminho: [net.id, id], tipo: 'erro', rotulo: 'luz', bloqueado: true }] }, ...fim.animacao];
  return fim;
}

/** Tirar a ONU da tomada e ligar de novo. Não faz a luz chegar. */
export function reiniciarOnu(r0: Rede, id: string): Resultado {
  const r = clonar(r0);
  return finalizar(r, [], [{ tipo: 'onu-reiniciar', disp: id, ok: !semLuz(disp(r, id)) }]);
}

export function configurarIP(r0: Rede, id: string, cfg: ConfigIP): Resultado {
  const r = clonar(r0);
  const d = disp(r, id);
  d.ip = cfg.modo === 'dhcp' ? { modo: 'dhcp', dns: [] } : { ...cfg, apipa: false };
  return finalizar(r, [], [{ tipo: 'config-ip', disp: id, ok: true, alvo: cfg.modo === 'dhcp' ? 'dhcp' : cfg.ip }]);
}

/** ipconfig /renew */
export function renovar(r0: Rede, id: string): Resultado & { ok: boolean } {
  const r = clonar(r0);
  const d = disp(r, id);
  if (d.ip?.modo === 'dhcp') d.ip = { modo: 'dhcp', dns: [] };
  const res = renovarDhcp(r, id);
  const fim = finalizar(r, [], [{ tipo: 'dhcp', disp: id, ok: res.ok, alvo: disp(r, id).ip?.ip }], res.animacao);
  return { ...fim, ok: res.ok };
}

/* ============ Pastas no PC ============ */

export const MENSAGEM_ACESSO: Record<ErroAcesso, string> = {
  caminho: 'O caminho precisa ser no formato \\\\SERVIDOR\\Pasta.',
  nome: 'O Windows não encontrou o servidor pelo nome. Confira o nome e o DNS do PC.',
  rede: 'O servidor não respondeu na porta 445 (compartilhamento). Ele está ligado e na rede?',
  compartilhamento: 'O servidor respondeu, mas não existe um compartilhamento com esse nome.',
  'acesso-negado': 'Acesso negado. Você não tem permissão para acessar esta pasta.',
};

export function mapear(r0: Rede, pcId: string, letra: string, unc: string): Resultado & { erro?: ErroAcesso } {
  const r = clonar(r0);
  const pc = disp(r, pcId);
  const a = acessar(r, pcId, unc);
  const rotulo = `SMB 445: ${unc}`;
  const anim: EtapaAnimacao[] = a.rastreio?.ok
    ? [
        { rotas: [{ caminho: a.rastreio.caminho, tipo: 'normal', rotulo }] },
        { rotas: [{ caminho: [...a.rastreio.caminho].reverse(), tipo: a.ok ? 'resposta' : 'erro', rotulo: a.ok ? 'Acesso liberado' : 'Acesso negado' }] },
      ]
    : a.rastreio
      ? animacaoDe(a.rastreio, rotulo)
      : [];
  if (!a.ok) return { ...finalizar(r, [], [{ tipo: 'mapear', disp: pcId, ok: false, alvo: unc, texto: a.erro }], anim), erro: a.erro };
  pc.unidades = [...(pc.unidades ?? []).filter((u) => u.letra !== letra), { letra, caminho: unc }];
  return finalizar(r, [], [{ tipo: 'mapear', disp: pcId, ok: true, alvo: unc }], anim);
}

export function desmapear(r0: Rede, pcId: string, letra: string): Resultado {
  const r = clonar(r0);
  const pc = disp(r, pcId);
  pc.unidades = (pc.unidades ?? []).filter((u) => u.letra !== letra);
  return finalizar(r, [], [{ tipo: 'desmapear', disp: pcId, alvo: letra }]);
}

/** Sair e entrar de novo: os grupos do AD são lidos agora. */
export function relogar(r0: Rede, pcId: string): Resultado {
  const r = clonar(r0);
  const pc = disp(r, pcId);
  if (!pc.sessao) return finalizar(r);
  const dc = r.dispositivos.find((d) => d.servidor?.ad);
  let anim: EtapaAnimacao[] = [];
  if (dc?.ip?.ip) {
    const t = rastrear(r, pcId, dc.ip.ip);
    anim = animacaoDe(t, `Kerberos: logon de ${pc.sessao.usuario}`, 'Ticket com os grupos');
    if (t.ok) pc.sessao = { ...pc.sessao, grupos: gruposNoAD(r, pc.sessao.usuario) };
  }
  return finalizar(r, [], [{ tipo: 'logon', disp: pcId, ok: true }], anim);
}

/** Arquivos de uma unidade mapeada (ou null se não abrir). */
export function abrirUnidade(r: Rede, pcId: string, letra: string): { ok: boolean; erro?: ErroAcesso; arquivos: string[]; nivel: number } {
  const u = disp(r, pcId).unidades?.find((x) => x.letra === letra);
  if (!u) return { ok: false, arquivos: [], nivel: 0, erro: 'caminho' };
  const a = acessar(r, pcId, u.caminho);
  if (!a.ok) return { ok: false, erro: a.erro, arquivos: [], nivel: 0 };
  const pasta = disp(r, a.servidor!).servidor!.pastas.find((p) => p.caminho === a.pasta)!;
  return { ok: true, arquivos: pasta.arquivos.map((f) => f.nome), nivel: a.nivel };
}

export function criarArquivo(r0: Rede, pcId: string, letra: string, nome: string): Resultado & { ok: boolean; mensagem?: string } {
  const r = clonar(r0);
  const u = disp(r, pcId).unidades?.find((x) => x.letra === letra);
  const a = u ? acessar(r, pcId, u.caminho) : undefined;
  if (!u || !a?.ok) return { ...finalizar(r, [], [{ tipo: 'arquivo', disp: pcId, ok: false }]), ok: false, mensagem: MENSAGEM_ACESSO[a?.erro ?? 'caminho'] };
  if (nivelEfetivo(r, pcId, a.servidor!, a.pasta!) < 2) {
    return { ...finalizar(r, [], [{ tipo: 'arquivo', disp: pcId, ok: false }]), ok: false, mensagem: 'Você só tem permissão de leitura nesta pasta.' };
  }
  const pasta = disp(r, a.servidor!).servidor!.pastas.find((p) => p.caminho === a.pasta)!;
  pasta.arquivos.push({ nome, tamanhoGB: 0.001 });
  const anim = a.rastreio ? [{ rotas: [{ caminho: a.rastreio.caminho, tipo: 'normal' as const, rotulo: `Gravando ${nome}` }] }] : [];
  return { ...finalizar(r, [], [{ tipo: 'arquivo', disp: pcId, ok: true, alvo: nome }], anim), ok: true };
}

/* ============ Impressoras ============ */

export function adicionarImpressora(r0: Rede, pcId: string, ip: string, nome: string): Resultado & { ok: boolean } {
  const r = clonar(r0);
  const pc = disp(r, pcId);
  const { rastreio, aberta } = testarPorta(r, pcId, ip, 9100);
  const ehImpressora = aberta && disp(r, rastreio.alvo!).tipo === 'impressora';
  const anim = animacaoDe(rastreio, `Procurando ${ip}:9100`, 'Sou uma impressora');
  if (!ehImpressora) return { ...finalizar(r, [], [{ tipo: 'impressora-adicionada', disp: pcId, ok: false, alvo: ip }], anim), ok: false };
  pc.impressoras = [...(pc.impressoras ?? []).filter((i) => i.nome !== nome), { nome, ip }];
  return { ...finalizar(r, [], [{ tipo: 'impressora-adicionada', disp: pcId, ok: true, alvo: ip }], anim), ok: true };
}

export function removerImpressora(r0: Rede, pcId: string, nome: string): Resultado {
  const r = clonar(r0);
  const pc = disp(r, pcId);
  pc.impressoras = (pc.impressoras ?? []).filter((i) => i.nome !== nome);
  return finalizar(r);
}

export function imprimirTeste(r0: Rede, pcId: string, nome: string): Resultado & { ok: boolean } {
  const r = clonar(r0);
  const imp = disp(r, pcId).impressoras?.find((i) => i.nome === nome);
  if (!imp) return { ...finalizar(r), ok: false };
  const { rastreio, aberta } = testarPorta(r, pcId, imp.ip, 9100);
  const alvo = rastreio.alvo ? disp(r, rastreio.alvo) : undefined;
  const ok = aberta && alvo?.tipo === 'impressora';
  if (ok) alvo!.impressora!.paginas++;
  const anim = ok
    ? [
        { rotas: [{ caminho: rastreio.caminho, tipo: 'normal' as const, rotulo: 'Página de teste (porta 9100)' }] },
        { rotas: [{ caminho: [...rastreio.caminho].reverse(), tipo: 'resposta' as const, rotulo: 'Impresso!' }] },
      ]
    : animacaoDe(rastreio, `Imprimindo em ${imp.ip}`);
  return { ...finalizar(r, [], [{ tipo: 'impressao', disp: pcId, ok, alvo: alvo?.id ?? imp.ip }], anim), ok };
}

/* ============ Servidor: compartilhamento, NTFS e AD ============ */

export function compartilhar(r0: Rede, srvId: string, caminho: string, share: { nome: string; permissoes: { quem: string; nivel: NivelPermissao }[] } | null): Resultado {
  const r = clonar(r0);
  const pasta = disp(r, srvId).servidor!.pastas.find((p) => p.caminho === caminho)!;
  pasta.compartilhamento = share ?? undefined;
  return finalizar(r, [], [{ tipo: 'compartilhar', disp: srvId, ok: !!share, alvo: share?.nome }]);
}

export function definirNtfs(r0: Rede, srvId: string, caminho: string, ntfs: { quem: string; nivel: NivelNtfs; herdada?: boolean }[]): Resultado {
  const r = clonar(r0);
  const pasta = disp(r, srvId).servidor!.pastas.find((p) => p.caminho === caminho)!;
  pasta.ntfs = ntfs;
  return finalizar(r, [], [{ tipo: 'ntfs', disp: srvId, ok: true, alvo: caminho }]);
}

export function grupoAD(r0: Rede, dcId: string, login: string, grupo: string, incluir: boolean): Resultado & { ok: boolean; mensagem?: string } {
  const r = clonar(r0);
  const ad = disp(r, dcId).servidor!.ad!;
  const u = ad.usuarios.find((x) => x.login.toLowerCase() === login.toLowerCase());
  const g = ad.grupos.find((x) => x.toLowerCase() === grupo.toLowerCase());
  if (!u) return { ...finalizar(r), ok: false, mensagem: `Não existe o usuário "${login}" no domínio.` };
  if (!g) return { ...finalizar(r), ok: false, mensagem: `Não existe o grupo "${grupo}" no domínio.` };
  u.grupos = incluir ? [...new Set([...u.grupos, g])] : u.grupos.filter((x) => x !== g);
  return { ...finalizar(r, [], [{ tipo: 'ad-grupo', disp: dcId, ok: incluir, alvo: `${u.login}>${g}` }]), ok: true };
}
