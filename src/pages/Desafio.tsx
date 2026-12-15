import { useEffect, useMemo, useRef, useState } from 'react';
import { desafioPorId, desafios, porId } from '../lib/content';
import {
  corrigir,
  embaralhar,
  embaralharDiferente,
  INSTRUCAO,
  NOTA_MINIMA,
  nota,
  QUESTOES_TREINO,
  type Desafio,
  type Questao,
  type Resposta,
} from '../lib/desafios';
import { renderizarLinha, renderizarSimples } from '../lib/markdown';
import { resultados, useStore } from '../lib/storage';
import type { Entrada } from '../lib/types';
import { Conteudo } from '../components/Conteudo';
import { Icone } from '../components/Icone';
import { ItemEntrada } from '../components/Selos';
import { NaoEncontrado } from './NaoEncontrado';
import { aprovado, dataBR, nivelDe, nivelLiberado, proximoDesafio, SeloNivel, type Resultados } from './Desafios';

/** Uma questão pronta para a prova: alternativas já embaralhadas para esta tentativa. */
interface Preparada {
  q: Questao;
  origem: Desafio;
  opcoes: string[];
}

function preparar(q: Questao, origem: Desafio): Preparada {
  switch (q.tipo) {
    case 'escolha':
      return { q, origem, opcoes: embaralhar([q.certa, ...q.erradas]) };
    case 'multipla':
      return { q, origem, opcoes: embaralhar([...q.certas, ...q.erradas]) };
    case 'ordem':
      return { q, origem, opcoes: embaralharDiferente(q.itens) };
    case 'associar':
      return { q, origem, opcoes: embaralhar([...new Set(q.pares.map((p) => p[1]))]) };
    case 'digitar':
      return { q, origem, opcoes: [] };
  }
}

function respostaInicial(p: Preparada): Resposta | undefined {
  switch (p.q.tipo) {
    case 'multipla':
      return [];
    case 'ordem':
      return p.opcoes;
    case 'associar':
      return {};
    case 'digitar':
      return '';
    default:
      return undefined;
  }
}

function respondida(q: Questao, r: Resposta | undefined): boolean {
  if (r === undefined) return false;
  if (q.tipo === 'multipla') return (r as string[]).length > 0;
  if (q.tipo === 'digitar') return (r as string).trim().length > 0;
  if (q.tipo === 'associar') return q.pares.every(([a]) => !!(r as Record<string, string>)[a]);
  return true;
}

const resolver = (ids: string[]) => [...new Set(ids)].map((id) => porId.get(id)).filter((e): e is Entrada => !!e);

