import { useEffect, useRef, useState } from 'react';
import { finalizarProcesso, linhasDetalhes, processosVisiveis, respostaErp, tempoLigado, uso, verGerenciador } from '../../lab/desempenho';
import type { Dispositivo, ProcessoWin, Rede } from '../../lab/tipos';
import type { PropsTela } from './TelasWindows';

/*
 * Gerenciador de Tarefas do Windows Server, como o de verdade: Processos com o
 * "mapa de calor" nas colunas, Desempenho com os gráficos andando a cada
 * segundo, Detalhes (PID e usuário de cada processo) e Serviços. E a página do
 * ERP como o usuário vê, que demora conforme a CPU do servidor.
 */

type Aba = 'processos' | 'desempenho' | 'detalhes' | 'servicos';
type Coluna = 'nome' | 'cpu' | 'mem' | 'disco';
type Recurso = 'cpu' | 'mem' | 'disco' | 'rede';

const ABAS: [Aba, string][] = [
  ['processos', 'Processos'],
  ['desempenho', 'Desempenho'],
  ['detalhes', 'Detalhes'],
  ['servicos', 'Serviços'],
];

/** A aba aberta de cada servidor continua aberta ao trocar de equipamento. */
const abertas = new Map<string, Aba>();

const fmt = (n: number, casas = 1) => n.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
const mb = (n: number) => (n >= 1024 ? `${fmt(n / 1024, 1)} GB` : `${fmt(n, 1)} MB`);

/** Amarelo do Gerenciador de Tarefas: mais forte quanto maior o uso. */
function calor(v: number, max: number): string | undefined {
  const f = Math.min(1, v / max);
  if (f < 0.02) return undefined;
  const l = 95 - f * 30;
  const h = 48 - f * 18;
  return `hsl(${h} 100% ${l}%)`;
}

const reduzido = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Valor de agora com o tremido de um contador de verdade. */
function tremido(alvo: number): number {
  if (alvo >= 99) return 96 + Math.random() * 4;
  return Math.max(0, Math.min(100, alvo + (Math.random() - 0.5) * Math.max(3, alvo * 0.25)));
}

/**
 * Os últimos 60 segundos de um recurso, andando a cada segundo. O começo vem
 * do histórico (um valor por ação), para o gráfico mostrar o que já aconteceu.
 */
function useSerie(alvo: number, historico: number[] = []): number[] {
  const alvoRef = useRef(alvo);
  alvoRef.current = alvo;
  const [pts, setPts] = useState<number[]>(() => {
    const h = historico.slice(-11);
    return Array.from({ length: 60 }, (_, i) => {
      const k = Math.floor(i / 5) - (12 - h.length);
      return tremido(k >= 0 && k < h.length ? h[k] : k < 0 && h.length ? h[0] : alvo);
    });
  });
  useEffect(() => {
    if (reduzido()) return;
    const t = window.setInterval(() => setPts((p) => [...p.slice(1), tremido(alvoRef.current)]), 1000);
    return () => window.clearInterval(t);
  }, []);
  return reduzido() ? Array.from({ length: 60 }, () => alvo) : pts;
}

function Grafico({ pts, cor, mini, rotulo }: { pts: number[]; cor: string; mini?: boolean; rotulo?: string }) {
  const w = 600;
  const h = mini ? 60 : 220;
  const x = (i: number) => (i / (pts.length - 1)) * w;
  const y = (v: number) => h - (v / 100) * h;
  const linha = pts.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  return (
    <svg className={`tm-graf${mini ? ' mini' : ''}`} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" role="img" aria-label={rotulo} style={{ ['--tm-cor' as string]: cor }}>
      {!mini && Array.from({ length: 9 }, (_, i) => <line key={`v${i}`} className="tm-grade" x1={((i + 1) * w) / 10} y1={0} x2={((i + 1) * w) / 10} y2={h} />)}
      {!mini && Array.from({ length: 9 }, (_, i) => <line key={`h${i}`} className="tm-grade" x1={0} y1={((i + 1) * h) / 10} x2={w} y2={((i + 1) * h) / 10} />)}
      <polygon className="tm-area" points={`0,${h} ${linha} ${w},${h}`} />
      <polyline className="tm-linha" points={linha} />
      <rect className="tm-borda" x={0} y={0} width={w} height={h} />
    </svg>
  );
}

