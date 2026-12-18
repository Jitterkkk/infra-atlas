import { useEffect, useMemo, useRef, useState } from 'react';
import type { Cena as DadosCena, Equipamento, TipoEquipamento } from '../lib/visuais';

/*
 * Cena animada: desenha a rede (equipamentos em grade, cabos e áreas) e, a cada
 * passo, mostra o pacote andando de um equipamento para o outro, o que vai dentro
 * dele e as tabelas que os equipamentos vão aprendendo.
 */

const CW = 164; // largura de cada coluna da grade
const CH = 140; // altura de cada linha da grade
const PAD = 18;
const IY = 48; // centro do ícone dentro da célula
const R = 25; // raio do círculo do equipamento
const SALTO_MS = 950; // tempo de cada salto do pacote

export const GRUPO: Record<TipoEquipamento, string> = {
  pc: 'host',
  notebook: 'host',
  celular: 'host',
  impressora: 'host',
  camera: 'host',
  telefone: 'host',
  pessoa: 'host',
  switch: 'rede',
  roteador: 'rede',
  ap: 'rede',
  firewall: 'seg',
  servidor: 'srv',
  vm: 'srv',
  monitor: 'mon',
  internet: 'web',
  nuvem: 'web',
  nobreak: 'ener',
  disco: 'srv',
  energia: 'ener',
  modem: 'rede',
  email: 'host',
  patch: 'rede',
};

export const ICONES: Record<TipoEquipamento, React.ReactNode> = {
  pc: (
    <>
      <rect x="2" y="3" width="20" height="14" rx="2" />
      <path d="M8 21h8M12 17v4" />
    </>
  ),
  notebook: (
    <>
      <rect x="4" y="4.5" width="16" height="11" rx="1.5" />
      <path d="M2 19.5h20" />
    </>
  ),
  celular: (
    <>
      <rect x="6.5" y="2" width="11" height="20" rx="2.2" />
      <path d="M11 18h2" />
    </>
  ),
  impressora: (
    <>
      <path d="M6 9V3h12v6" />
      <rect x="2.5" y="9" width="19" height="8" rx="2" />
      <path d="M6.5 14h11v7h-11z" />
    </>
  ),
  camera: (
    <>
      <rect x="2" y="6" width="14" height="11" rx="2" />
      <path d="m16 10.5 6-3.5v10l-6-3.5" />
    </>
  ),
  telefone: (
    <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z" />
  ),
  pessoa: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </>
  ),
  switch: (
    <>
      <rect x="2" y="7.5" width="20" height="9" rx="1.8" />
      <path d="M6 12h.01M9.3 12h.01M12.6 12h.01M15.9 12h.01M18.6 12h.01" strokeWidth="2.6" />
    </>
  ),
  roteador: (
    <>
      <rect x="2" y="14" width="20" height="7" rx="1.8" />
      <path d="M6 17.5h.01M9.5 17.5h.01" strokeWidth="2.6" />
      <path d="M15 14V9.5M17.8 7.2a4 4 0 0 0-5.6 0M20.6 4.4a8 8 0 0 0-11.2 0" />
    </>
  ),
  ap: (
    <>
      <path d="M2 8.8a15 15 0 0 1 20 0M5 12.4a10 10 0 0 1 14 0M8.5 15.9a5 5 0 0 1 7 0" />
      <path d="M12 19.5h.01" strokeWidth="3" />
    </>
  ),
  firewall: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="1" />
      <path d="M3 9.3h18M3 14.7h18M9 4v5.3M15 4v5.3M6 9.3v5.4M12 9.3v5.4M18 9.3v5.4M9 14.7V20M15 14.7V20" />
    </>
  ),
  servidor: (
    <>
      <rect x="3" y="3" width="18" height="7.5" rx="1.6" />
      <rect x="3" y="13.5" width="18" height="7.5" rx="1.6" />
      <path d="M7 6.8h.01M7 17.2h.01" strokeWidth="2.6" />
    </>
  ),
  vm: (
    <>
      <path d="M12 2.5 3.5 7v10l8.5 4.5 8.5-4.5V7z" />
      <path d="M3.5 7 12 11.5 20.5 7M12 11.5v10" />
    </>
  ),
  monitor: <path d="M22 12h-4l-3 8L9 4l-3 8H2" />,
  internet: (
    <>
      <circle cx="12" cy="12" r="9.5" />
      <path d="M2.5 12h19M12 2.5a14 14 0 0 1 0 19M12 2.5a14 14 0 0 0 0 19" />
    </>
  ),
  nuvem: <path d="M17.5 19H9a7 7 0 1 1 6.7-9h1.8a4.5 4.5 0 1 1 0 9z" />,
  nobreak: (
    <>
      <rect x="5" y="2.5" width="14" height="19" rx="2" />
      <path d="m12.8 6.5-3 5h4.4l-3 5" />
    </>
  ),
  disco: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2.2" />
      <circle cx="12" cy="11.2" r="3.4" />
      <path d="M7 16.2h.01M17 16.2h-4" strokeWidth="2.2" />
    </>
  ),
  energia: <path d="M13 2 4.5 13.5H12L11 22l8.5-11.5H12z" />,
  modem: (
    <>
      <rect x="2" y="12" width="20" height="8" rx="1.8" />
      <path d="M6 16h.01M9.5 16h.01M13 16h.01" strokeWidth="2.6" />
      <path d="M17 12V5" />
    </>
  ),
  email: (
    <>
      <rect x="2.5" y="5" width="19" height="14" rx="2" />
      <path d="m3 6.5 9 6.5 9-6.5" />
    </>
  ),
  patch: (
    <>
      <rect x="2" y="7" width="20" height="10" rx="1.2" />
      <path d="M5 10.5h2.4v3H5zM9.2 10.5h2.4v3H9.2zM13.4 10.5h2.4v3h-2.4zM17.6 10.5H20v3h-2.4z" />
    </>
  ),
};