/** Enunciado curto para a lista do resultado. */
function resumoPergunta(q: Questao): string {
  const t = q.pergunta
    .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, alvo: string, txt?: string) => txt ?? porId.get(alvo.trim())?.titulo ?? alvo)
    .replace(/[`*_]/g, '')
    .split('\n')
    .find((l) => l.trim())!
    .trim();
  return t.length > 150 ? `${t.slice(0, 147)}…` : t;
}

function montarTreino(r: Resultados): Preparada[] {
  const todas = desafios
    .filter((d) => nivelLiberado(d.nivel, r))
    .flatMap((d) => d.questoes.map((q) => ({ q, d })));
  return embaralhar(todas)
    .slice(0, QUESTOES_TREINO)
    .map(({ q, d }) => preparar(q, d));
}

/* ============ Página ============ */

type Fase = { tipo: 'inicio' } | { tipo: 'prova'; questoes: Preparada[]; tentativa: number } | { tipo: 'fim'; questoes: Preparada[]; acertos: boolean[]; novoNivel?: number };

export function PaginaDesafio({ id }: { id: string }) {
  const r = useStore(resultados);
  const treino = id === 'treino';
  const d = treino ? undefined : desafioPorId.get(id);
  const [fase, setFase] = useState<Fase>({ tipo: 'inicio' });
  const tentativas = useRef(0);

  if (!treino && !d) return <NaoEncontrado id={id} />;

  if (d && !nivelLiberado(d.nivel, r)) {
    return (
      <div className="pagina-desafio">
        <Migalhas titulo={d.titulo} />
        <div className="painel desafio-bloqueado">
          <Icone nome="cadeado" tamanho={28} />
          <h1>{d.titulo}</h1>
          <p>
            Este desafio é do <SeloNivel n={d.nivel} />, que ainda está bloqueado. Passe em todos os desafios dos níveis anteriores
            para destravar.
          </p>
          <a className="botao primario" href="#/d">
            Ver os desafios <Icone nome="direita" tamanho={16} />
          </a>
        </div>
      </div>
    );
  }

  const comecar = () => {
    tentativas.current += 1;
    const questoes = treino ? montarTreino(r) : d!.questoes.map((q) => preparar(q, d!));
    setFase({ tipo: 'prova', questoes, tentativa: tentativas.current });
    window.scrollTo(0, 0);
  };

  const terminar = (questoes: Preparada[], acertos: boolean[]) => {
    let novoNivel: number | undefined;
    if (d) {
      const pct = nota(acertos.filter(Boolean).length, acertos.length);
      const agora = new Date().toISOString();
      const antes = resultados.get();
      const atual = antes[d.id];
      const depois: Resultados = {
        ...antes,
        [d.id]: {
          melhor: Math.max(atual?.melhor ?? 0, pct),
          ultima: pct,
          tentativas: (atual?.tentativas ?? 0) + 1,
          aprovadoEm: atual?.aprovadoEm ?? (pct >= NOTA_MINIMA ? agora : undefined),
          ultimaEm: agora,
        },
      };
      // destravou um nível agora?
      const proximoNivel = desafios.find((x) => x.nivel > d.nivel)?.nivel;
      if (proximoNivel && !nivelLiberado(proximoNivel, antes) && nivelLiberado(proximoNivel, depois)) novoNivel = proximoNivel;
      resultados.set(depois);
    }
    setFase({ tipo: 'fim', questoes, acertos, novoNivel });
    window.scrollTo(0, 0);
  };

  const titulo = treino ? 'Treino rápido' : d!.titulo;

  return (
    <div className="pagina-desafio" style={{ '--n': nivelDe(d?.nivel ?? 1).cor } as React.CSSProperties}>
      <Migalhas titulo={titulo} />
      {fase.tipo === 'inicio' && <Inicio d={d} comecar={comecar} />}
      {fase.tipo === 'prova' && (
        <Prova key={fase.tentativa} titulo={titulo} questoes={fase.questoes} treino={treino} aoTerminar={(a) => terminar(fase.questoes, a)} />
      )}
      {fase.tipo === 'fim' && (
        <ResultadoFinal d={d} questoes={fase.questoes} acertos={fase.acertos} novoNivel={fase.novoNivel} repetir={comecar} />
      )}
    </div>
  );
}

function Migalhas({ titulo }: { titulo: string }) {
  return (
    <nav className="migalhas" aria-label="Caminho">
      <a href="#/d">Desafios</a> <span>/</span> <span>{titulo}</span>
    </nav>
  );
}

/* ============ Antes de começar ============ */

function Inicio({ d, comecar }: { d?: Desafio; comecar: () => void }) {
  const r = useStore(resultados);
  const botao = useRef<HTMLButtonElement>(null);
  useEffect(() => botao.current?.focus(), []);

  if (!d) {
    const niveis = [...new Set(desafios.filter((x) => nivelLiberado(x.nivel, r)).map((x) => x.nivel))];
    return (
      <div className="painel desafio-inicio">
        <div className="selos">
          <span className="selo selo-nivel">
            <Icone nome="raio" tamanho={12} /> Treino
          </span>
        </div>
        <h1>Treino rápido</h1>
        <p className="lead">
          {QUESTOES_TREINO} questões sorteadas de todos os desafios dos níveis que você já destravou (
          {niveis.map((n) => nivelDe(n).nome).join(', ')}). Cada vez sai uma prova diferente. O treino não conta para destravar
          níveis: é para manter o que você aprendeu fresco.
        </p>
        <div className="desafio-inicio-acoes">
          <button ref={botao} type="button" className="botao primario grande" onClick={comecar}>
            Começar o treino <Icone nome="direita" tamanho={16} />
          </button>
        </div>
      </div>
    );
  }

  const res = r[d.id];
  const cobre = resolver(d.relacionados);
  const intro = d.intro ? renderizarSimples(d.intro) : '';

  return (
    <div className="painel desafio-inicio">
      <div className="selos">
        <SeloNivel n={d.nivel} />
        {res?.aprovadoEm && (
          <span className="selo selo-aprovado">
            <Icone nome="check" tamanho={12} /> Aprovado em {dataBR(res.aprovadoEm)}
          </span>
        )}
      </div>
      <h1>{d.titulo}</h1>
      {d.resumo && <p className="lead">{d.resumo}</p>}
      {intro && <Conteudo html={intro} chave={`desafio:${d.id}#intro`} />}

      <dl className="desafio-numeros">
        <div>
          <dt>Questões</dt>
          <dd>{d.questoes.length}</dd>
        </div>
        <div>
          <dt>Para passar</dt>
          <dd>{NOTA_MINIMA}%</dd>
        </div>
        {res && (
          <div>
            <dt>Sua melhor nota</dt>
            <dd>{res.melhor}%</dd>
          </div>
        )}
      </dl>

      {cobre.length > 0 && (
        <div className="desafio-cobre">
          <h3>O que cai</h3>
          <div className="tags">
            {cobre.map((e) => (
              <a key={e.id} className="tag" href={`#/t/${e.id}`}>
                {e.titulo}
              </a>
            ))}
          </div>
        </div>
      )}

      <div className="desafio-inicio-acoes">
        <button ref={botao} type="button" className="botao primario grande" onClick={comecar}>
          {res ? 'Fazer de novo' : 'Começar'} <Icone nome="direita" tamanho={16} />
        </button>
        <span className="dica-teclado">
          Atalhos: números escolhem a alternativa, <kbd>Enter</kbd> confirma e avança.
        </span>
      </div>
    </div>
  );
}