const COR: Record<Recurso, string> = { cpu: '#117dbb', mem: '#8b12ae', disco: '#4da60c', rede: '#a74f01' };

/* ============ Aba Processos ============ */

function Processos({ d, sel, setSel, ordem, ordenar }: { d: Dispositivo; sel: number | null; setSel: (p: number | null) => void; ordem: Coluna; ordenar: (c: Coluna) => void }) {
  const u = uso(d);
  const lista = processosVisiveis(d);
  const valor = (p: ProcessoWin, c: Coluna): number | string => (c === 'cpu' ? (u.porPid.get(p.pid) ?? 0) : c === 'mem' ? p.memMB : c === 'disco' ? (p.discoMBs ?? 0) : p.descricao.toLowerCase());
  const ordenada = [...lista].sort((a, b) => {
    const x = valor(a, ordem);
    const y = valor(b, ordem);
    if (ordem === 'nome') return String(x).localeCompare(String(y));
    return (y as number) - (x as number);
  });
  const grupos: [ProcessoWin['grupo'], string][] = [
    ['app', 'Aplicativos'],
    ['segundo-plano', 'Processos em segundo plano'],
    ['windows', 'Processos do Windows'],
  ];
  const cab = (c: Coluna, pct: string, nome: string, alto = false) => (
    <th scope="col" className={`tm-num${ordem === c ? ' ordem' : ''}${alto ? ' alto' : ''}`} aria-sort={ordem === c ? 'descending' : 'none'}>
      <button type="button" onClick={() => ordenar(c)}>
        <span className="tm-pct">{pct}</span>
        <span>{nome}</span>
      </button>
    </th>
  );
  return (
    <div className="tm-rolagem">
      <table className="tm-tabela tm-proc">
        <thead>
          <tr>
            <th scope="col" className={ordem === 'nome' ? 'ordem' : ''}>
              <button type="button" onClick={() => ordenar('nome')}>
                <span className="tm-pct">&nbsp;</span>
                <span>Nome</span>
              </button>
            </th>
            <th scope="col">
              <span className="tm-pct">&nbsp;</span>Status
            </th>
            {cab('cpu', `${u.cpu}%`, 'CPU', u.cpu >= 90)}
            {cab('mem', `${u.memPct}%`, 'Memória', u.memPct >= 85)}
            {cab('disco', `${u.discoPct}%`, 'Disco')}
            <th scope="col" className="tm-num">
              <span className="tm-pct">0%</span>Rede
            </th>
          </tr>
        </thead>
        {grupos.map(([g, titulo]) => {
          const itens = ordenada.filter((p) => p.grupo === g);
          if (!itens.length) return null;
          return (
            <tbody key={g}>
              <tr className="tm-grupo">
                <th colSpan={6} scope="rowgroup">
                  {titulo} ({itens.length})
                </th>
              </tr>
              {itens.map((p) => {
                const c = u.porPid.get(p.pid) ?? 0;
                return (
                  <tr key={p.pid} className={sel === p.pid ? 'sel' : undefined} onClick={() => setSel(p.pid)} aria-selected={sel === p.pid}>
                    <td className="tm-nome">
                      <span className={`tm-icone g-${g}`} aria-hidden="true" />
                      {p.descricao}
                    </td>
                    <td />
                    <td className="tm-num" style={{ background: calor(c, 30) }}>
                      {fmt(c)}%
                    </td>
                    <td className="tm-num" style={{ background: calor(p.memMB, 4000) }}>
                      {mb(p.memMB)}
                    </td>
                    <td className="tm-num" style={{ background: calor(p.discoMBs ?? 0, 20) }}>
                      {fmt(p.discoMBs ?? 0)} MB/s
                    </td>
                    <td className="tm-num">0 Mbps</td>
                  </tr>
                );
              })}
            </tbody>
          );
        })}
      </table>
    </div>
  );
}