const COR_AREA: Record<string, string> = {
  azul: '#3b82f6',
  verde: '#16a34a',
  laranja: '#f59e0b',
  roxo: '#8b5cf6',
  vermelho: '#ef4444',
  ciano: '#06b6d4',
  cinza: '#64748b',
};

interface Ponto {
  x: number;
  y: number;
}

const centro = (e: Equipamento): Ponto => ({ x: PAD + e.x * CW + CW / 2, y: PAD + e.y * CH + IY });

/**
 * Afasta o começo e o fim da rota do centro do ícone, para o pacote não nascer "dentro" dele.
 * Chegando por baixo, o pacote para depois do nome e das linhas do destino (textoFim), e não em cima deles.
 */
function aparar(pts: Ponto[], textoFim: number): Ponto[] {
  const mover = (a: Ponto, b: Ponto, dist: number): Ponto => {
    const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return { x: a.x + ((b.x - a.x) * dist) / d, y: a.y + ((b.y - a.y) * dist) / d };
  };
  const out = [...pts];
  const ini = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
  out[0] = mover(pts[0], pts[1], Math.min(R + 8, ini / 2));
  const fim = pts[pts.length - 1];
  const ant = pts[pts.length - 2];
  const d = Math.hypot(ant.x - fim.x, ant.y - fim.y) || 1;
  const sobe = (ant.y - fim.y) / d; // > 0: o pacote vem de baixo
  const dist = sobe > 0.5 ? Math.min(Math.max(R + 8, (textoFim + 15) / sobe), d - R - 8) : Math.min(R + 8, d / 2);
  out[out.length - 1] = mover(fim, ant, dist);
  return out;
}

/** Posição depois de "h" saltos (com uma pausa suave em cada equipamento do caminho). */
function posicao(pts: Ponto[], h: number): Ponto {
  const n = pts.length - 1;
  if (h >= n) return pts[n];
  const i = Math.floor(h);
  const f = h - i;
  const k = f * f * (3 - 2 * f);
  return { x: pts[i].x + (pts[i + 1].x - pts[i].x) * k, y: pts[i].y + (pts[i + 1].y - pts[i].y) * k };
}