/* ============ A prova ============ */

function Prova({
  titulo,
  questoes,
  treino,
  aoTerminar,
}: {
  titulo: string;
  questoes: Preparada[];
  treino: boolean;
  aoTerminar: (acertos: boolean[]) => void;
}) {
  const [i, setI] = useState(0);
  const p = questoes[i];
  const [resposta, setResposta] = useState<Resposta | undefined>(() => respostaInicial(questoes[0]));
  const [confirmada, setConfirmada] = useState(false);
  const [acertos, setAcertos] = useState<boolean[]>([]);
  const cartao = useRef<HTMLDivElement>(null);
  const proximaRef = useRef<HTMLButtonElement>(null);
  const campo = useRef<HTMLInputElement>(null);

  const pode = respondida(p.q, resposta);
  const certo = confirmada && acertos[i];
  const ultima = i === questoes.length - 1;

  const confirmar = () => {
    if (confirmada || !pode) return;
    setConfirmada(true);
    setAcertos((a) => [...a, corrigir(p.q, resposta)]);
  };

  const proxima = () => {
    if (!confirmada) return;
    if (ultima) {
      aoTerminar(acertos);
      return;
    }
    const n = questoes[i + 1];
    setI(i + 1);
    setResposta(respostaInicial(n));
    setConfirmada(false);
  };

  const avancar = () => (confirmada ? proxima() : confirmar());

  // depois de confirmar, o foco vai para "Próxima" (Enter avança)
  useEffect(() => {
    if (confirmada) proximaRef.current?.focus({ preventScroll: true });
  }, [confirmada]);

  // questão nova: volta o cartão para a tela e foca o campo de texto, se houver
  useEffect(() => {
    const el = cartao.current;
    if (el && el.getBoundingClientRect().top < 60) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    campo.current?.focus({ preventScroll: true });
  }, [i]);

  // atalhos: 1-9 escolhem, Enter confirma/avança
  useEffect(() => {
    const aoTeclar = (ev: KeyboardEvent) => {
      const alvo = ev.target as HTMLElement;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(alvo.tagName)) return;
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      if (ev.key === 'Enter') {
        // em botões e links o próprio navegador (ou a alternativa) já trata o Enter
        if (alvo.tagName === 'BUTTON' || alvo.tagName === 'A') return;
        ev.preventDefault();
        avancar();
        return;
      }
      const n = Number(ev.key);
      if (!confirmada && n >= 1 && n <= p.opcoes.length && (p.q.tipo === 'escolha' || p.q.tipo === 'multipla')) {
        ev.preventDefault();
        escolherOpcao(p.opcoes[n - 1]);
      }
    };
    window.addEventListener('keydown', aoTeclar);
    return () => window.removeEventListener('keydown', aoTeclar);
  });

  function escolherOpcao(op: string) {
    if (confirmada) return;
    if (p.q.tipo === 'escolha') setResposta(op);
    else if (p.q.tipo === 'multipla') {
      setResposta((r) => {
        const atual = (r as string[] | undefined) ?? [];
        return atual.includes(op) ? atual.filter((x) => x !== op) : [...atual, op];
      });
    }
  }

  // Enter em cima de uma alternativa confirma (em vez de desmarcar); Espaço marca
  const aoTeclarOpcao = (ev: React.KeyboardEvent) => {
    if (ev.key === 'Enter') {
      ev.preventDefault();
      avancar();
    }
  };

  const pergunta = useMemo(() => {
    const md = p.q.saida ? `${p.q.pergunta}\n\n\`\`\`\`${p.q.linguagem || 'texto'}\n${p.q.saida}\n\`\`\`\`` : p.q.pergunta;
    return renderizarSimples(md);
  }, [p]);
  const explicacao = useMemo(() => renderizarSimples(p.q.explicacao), [p]);
  const revisar = resolver(p.q.revisar);
  const corretas = p.q.tipo === 'escolha' ? [p.q.certa] : p.q.tipo === 'multipla' ? p.q.certas : [];
  const acertosAteAqui = acertos.filter(Boolean).length;

  // links dentro da prova abrem em outra aba, para não perder o andamento
  const abrirFora = (ev: React.MouseEvent) => {
    const a = (ev.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#/"]');
    if (!a || a.target === '_blank') return;
    ev.preventDefault();
    window.open(a.href, '_blank', 'noopener');
  };

  return (
    <div className="prova" ref={cartao} onClickCapture={abrirFora}>
      <div className="prova-topo">
        <span className="prova-titulo">{titulo}</span>
        <span className="prova-conta">
          Questão {i + 1} de {questoes.length}
          {acertos.length > 0 && <> · {acertosAteAqui} certa{acertosAteAqui === 1 ? '' : 's'}</>}
        </span>
      </div>
      <ol className="prova-pontos" aria-hidden="true">
        {questoes.map((_, k) => (
          <li key={k} className={k < acertos.length ? (acertos[k] ? 'certo' : 'errado') : k === i ? 'atual' : ''} />
        ))}
      </ol>

      <div className="painel prova-cartao">
        <div className="prova-instrucao">
          <span>{INSTRUCAO[p.q.tipo]}</span>
          {treino && <SeloNivel n={p.origem.nivel} />}
        </div>
        <Conteudo html={pergunta} chave={`prova:${p.origem.id}:${i}`} />

        <form
          className="prova-resposta"
          onSubmit={(ev) => {
            ev.preventDefault();
            avancar();
          }}
        >
          {(p.q.tipo === 'escolha' || p.q.tipo === 'multipla') && (
            <div className="opcoes" role={p.q.tipo === 'escolha' ? 'radiogroup' : 'group'}>
              {p.opcoes.map((op, k) => {
                const marcada = p.q.tipo === 'escolha' ? resposta === op : ((resposta as string[]) ?? []).includes(op);
                const correta = corretas.includes(op);
                let estado = marcada ? 'marcada' : '';
                if (confirmada) estado = correta ? (marcada ? 'certa' : 'faltou') : marcada ? 'errada' : 'apagada';
                return (
                  <button
                    key={op}
                    type="button"
                    className={`opcao ${p.q.tipo} ${estado}`}
                    role={p.q.tipo === 'escolha' ? 'radio' : 'checkbox'}
                    aria-checked={marcada}
                    disabled={confirmada}
                    onClick={() => escolherOpcao(op)}
                    onKeyDown={aoTeclarOpcao}
                  >
                    <span className="opcao-tecla">{k + 1}</span>
                    <span className="opcao-texto" dangerouslySetInnerHTML={{ __html: renderizarLinha(op) }} />
                    {confirmada && correta && (
                      <span className="opcao-selo">{marcada ? 'Certa' : p.q.tipo === 'escolha' ? 'Resposta certa' : 'Faltou marcar'}</span>
                    )}
                    {confirmada && !correta && marcada && <span className="opcao-selo">Errada</span>}
                  </button>
                );
              })}
            </div>
          )}

          {p.q.tipo === 'ordem' && (
            <Ordem
              itens={resposta as string[]}
              certos={p.q.itens}
              confirmada={confirmada}
              mudar={(nova) => setResposta(nova)}
            />
          )}

          {p.q.tipo === 'associar' && (
            <div className="associar">
              {p.q.pares.map(([a, b]) => {
                const mapa = resposta as Record<string, string>;
                const escolhido = mapa[a] ?? '';
                const ok = confirmada && escolhido === b;
                return (
                  <label key={a} className={`associar-linha${confirmada ? (ok ? ' certa' : ' errada') : ''}`}>
                    <span className="associar-esq" dangerouslySetInnerHTML={{ __html: renderizarLinha(a) }} />
                    <select
                      value={escolhido}
                      disabled={confirmada}
                      onChange={(ev) => {
                        const valor = ev.target.value;
                        setResposta((r) => ({ ...(r as Record<string, string>), [a]: valor }));
                      }}
                    >
                      <option value="">Escolha…</option>
                      {p.opcoes.map((op) => (
                        <option key={op} value={op}>
                          {op.replace(/`/g, '')}
                        </option>
                      ))}
                    </select>
                    {confirmada && (
                      <span className="associar-marca">
                        {ok ? <Icone nome="check" tamanho={16} /> : <span>Certo: <span dangerouslySetInnerHTML={{ __html: renderizarLinha(b) }} /></span>}
                      </span>
                    )}
                  </label>
                );
              })}
            </div>
          )}

          {p.q.tipo === 'digitar' && (
            <div className={`digitar${confirmada ? (certo ? ' certa' : ' errada') : ''}`}>
              <input
                ref={campo}
                type="text"
                value={resposta as string}
                readOnly={confirmada}
                onChange={(ev) => setResposta(ev.target.value)}
                placeholder={p.q.dica ?? 'Sua resposta'}
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                aria-label="Sua resposta"
              />
              {confirmada && !certo && (
                <p className="digitar-esperada">
                  Resposta esperada: <code>{p.q.respostas[0]}</code>
                  {p.q.respostas.length > 1 && (
                    <>
                      {' '}
                      · também vale:{' '}
                      {p.q.respostas.slice(1).map((x, k) => (
                        <span key={x}>
                          {k > 0 && ', '}
                          <code>{x}</code>
                        </span>
                      ))}
                    </>
                  )}
                </p>
              )}
            </div>
          )}

          {!confirmada && (
            <div className="prova-acoes">
              <button type="submit" className="botao primario grande" disabled={!pode}>
                Confirmar resposta
              </button>
            </div>
          )}
        </form>

        {confirmada && (
          <div className={`feedback ${certo ? 'certo' : 'errado'}`} role="status">
            <div className="feedback-titulo">
              <Icone nome={certo ? 'check' : 'fechar'} tamanho={18} />
              {certo ? 'Certo!' : 'Não foi dessa vez'}
            </div>
            <Conteudo html={explicacao} chave={`prova:${p.origem.id}:${i}:exp`} />
            {revisar.length > 0 && (
              <div className="feedback-revisar">
                <span>Para revisar:</span>
                {revisar.map((e) => (
                  <a key={e.id} className="tag" href={`#/t/${e.id}`} target="_blank" rel="noopener noreferrer" title="Abre em outra aba">
                    {e.titulo}
                  </a>
                ))}
              </div>
            )}
            <div className="prova-acoes">
              <button ref={proximaRef} type="button" className="botao primario grande" onClick={proxima}>
                {ultima ? 'Ver resultado' : 'Próxima questão'} <Icone nome="direita" tamanho={16} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Ordem({
  itens,
  certos,
  confirmada,
  mudar,
}: {
  itens: string[];
  certos: string[];
  confirmada: boolean;
  mudar: (nova: string[]) => void;
}) {
  const mover = (de: number, para: number) => {
    if (para < 0 || para >= itens.length) return;
    const nova = [...itens];
    [nova[de], nova[para]] = [nova[para], nova[de]];
    mudar(nova);
  };
  const tudoCerto = confirmada && itens.every((x, k) => certos[k] === x);
  return (
    <>
      <ol className="ordem">
        {itens.map((item, k) => {
          const ok = certos[k] === item;
          return (
            <li key={item} className={`ordem-item${confirmada ? (ok ? ' certa' : ' errada') : ''}`}>
              <span className="ordem-num">{k + 1}</span>
              <span className="ordem-texto" dangerouslySetInnerHTML={{ __html: renderizarLinha(item) }} />
              {confirmada ? (
                !ok && <span className="ordem-dica">vai na posição {certos.indexOf(item) + 1}</span>
              ) : (
                <span className="ordem-botoes">
                  <button type="button" className="botao-icone" onClick={() => mover(k, k - 1)} disabled={k === 0} aria-label="Subir">
                    <Icone nome="cima" tamanho={16} />
                  </button>
                  <button
                    type="button"
                    className="botao-icone"
                    onClick={() => mover(k, k + 1)}
                    disabled={k === itens.length - 1}
                    aria-label="Descer"
                  >
                    <Icone nome="baixo" tamanho={16} />
                  </button>
                </span>
              )}
            </li>
          );
        })}
      </ol>
      {confirmada && !tudoCerto && (
        <div className="ordem-certa">
          <strong>Ordem certa:</strong>
          <ol>
            {certos.map((x) => (
              <li key={x} dangerouslySetInnerHTML={{ __html: renderizarLinha(x) }} />
            ))}
          </ol>
        </div>
      )}
    </>
  );
}

/* ============ Resultado ============ */

function ResultadoFinal({
  d,
  questoes,
  acertos,
  novoNivel,
  repetir,
}: {
  d?: Desafio;
  questoes: Preparada[];
  acertos: boolean[];
  novoNivel?: number;
  repetir: () => void;
}) {
  const r = useStore(resultados);
  const certas = acertos.filter(Boolean).length;
  const pct = nota(certas, acertos.length);
  const passou = pct >= NOTA_MINIMA;
  const erradas = questoes.filter((_, k) => !acertos[k]);
  const revisar = resolver(erradas.flatMap((p) => p.q.revisar));
  const proximo = proximoDesafio(r, d && aprovado(r, d.id) ? d.id : undefined);
  const res = d ? r[d.id] : undefined;
  const botao = useRef<HTMLAnchorElement & HTMLButtonElement>(null);
  useEffect(() => botao.current?.focus({ preventScroll: true }), []);

  const mensagem = !d
    ? pct === 100
      ? 'Gabaritou o treino.'
      : pct >= NOTA_MINIMA
        ? 'Bom treino. Revise o que errou e tente outro sorteio.'
        : 'Vale revisar os assuntos abaixo e treinar de novo.'
    : passou
      ? pct === 100
        ? 'Gabaritou! Desafio aprovado.'
        : 'Desafio aprovado.'
      : pct >= 50
        ? `Faltou pouco: precisa de ${NOTA_MINIMA}% para passar. Revise os assuntos abaixo e tente de novo.`
        : `Ainda não foi desta vez. Estude os assuntos abaixo e volte: precisa de ${NOTA_MINIMA}% para passar.`;

  return (
    <div className="resultado">
      <div className={`painel resultado-topo ${passou ? 'passou' : 'nao-passou'}`}>
        <div className="nota-anel" style={{ '--pct': pct } as React.CSSProperties}>
          <span>{pct}%</span>
        </div>
        <div className="resultado-texto">
          <span className="painel-nivel-rotulo">{d ? d.titulo : 'Treino rápido'}</span>
          <h1>{mensagem}</h1>
          <p>
            {certas} de {acertos.length} questões certas.
            {res && (
              <>
                {' '}
                Melhor nota: {res.melhor}% · {res.tentativas} tentativa{res.tentativas > 1 ? 's' : ''}
                {res.aprovadoEm && <> · aprovado em {dataBR(res.aprovadoEm)}</>}.
              </>
            )}
          </p>
          <div className="resultado-acoes">
            {passou && proximo ? (
              <>
                <a ref={botao} className="botao primario grande" href={`#/d/${proximo.id}`}>
                  Próximo: {proximo.titulo} <Icone nome="direita" tamanho={16} />
                </a>
                <button type="button" className="botao grande" onClick={repetir}>
                  {d ? 'Fazer de novo' : 'Outro treino'}
                </button>
              </>
            ) : (
              <button ref={botao} type="button" className="botao primario grande" onClick={repetir}>
                {d ? 'Tentar de novo' : 'Outro treino'}
              </button>
            )}
            <a className="botao grande" href="#/d">
              Ver todos os desafios
            </a>
          </div>
        </div>
      </div>

      {novoNivel && (
        <div className="nivel-novo" style={{ '--n': nivelDe(novoNivel).cor } as React.CSSProperties}>
          <Icone nome="trofeu" tamanho={22} />
          <div>
            <strong>
              Nível {novoNivel} · {nivelDe(novoNivel).nome} destravado!
            </strong>
            <span>{nivelDe(novoNivel).descricao}</span>
          </div>
        </div>
      )}

      <div className="duas-colunas">
        <section className="painel">
          <h2>Questões</h2>
          <ol className="lista-questoes">
            {questoes.map((p, k) => (
              <li key={k} className={acertos[k] ? 'certo' : 'errado'}>
                <Icone nome={acertos[k] ? 'check' : 'fechar'} tamanho={15} />
                <span>{resumoPergunta(p.q)}</span>
              </li>
            ))}
          </ol>
        </section>
        <section className="painel">
          <h2>O que revisar</h2>
          {revisar.length ? (
            <div className="lista compacta">
              {revisar.map((e) => (
                <ItemEntrada key={e.id} e={e} />
              ))}
            </div>
          ) : (
            <p className="vazio">Nada: você acertou todas.</p>
          )}
        </section>
      </div>
    </div>
  );
}