/* ============ Aba Desempenho ============ */

function Desempenho({ d }: { d: Dispositivo }) {
  const de = d.servidor!.desempenho!;
  const u = uso(d);
  const [rec, setRec] = useState<Recurso>('cpu');
  const series: Record<Recurso, number[]> = {
    cpu: useSerie(u.cpu, de.historico),
    mem: useSerie(u.memPct),
    disco: useSerie(u.discoPct),
    rede: useSerie(u.redeKbps / 100),
  };
  const memTotal = de.memGB * 1024;
  const itens: [Recurso, string, string][] = [
    ['cpu', 'CPU', `${Math.round(series.cpu[59])}% ${fmt(de.ghz, 2)} GHz`],
    ['mem', 'Memória', `${fmt(u.memMB / 1024)}/${fmt(de.memGB)} GB (${u.memPct}%)`],
    ['disco', 'Disco 0 (C: D:)', `SSD\n${Math.round(series.disco[59])}%`],
    ['rede', 'Ethernet', `Ethernet\nEnv: ${u.cpu > 90 ? 24 : 96} Rec: ${u.redeKbps} Kbps`],
  ];
  return (
    <div className="tm-desemp">
      <ul className="tm-lado" role="tablist" aria-label="Recursos">
        {itens.map(([r, nome, linha]) => (
          <li key={r}>
            <button type="button" role="tab" aria-selected={rec === r} className={rec === r ? 'ativo' : undefined} onClick={() => setRec(r)}>
              <Grafico pts={series[r]} cor={COR[r]} mini rotulo={nome} />
              <span>
                <strong>{nome}</strong>
                <small>{linha}</small>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <div className="tm-painel">
        {rec === 'cpu' && (
          <>
            <header>
              <h4>CPU</h4>
              <span>Processador x64 de {de.nucleos} núcleos @ {fmt(de.ghz, 2)} GHz</span>
            </header>
            <div className="tm-eixo">
              <span>% de utilização</span>
              <span>100%</span>
            </div>
            <Grafico pts={series.cpu} cor={COR.cpu} rotulo={`CPU em ${u.cpu}%`} />
            <div className="tm-eixo">
              <span>60 segundos</span>
              <span>0</span>
            </div>
            <div className="tm-numeros">
              <dl>
                <div>
                  <dt>Utilização</dt>
                  <dd className="grande">{Math.round(series.cpu[59])}%</dd>
                </div>
                <div>
                  <dt>Velocidade</dt>
                  <dd className="grande">{fmt(u.cpu > 90 ? de.ghz * 1.42 : de.ghz * 1.1, 2)} GHz</dd>
                </div>
                <div>
                  <dt>Processos</dt>
                  <dd>{u.processos}</dd>
                </div>
                <div>
                  <dt>Threads</dt>
                  <dd>{u.threads.toLocaleString('pt-BR')}</dd>
                </div>
                <div>
                  <dt>Identificadores</dt>
                  <dd>{u.identificadores.toLocaleString('pt-BR')}</dd>
                </div>
                <div>
                  <dt>Tempo de atividade</dt>
                  <dd>{tempoLigado(de)}</dd>
                </div>
              </dl>
              <dl className="tm-fixos">
                <dt>Velocidade base:</dt>
                <dd>{fmt(de.ghz, 2)} GHz</dd>
                <dt>Soquetes:</dt>
                <dd>1</dd>
                <dt>Processadores virtuais:</dt>
                <dd>{de.nucleos}</dd>
                <dt>Máquina virtual:</dt>
                <dd>Sim</dd>
              </dl>
            </div>
          </>
        )}
        {rec === 'mem' && (
          <>
            <header>
              <h4>Memória</h4>
              <span>{fmt(de.memGB)} GB</span>
            </header>
            <div className="tm-eixo">
              <span>Uso de memória</span>
              <span>{fmt(de.memGB)} GB</span>
            </div>
            <Grafico pts={series.mem} cor={COR.mem} rotulo={`Memória em ${u.memPct}%`} />
            <div className="tm-eixo">
              <span>60 segundos</span>
              <span />
            </div>
            <div className="tm-compo" aria-label="Composição da memória">
              <span className="uso" style={{ width: `${(u.memMB / memTotal) * 100}%` }} />
              <span className="espera" style={{ width: `${Math.max(0, ((memTotal - u.memMB) / memTotal) * 70)}%` }} />
            </div>
            <div className="tm-numeros">
              <dl>
                <div>
                  <dt>Em uso (compactada)</dt>
                  <dd className="grande">{fmt(u.memMB / 1024)} GB (0 MB)</dd>
                </div>
                <div>
                  <dt>Disponível</dt>
                  <dd className="grande">{fmt((memTotal - u.memMB) / 1024)} GB</dd>
                </div>
                <div>
                  <dt>Confirmada</dt>
                  <dd>
                    {fmt((u.memMB * 1.21) / 1024)}/{fmt(de.memGB + 2.4)} GB
                  </dd>
                </div>
                <div>
                  <dt>Em cache</dt>
                  <dd>{fmt(Math.max(0.3, (memTotal - u.memMB) / 1024) * 0.7)} GB</dd>
                </div>
              </dl>
            </div>
          </>
        )}
        {rec === 'disco' && (
          <>
            <header>
              <h4>Disco 0 (C: D:)</h4>
              <span>Disco virtual SSD</span>
            </header>
            <div className="tm-eixo">
              <span>Tempo ativo</span>
              <span>100%</span>
            </div>
            <Grafico pts={series.disco} cor={COR.disco} rotulo={`Disco em ${u.discoPct}%`} />
            <div className="tm-eixo">
              <span>60 segundos</span>
              <span>0</span>
            </div>
            <div className="tm-numeros">
              <dl>
                <div>
                  <dt>Tempo ativo</dt>
                  <dd className="grande">{Math.round(series.disco[59])}%</dd>
                </div>
                <div>
                  <dt>Tempo médio de resposta</dt>
                  <dd className="grande">{fmt(u.respostaMs)} ms</dd>
                </div>
                <div>
                  <dt>Velocidade de leitura</dt>
                  <dd>{fmt(u.discoMBs * 0.8)} MB/s</dd>
                </div>
                <div>
                  <dt>Velocidade de gravação</dt>
                  <dd>{fmt(u.discoMBs * 0.2)} MB/s</dd>
                </div>
              </dl>
            </div>
          </>
        )}
        {rec === 'rede' && (
          <>
            <header>
              <h4>Ethernet</h4>
              <span>Adaptador de rede virtual</span>
            </header>
            <div className="tm-eixo">
              <span>Taxa de transferência</span>
              <span>10 Mbps</span>
            </div>
            <Grafico pts={series.rede} cor={COR.rede} rotulo="Rede" />
            <div className="tm-eixo">
              <span>60 segundos</span>
              <span>0</span>
            </div>
            <div className="tm-numeros">
              <dl>
                <div>
                  <dt>Enviar</dt>
                  <dd className="grande">{u.cpu > 90 ? 24 : 96} Kbps</dd>
                </div>
                <div>
                  <dt>Receber</dt>
                  <dd className="grande">{u.redeKbps} Kbps</dd>
                </div>
                <div>
                  <dt>Endereço IPv4</dt>
                  <dd>{d.ip?.ip}</dd>
                </div>
              </dl>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/* ============ Aba Detalhes ============ */

function Detalhes({ d, sel, setSel }: { d: Dispositivo; sel: number | null; setSel: (p: number | null) => void }) {
  const [ordem, setOrdem] = useState<'nome' | 'pid' | 'cpu' | 'mem' | 'usuario'>('nome');
  const linhas = linhasDetalhes(d);
  const ordenada = [...linhas].sort((a, b) => {
    if (ordem === 'pid') return a.p.pid - b.p.pid;
    if (ordem === 'cpu') return b.cpu - a.cpu;
    if (ordem === 'mem') return b.p.memMB - a.p.memMB;
    if (ordem === 'usuario') return a.p.usuario.localeCompare(b.p.usuario);
    return a.p.imagem.toLowerCase().localeCompare(b.p.imagem.toLowerCase());
  });
  const th = (c: typeof ordem, nome: string, num = false) => (
    <th scope="col" className={`${num ? 'tm-num' : ''}${ordem === c ? ' ordem' : ''}`}>
      <button type="button" onClick={() => setOrdem(c)}>
        {nome}
      </button>
    </th>
  );
  return (
    <div className="tm-rolagem">
      <table className="tm-tabela tm-det">
        <thead>
          <tr>
            {th('nome', 'Nome')}
            {th('pid', 'PID', true)}
            <th scope="col">Status</th>
            {th('usuario', 'Nome de usuário')}
            {th('cpu', 'CPU', true)}
            {th('mem', 'Memória (conjunto de trabalho privado)', true)}
            <th scope="col">Descrição</th>
          </tr>
        </thead>
        <tbody>
          {ordenada.map(({ p, cpu }) => (
            <tr key={p.pid} className={sel === p.pid ? 'sel' : undefined} onClick={() => setSel(p.pid)} aria-selected={sel === p.pid}>
              <td className="tm-nome">
                <span className={`tm-icone g-${p.grupo}`} aria-hidden="true" />
                {p.imagem}
              </td>
              <td className="tm-num">{p.pid}</td>
              <td>Em execução</td>
              <td className={p.tarefa ? 'tm-destaque' : undefined}>{p.usuario}</td>
              <td className="tm-num" style={{ background: p.pid === 0 ? undefined : calor(cpu, 30) }}>
                {String(Math.round(cpu)).padStart(2, '0')}
              </td>
              <td className="tm-num">{Math.round(p.memMB * 1024).toLocaleString('pt-BR')} K</td>
              <td>{p.descricao}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Servicos({ d }: { d: Dispositivo }) {
  const procs = processosVisiveis(d);
  return (
    <div className="tm-rolagem">
      <table className="tm-tabela">
        <thead>
          <tr>
            <th scope="col">Nome</th>
            <th scope="col" className="tm-num">
              PID
            </th>
            <th scope="col">Descrição</th>
            <th scope="col">Status</th>
          </tr>
        </thead>
        <tbody>
          {d.servidor!.servicos.map((s) => (
            <tr key={s.nome}>
              <td>{s.nome}</td>
              <td className="tm-num">{s.rodando ? (procs.find((p) => p.servico === s.nome)?.pid ?? 1340) : ''}</td>
              <td>{s.exibicao}</td>
              <td className={s.rodando ? undefined : 'tm-parado'}>{s.rodando ? 'Em execução' : 'Parado'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ============ A janela ============ */

type Pergunta = { pid: number; nome: string; tipo: 'confirmar' | 'sistema' | 'negado' };

export function TelaGerenciador({ rede, d, agir }: PropsTela) {
  const [aba, setAbaEstado] = useState<Aba>(() => abertas.get(d.id) ?? 'processos');
  const [ordem, setOrdem] = useState<Coluna>('nome');
  const [sel, setSel] = useState<number | null>(null);
  const [pergunta, setPergunta] = useState<Pergunta | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  if (!d.servidor?.desempenho) return null;
  const u = uso(d);

  const setAba = (a: Aba) => {
    abertas.set(d.id, a);
    setAbaEstado(a);
    setSel(null);
    agir(verGerenciador(rede, d.id, a, a === 'processos' ? ordem : undefined));
  };
  const ordenar = (c: Coluna) => {
    setOrdem(c);
    agir(verGerenciador(rede, d.id, 'processos', c));
  };
  const alvo = sel === null ? undefined : linhasDetalhes(d).find((x) => x.p.pid === sel)?.p;

  const finalizar = (pid: number) => {
    const res = finalizarProcesso(rede, d.id, pid);
    agir(res);
    setSel(null);
    setPergunta(null);
    if (res.erro === 'acesso') setAviso('Acesso negado.');
  };
  const pedirFim = () => {
    if (!alvo) return;
    if (alvo.pid === 0 || alvo.pid === 4 || ['csrss.exe', 'wininit.exe', 'smss.exe', 'services.exe', 'lsass.exe', 'winlogon.exe', 'Registry'].includes(alvo.imagem)) {
      setPergunta({ pid: alvo.pid, nome: alvo.imagem, tipo: 'sistema' });
      return;
    }
    if (alvo.critico) {
      setAviso('Acesso negado.');
      return;
    }
    if (aba === 'detalhes') {
      setPergunta({ pid: alvo.pid, nome: alvo.imagem, tipo: 'confirmar' });
      return;
    }
    finalizar(alvo.pid);
  };

  return (
    <div className="tm" aria-label="Gerenciador de Tarefas">
      <div className="tm-titulo">
        <span className="tm-logo" aria-hidden="true" />
        Gerenciador de Tarefas
        <span className="tm-host">{d.nome}</span>
      </div>
      <div className="tm-menu" aria-hidden="true">
        <span>Arquivo</span>
        <span>Opções</span>
        <span>Exibir</span>
      </div>
      <div className="tm-abas" role="tablist" aria-label="Abas do Gerenciador de Tarefas">
        {ABAS.map(([a, nome]) => (
          <button key={a} type="button" role="tab" aria-selected={aba === a} className={aba === a ? 'ativa' : undefined} onClick={() => setAba(a)}>
            {nome}
          </button>
        ))}
      </div>
      <div className="tm-corpo">
        {aba === 'processos' && <Processos d={d} sel={sel} setSel={setSel} ordem={ordem} ordenar={ordenar} />}
        {aba === 'desempenho' && <Desempenho d={d} />}
        {aba === 'detalhes' && <Detalhes d={d} sel={sel} setSel={setSel} />}
        {aba === 'servicos' && <Servicos d={d} />}
        {pergunta && (
          <div className="tm-dialogo" role="alertdialog" aria-labelledby="tm-perg">
            <div>
              <strong id="tm-perg">Gerenciador de Tarefas</strong>
              {pergunta.tipo === 'confirmar' ? (
                <>
                  <p>Deseja finalizar {pergunta.nome}?</p>
                  <p className="tm-mudo">Se um programa aberto estiver associado a este processo, ele será fechado e você perderá os dados não salvos. Se você finalizar um processo do sistema, isso poderá resultar em instabilidade do sistema. Tem certeza de que deseja continuar?</p>
                  <div className="tm-botoes">
                    <button type="button" className="tm-btn prim" onClick={() => finalizar(pergunta.pid)}>
                      Finalizar processo
                    </button>
                    <button type="button" className="tm-btn" onClick={() => setPergunta(null)}>
                      Cancelar
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p>Deseja finalizar o processo do sistema &apos;{pergunta.nome}&apos;?</p>
                  <p className="tm-mudo">Finalizar este processo fará com que o Windows fique inutilizável ou seja desligado, e você perderá os dados não salvos. (No laboratório, este botão fica bloqueado: num servidor de produção isso derruba todo mundo.)</p>
                  <div className="tm-botoes">
                    <button type="button" className="tm-btn" onClick={() => setPergunta(null)}>
                      Cancelar
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
        {aviso && (
          <div className="tm-dialogo" role="alertdialog" aria-labelledby="tm-aviso">
            <div>
              <strong id="tm-aviso">Não é possível concluir a operação.</strong>
              <p>{aviso}</p>
              <div className="tm-botoes">
                <button type="button" className="tm-btn prim" onClick={() => setAviso(null)}>
                  OK
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
      <div className="tm-rodape">
        <span>
          {aba === 'processos' || aba === 'detalhes' ? (
            <>
              CPU <strong className={u.cpu >= 90 ? 'tm-alto' : undefined}>{u.cpu}%</strong> · Memória <strong className={u.memPct >= 85 ? 'tm-alto' : undefined}>{u.memPct}%</strong> · {u.processos} processos
            </>
          ) : (
            'Abrir o Monitor de Recursos'
          )}
        </span>
        {(aba === 'processos' || aba === 'detalhes') && (
          <button type="button" className="tm-btn" disabled={!alvo} onClick={pedirFim}>
            Finalizar tarefa
          </button>
        )}
      </div>
    </div>
  );
}

/* ============ A página do ERP (o que o usuário vê) ============ */

const NOTAS = [
  ['000.481.233', 'Comercial Exemplo Ltda', '14/12/2026', '12.480,00'],
  ['000.481.232', 'Distribuidora Modelo S.A.', '14/12/2026', '3.215,90'],
  ['000.481.231', 'Mercado Fictício ME', '13/12/2026', '842,15'],
  ['000.481.230', 'Indústria Demonstração Ltda', '13/12/2026', '27.300,00'],
  ['000.481.229', 'Loja de Teste EIRELI', '12/12/2026', '1.150,40'],
];

export function PaginaErp({ rede, dispId, pagina }: { rede: Rede; dispId: string; pagina: object }) {
  const redeRef = useRef(rede);
  redeRef.current = rede;
  const [estado, setEstado] = useState<{ carregando: boolean; tempo: number; banco: boolean; passou: number }>({ carregando: true, tempo: 0, banco: true, passou: 0 });
  useEffect(() => {
    const srv = redeRef.current.dispositivos.find((x) => x.id === dispId)!;
    const banco = !!srv.servidor!.servicos.find((s) => s.nome === srv.servidor!.desempenho!.erp?.banco)?.rodando;
    const tempo = banco ? respostaErp(srv) : 0.3;
    if (tempo < 2 || reduzido()) {
      setEstado({ carregando: false, tempo, banco, passou: tempo });
      return;
    }
    // 38 s de verdade viram ~4,5 s na tela, com o contador correndo
    const real = Math.min(4500, tempo * 120);
    const inicio = performance.now();
    setEstado({ carregando: true, tempo, banco, passou: 0 });
    const t = window.setInterval(() => {
      const f = Math.min(1, (performance.now() - inicio) / real);
      setEstado((e) => ({ ...e, passou: f * tempo, carregando: f < 1 }));
      if (f >= 1) window.clearInterval(t);
    }, 100);
    return () => window.clearInterval(t);
  }, [pagina, dispId]);
  const lento = estado.tempo >= 2;
  return (
    <div className="erp">
      <header className="erp-topo">
        <strong>ERP · Gestão</strong>
        <nav aria-label="Menu do ERP">
          <span className="ativo">Notas fiscais</span>
          <span>Contas a pagar</span>
          <span>Estoque</span>
          <span>Relatórios</span>
        </nav>
        <span className="erp-usuario">joao · Financeiro</span>
      </header>
      {estado.carregando ? (
        <div className="erp-carregando" role="status">
          <span className="erp-roda" aria-hidden="true" />
          <p>Carregando notas fiscais...</p>
          <small>Aguardando resposta do servidor: {fmt(estado.passou)} s</small>
          <div className="erp-barra">
            <span style={{ width: `${(estado.passou / Math.max(estado.tempo, 0.1)) * 92}%` }} />
          </div>
        </div>
      ) : !estado.banco ? (
        <div className="erp-erro" role="alert">
          <strong>Erro ao abrir a tela</strong>
          <p>Não foi possível conectar ao banco de dados ERP no servidor SRV-APP01. O serviço do SQL Server não está respondendo.</p>
          <small>Código: 0x80131904 · Chame o suporte de TI.</small>
        </div>
      ) : (
        <div className="erp-corpo">
          <h4>Notas fiscais emitidas · dezembro/2026</h4>
          <table className="erp-tabela">
            <thead>
              <tr>
                <th scope="col">Número</th>
                <th scope="col">Cliente</th>
                <th scope="col">Emissão</th>
                <th scope="col" className="tm-num">
                  Valor (R$)
                </th>
              </tr>
            </thead>
            <tbody>
              {NOTAS.map((n) => (
                <tr key={n[0]}>
                  {n.map((c, i) => (
                    <td key={i} className={i === 3 ? 'tm-num' : undefined}>
                      {c}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <footer className={`erp-rodape${lento ? ' lento' : ''}`}>
        {estado.carregando ? 'Conectando a 192.168.1.10...' : `Tempo de resposta do servidor: ${fmt(estado.tempo)} s`}
      </footer>
    </div>
  );
}