const reduzirMovimento = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const semTags = (html?: string) => (html ?? '').replace(/<[^>]+>/g, '');

export function Cena({ dados }: { dados: DadosCena }) {
  const { equipamentos, cabos, areas, tabelas, passos } = dados;
  const [i, setI] = useState(0);
  const [saltos, setSaltos] = useState(Infinity);
  const [rodada, setRodada] = useState(0);
  const [tocando, setTocando] = useState(false);
  const animar = useRef(false);

  const porId = useMemo(() => new Map(equipamentos.map((e) => [e.id, e])), [equipamentos]);
  const passo = passos[i];
  const maxSaltos = Math.max(0, ...passo.rotas.map((r) => r.length - 1));
  const animando = saltos < maxSaltos;
  const ultimo = passos.length - 1;

  // anima o pacote do passo atual
  useEffect(() => {
    if (!animar.current || !passo.rotas.length || reduzirMovimento()) {
      setSaltos(Infinity);
      return;
    }
    let inicio: number | undefined;
    let raf = 0;
    const quadro = (t: number) => {
      inicio ??= t;
      const h = (t - inicio) / SALTO_MS;
      if (h >= maxSaltos) {
        setSaltos(Infinity);
        return;
      }
      setSaltos(h);
      raf = requestAnimationFrame(quadro);
    };
    setSaltos(0);
    raf = requestAnimationFrame(quadro);
    return () => cancelAnimationFrame(raf);
  }, [i, rodada]);

  // modo "tocar tudo": espera dar tempo de ler e avança sozinho
  useEffect(() => {
    if (!tocando || animando) return;
    if (i >= ultimo) {
      setTocando(false);
      return;
    }
    const t = window.setTimeout(() => ir(i + 1), 2200 + Math.min(5500, passo.texto.length * 30));
    return () => window.clearTimeout(t);
  }, [tocando, animando, i]);

  function ir(n: number) {
    animar.current = true;
    setI(Math.max(0, Math.min(ultimo, n)));
  }
  function navegar(n: number) {
    setTocando(false);
    ir(n);
  }
  function repetir() {
    animar.current = true;
    setRodada((r) => r + 1);
  }
  function tocar() {
    if (tocando) {
      setTocando(false);
      return;
    }
    setTocando(true);
    ir(i >= ultimo ? 0 : i + 1);
  }

  // o que cada equipamento mostra embaixo do nome (pode mudar ao longo dos passos)
  const linhas = useMemo(() => {
    const m = new Map(equipamentos.map((e) => [e.id, { linhas: e.linhas, novo: false }]));
    passos.slice(0, i + 1).forEach((p, k) => {
      for (const [id, l] of Object.entries(p.atualiza)) m.set(id, { linhas: l, novo: k === i });
    });
    return m;
  }, [equipamentos, passos, i]);

  // tabelas que os equipamentos vão aprendendo (linha com a mesma 1ª coluna é substituída)
  const estadoTabelas = useMemo(
    () =>
      tabelas.map((t) => {
        const ls = t.linhas.map((l) => ({ l, novo: false }));
        passos.slice(0, i + 1).forEach((p, k) => {
          for (const l of p.tabelas[t.id] ?? []) {
            const j = ls.findIndex((x) => x.l[0] === l[0]);
            const item = { l, novo: k === i };
            if (j >= 0) ls[j] = item;
            else ls.push(item);
          }
        });
        return { ...t, ls };
      }),
    [tabelas, passos, i],
  );

  const maxX = Math.max(...equipamentos.map((e) => e.x));
  const maxY = Math.max(...equipamentos.map((e) => e.y));
  const W = PAD * 2 + (maxX + 1) * CW;
  const H = PAD * 2 + (maxY + 1) * CH - 14;

  const caboAtivo = new Set<string>();
  for (const r of passo.rotas) {
    for (let k = 1; k < r.length; k++) {
      caboAtivo.add(`${r[k - 1]}|${r[k]}`);
      caboAtivo.add(`${r[k]}|${r[k - 1]}`);
    }
  }
  const destaque = new Set(passo.destaque);

  const pacotes = passo.rotas.map((r) => {
    const nLinhas = linhas.get(r[r.length - 1])?.linhas.length ?? 0;
    const textoFim = nLinhas ? R + 39 + (nLinhas - 1) * 15 : R + 23; // onde termina o texto embaixo do ícone
    const pts = aparar(
      r.map((id) => centro(porId.get(id)!)),
      textoFim,
    );
    const n = r.length - 1;
    const h = saltos === Infinity ? n : Math.min(saltos, n);
    return { pos: posicao(pts, h), chegou: h >= n };
  });
  const largura = passo.rotulo ? passo.rotulo.length * 7.3 + 20 : 16;
  // o pacote parado no fim da rota fica em cima do último cabo: esconde o rótulo dele para não embolar
  const caboSobPacote = new Set<string>();
  passo.rotas.forEach((r, k) => {
    if (!pacotes[k].chegou || r.length < 2) return;
    const [x, y] = [r[r.length - 2], r[r.length - 1]];
    caboSobPacote.add(`${x}|${y}`);
    caboSobPacote.add(`${y}|${x}`);
  });

  return (
    <div
      className="cena"
      tabIndex={0}
      onKeyDown={(ev) => {
        if (ev.key === 'ArrowRight') {
          ev.preventDefault();
          navegar(i + 1);
        } else if (ev.key === 'ArrowLeft') {
          ev.preventDefault();
          navegar(i - 1);
        }
      }}
    >
      <div className="cena-topo">
        <span className="cena-selo">Exemplo visual</span>
        {dados.titulo && <strong className="cena-titulo" dangerouslySetInnerHTML={{ __html: dados.titulo }} />}
      </div>

      <div className="cena-palco">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          style={{ minWidth: W * 0.62, maxWidth: W * 1.15 }}
          role="img"
          aria-label={semTags(dados.titulo) || 'Cena animada'}
        >
          {areas.map((a, k) => {
            const eqs = a.itens.map((id) => porId.get(id)!);
            const x1 = PAD + Math.min(...eqs.map((e) => e.x)) * CW + 5;
            const x2 = PAD + (Math.max(...eqs.map((e) => e.x)) + 1) * CW - 5;
            const y1 = PAD + Math.min(...eqs.map((e) => e.y)) * CH - 8;
            const y2 = PAD + (Math.max(...eqs.map((e) => e.y)) + 1) * CH - 18;
            const cor = COR_AREA[a.cor];
            return (
              <g key={k} className="cena-area">
                <rect x={x1} y={y1} width={x2 - x1} height={y2 - y1} rx={12} fill={cor} fillOpacity={0.06} stroke={cor} strokeOpacity={0.45} />
                <text x={x1 + 10} y={y1 + 15} fill={cor}>
                  {a.nome}
                </text>
              </g>
            );
          })}

          {cabos.map((c, k) => {
            const a = centro(porId.get(c.a)!);
            const b = centro(porId.get(c.b)!);
            const ativo = caboAtivo.has(`${c.a}|${c.b}`);
            return (
              <g key={k}>
                <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} className={`cabo cabo-${c.estilo}${ativo ? ' ativo' : ''}`} />
                {c.rotulo && (
                  <text
                    x={(a.x + b.x) / 2}
                    y={(a.y + b.y) / 2 - 7}
                    className={`cabo-rotulo${caboSobPacote.has(`${c.a}|${c.b}`) ? ' sob-pacote' : ''}`}
                  >
                    {c.rotulo}
                  </text>
                )}
              </g>
            );
          })}

          {equipamentos.map((e) => {
            const c = centro(e);
            const info = linhas.get(e.id)!;
            const ativo = destaque.has(e.id);
            return (
              <g key={e.id} className={`eq eq-${GRUPO[e.tipo]}${ativo ? ' ativo' : ''}`} transform={`translate(${c.x} ${c.y})`}>
                {ativo && <circle r={R + 6} className="eq-halo" />}
                <circle r={R} className="eq-fundo" />
                <g className="eq-icone" transform="translate(-12 -12)">
                  {ICONES[e.tipo]}
                </g>
                <text y={R + 19} className="eq-nome">
                  {e.nome}
                </text>
                {info.linhas.map((l, k) => (
                  <text key={k} y={R + 35 + k * 15} className={`eq-linha${info.novo ? ' novo' : ''}`}>
                    {l}
                  </text>
                ))}
              </g>
            );
          })}

          {pacotes.map((p, k) => (
            <g key={`${i}-${rodada}-${k}`} className={`pacote pacote-${passo.tipo}`} transform={`translate(${p.pos.x} ${p.pos.y})`}>
              {passo.rotulo ? (
                <>
                  <rect x={-largura / 2} y={-12} width={largura} height={24} rx={12} />
                  <text y={4}>{passo.rotulo}</text>
                </>
              ) : (
                <circle r={8} />
              )}
              {passo.bloqueado && p.chegou && (
                <g className="bloqueio" transform={`translate(${(passo.rotulo ? largura / 2 : 8) + 4} -12)`}>
                  <circle r={10} />
                  <path d="M-4-4 4 4M4-4-4 4" />
                </g>
              )}
            </g>
          ))}
        </svg>
      </div>

      <div className="cena-controles">
        <button type="button" className="botao cena-botao" onClick={() => navegar(i - 1)} disabled={i === 0}>
          ← Anterior
        </button>
        <div className="cena-pontos" role="tablist" aria-label="Passos">
          {passos.map((_, k) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={k === i}
              aria-label={`Passo ${k + 1}`}
              className={`cena-ponto${k === i ? ' atual' : ''}${k < i ? ' visto' : ''}`}
              onClick={() => navegar(k)}
            />
          ))}
        </div>
        <button type="button" className="botao primario cena-botao" onClick={() => navegar(i + 1)} disabled={i === ultimo}>
          Próximo →
        </button>
        <span className="cena-espaco" />
        {passo.rotas.length > 0 && (
          <button type="button" className="botao cena-botao" onClick={repetir} title="Ver o pacote andar de novo">
            ↻ Repetir
          </button>
        )}
        <button type="button" className="botao cena-botao" onClick={tocar}>
          {tocando ? '❚❚ Pausar' : '▶ Tocar tudo'}
        </button>
      </div>

      <div className={`cena-painel${passo.campos.length ? ' com-pacote' : ''}`}>
        <div className="cena-texto" aria-live="polite">
          <span className="cena-contador">
            Passo {i + 1} de {passos.length}
          </span>
          <p dangerouslySetInnerHTML={{ __html: passo.html ?? passo.texto }} />
        </div>
        {passo.campos.length > 0 && (
          <div className={`cena-campos pacote-${passo.tipo}`}>
            <div className="cena-campos-titulo">
              Dentro do pacote{passo.rotulo && <span className="cena-campos-rotulo">{passo.rotulo}</span>}
            </div>
            <table>
              <tbody>
                {passo.campos.map(([k, v]) => (
                  <tr key={k} className={passo.muda.includes(k) ? 'mudou' : undefined}>
                    <th>{k}</th>
                    <td>{v}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {estadoTabelas.length > 0 && (
        <div className="cena-tabelas">
          {estadoTabelas.map((t) => (
            <div key={t.id} className="cena-tabela">
              <div className="cena-tabela-titulo">{t.titulo}</div>
              <table>
                {t.colunas.length > 0 && (
                  <thead>
                    <tr>
                      {t.colunas.map((c) => (
                        <th key={c}>{c}</th>
                      ))}
                    </tr>
                  </thead>
                )}
                <tbody>
                  {t.ls.length === 0 && (
                    <tr>
                      <td colSpan={Math.max(1, t.colunas.length)} className="vazia">
                        (vazia)
                      </td>
                    </tr>
                  )}
                  {t.ls.map((x, k) => (
                    <tr key={k} className={x.novo ? 'novo' : undefined}>
                      {x.l.map((c, j) => (
                        <td key={j}>{c}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
