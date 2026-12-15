import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  forceX,
  forceY,
  type Simulation,
  type SimulationLinkDatum,
  type SimulationNodeDatum,
} from 'd3-force';
import { arestas, categoriaDe, porId, vizinhos } from '../lib/content';
import type { Tipo } from '../lib/types';
import { Icone } from './Icone';

interface No extends SimulationNodeDatum {
  id: string;
  titulo: string;
  cor: string;
  tipo: Tipo;
  grau: number;
}
type Ligacao = SimulationLinkDatum<No>;

interface Props {
  ids: string[];
  /** Entrada central (fica fixa no meio e maior). */
  foco?: string;
  altura?: number;
  compacto?: boolean;
  selecionado?: string | null;
  destaque?: Set<string>;
  onSelecionar?: (id: string) => void;
}

interface Transformacao {
  x: number;
  y: number;
  k: number;
}

const raio = (n: No, foco?: string) => (n.id === foco ? 13 : 5.5 + Math.min(n.grau, 12) * 0.75);

const encurtar = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s);

/** Rótulo do nó. No mapa lateral (radial) os nomes são encurtados e o do centro fica acima do ponto. */
function Rotulo({ n, r, radial, centro }: { n: No; r: number; radial: boolean; centro: boolean }) {
  if (radial && centro) {
    return (
      <text y={-r - 7} textAnchor="middle">
        {encurtar(n.titulo, 20)}
      </text>
    );
  }
  return (
    <text y={r + 13} textAnchor="middle">
      {radial ? encurtar(n.titulo, 13) : n.titulo}
    </text>
  );
}

export function Grafo({ ids, foco, altura = 520, compacto = false, selecionado, destaque, onSelecionar }: Props) {
  const caixaRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [largura, setLargura] = useState(0);
  const [, setTick] = useState(0);
  const [t, setT] = useState<Transformacao>({ x: 0, y: 0, k: 1 });
  const tRef = useRef(t);
  tRef.current = t;
  const [hover, setHover] = useState<string | null>(null);
  const simRef = useRef<Simulation<No, Ligacao> | null>(null);
  const arrasto = useRef<
    | { tipo: 'no'; no: No; moveu: boolean; x0: number; y0: number }
    | { tipo: 'pan'; x0: number; y0: number; tx: number; ty: number; moveu: boolean }
    | null
  >(null);

  const chaveIds = ids.join('|');
  const dados = useMemo(() => {
    const conjunto = new Set(ids);
    const nos: No[] = ids.map((id) => {
      const e = porId.get(id)!;
      return { id, titulo: e.titulo, tipo: e.tipo, cor: categoriaDe(e.categoria).cor, grau: vizinhos.get(id)?.size ?? 0 };
    });
    const ligs: Ligacao[] = arestas
      .filter((a) => conjunto.has(a.a) && conjunto.has(a.b))
      .map((a) => ({ source: a.a, target: a.b }));
    return { nos, ligs };
  }, [chaveIds]); // eslint-disable-line react-hooks/exhaustive-deps

  // largura do contêiner
  useEffect(() => {
    const el = caixaRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setLargura(Math.round(entry.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const enquadrar = useCallback(() => {
    const ns = dados.nos;
    if (!ns.length || !largura) return;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const n of ns) {
      x0 = Math.min(x0, n.x!);
      y0 = Math.min(y0, n.y!);
      x1 = Math.max(x1, n.x!);
      y1 = Math.max(y1, n.y!);
    }
    const pad = compacto ? 46 : 70;
    const k = Math.min(largura / (x1 - x0 + pad * 2), altura / (y1 - y0 + pad * 2), compacto ? 1.25 : 1.4);
    setT({ k, x: largura / 2 - (k * (x0 + x1)) / 2, y: altura / 2 - (k * (y0 + y1)) / 2 });
  }, [dados, largura, altura, compacto]);

  // modo radial (mapa lateral de um termo): foco no centro, vizinhos numa elipse em volta
  const radial = compacto && !!foco;
  useEffect(() => {
    if (!radial || !largura) return;
    const outros = dados.nos.filter((n) => n.id !== foco);
    const rx = Math.max(40, largura / 2 - 46);
    const ry = Math.max(40, altura / 2 - 36);
    for (const n of dados.nos) {
      if (n.id === foco) {
        n.x = n.fx = 0;
        n.y = n.fy = 0;
        continue;
      }
      const ang = -Math.PI / 2 + (outros.indexOf(n) * 2 * Math.PI) / outros.length;
      n.x = n.fx = Math.cos(ang) * rx;
      n.y = n.fy = Math.sin(ang) * ry;
    }
    const mapa = new Map(dados.nos.map((n) => [n.id, n]));
    for (const l of dados.ligs) {
      if (typeof l.source === 'string') l.source = mapa.get(l.source)!;
      if (typeof l.target === 'string') l.target = mapa.get(l.target)!;
    }
    setT({ k: 1, x: largura / 2, y: altura / 2 });
    setTick((x) => x + 1);
  }, [radial, dados, foco, largura, altura]);

  // simulação de forças: pré-calcula o layout e continua viva para arrastar nós
  useEffect(() => {
    if (radial) return;
    const centro = foco ? dados.nos.find((n) => n.id === foco) : undefined;
    if (centro) {
      centro.fx = 0;
      centro.fy = 0;
    }
    const sim = forceSimulation<No, Ligacao>(dados.nos)
      .force('link', forceLink<No, Ligacao>(dados.ligs).id((d) => d.id).distance(compacto ? 70 : 130).strength(compacto ? 0.45 : 0.12))
      .force('carga', forceManyBody<No>().strength(compacto ? -260 : -900))
      .force('x', forceX<No>(0).strength(compacto ? 0.08 : 0.045))
      .force('y', forceY<No>(0).strength(compacto ? 0.1 : 0.07))
      .force('colisao', forceCollide<No>().radius((d) => raio(d, foco) + (compacto ? 18 : 26)))
      .stop();
    for (let i = 0; i < 300; i++) sim.tick();
    sim.on('tick', () => setTick((x) => x + 1));
    simRef.current = sim;
    setTick((x) => x + 1);
    return () => {
      sim.stop();
    };
  }, [dados, foco, compacto, radial]);

  useEffect(() => {
    if (!radial) enquadrar();
  }, [enquadrar, radial]);

  // zoom com a roda do mouse (só no grafo grande, pra não sequestrar a rolagem da página)
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || compacto) return;
    const aoRolar = (ev: WheelEvent) => {
      ev.preventDefault();
      const r = svg.getBoundingClientRect();
      const px = ev.clientX - r.left;
      const py = ev.clientY - r.top;
      const atual = tRef.current;
      const k = Math.min(4, Math.max(0.25, atual.k * Math.exp(-ev.deltaY * 0.0015)));
      setT({ k, x: px - ((px - atual.x) * k) / atual.k, y: py - ((py - atual.y) * k) / atual.k });
    };
    svg.addEventListener('wheel', aoRolar, { passive: false });
    return () => svg.removeEventListener('wheel', aoRolar);
  }, [compacto]);

  const paraGrafo = (ev: React.PointerEvent) => {
    const r = svgRef.current!.getBoundingClientRect();
    return { x: (ev.clientX - r.left - t.x) / t.k, y: (ev.clientY - r.top - t.y) / t.k };
  };

  const aoApertarNo = (ev: React.PointerEvent, no: No) => {
    ev.stopPropagation();
    svgRef.current?.setPointerCapture(ev.pointerId);
    arrasto.current = { tipo: 'no', no, moveu: false, x0: ev.clientX, y0: ev.clientY };
  };

  const aoApertarFundo = (ev: React.PointerEvent) => {
    if (compacto) return;
    svgRef.current?.setPointerCapture(ev.pointerId);
    arrasto.current = { tipo: 'pan', x0: ev.clientX, y0: ev.clientY, tx: t.x, ty: t.y, moveu: false };
  };

  const aoMover = (ev: React.PointerEvent) => {
    const a = arrasto.current;
    if (!a) return;
    const dist = Math.hypot(ev.clientX - a.x0, ev.clientY - a.y0);
    if (a.tipo === 'no') {
      if (radial || (!a.moveu && dist < 4)) return;
      if (!a.moveu) simRef.current?.alphaTarget(0.25).restart();
      a.moveu = true;
      const p = paraGrafo(ev);
      a.no.fx = p.x;
      a.no.fy = p.y;
    } else {
      if (dist > 3) a.moveu = true;
      setT((atual) => ({ ...atual, x: a.tx + ev.clientX - a.x0, y: a.ty + ev.clientY - a.y0 }));
    }
  };

  const aoSoltar = () => {
    const a = arrasto.current;
    arrasto.current = null;
    if (!a) return;
    if (a.tipo === 'no') {
      simRef.current?.alphaTarget(0);
      if (a.no.id !== foco && !radial) {
        a.no.fx = null;
        a.no.fy = null;
      }
      if (!a.moveu) onSelecionar?.(a.no.id);
    }
  };

  const zoom = (fator: number) => {
    const cx = largura / 2;
    const cy = altura / 2;
    setT((atual) => {
      const k = Math.min(4, Math.max(0.25, atual.k * fator));
      return { k, x: cx - ((cx - atual.x) * k) / atual.k, y: cy - ((cy - atual.y) * k) / atual.k };
    });
  };

  const ativo = hover ?? selecionado ?? null;
  const vizAtivo = ativo ? vizinhos.get(ativo) : undefined;
  const aceso = (id: string) => !ativo || id === ativo || !!vizAtivo?.has(id);
  const posicionado = dados.nos.every((n) => n.x !== undefined && n.y !== undefined);

  // no mapa grande, nomes só dos assuntos centrais; os outros aparecem com hover, seleção, busca ou zoom
  const grauCorte = useMemo(() => {
    const graus = dados.nos.map((n) => n.grau).sort((a, b) => b - a);
    return graus[Math.min(graus.length - 1, 11)] ?? 0;
  }, [dados]);
  const mostrarNome = (n: No) =>
    compacto ||
    t.k >= 1.3 ||
    n.grau >= grauCorte ||
    (!!ativo && aceso(n.id)) ||
    !!destaque?.has(n.id);

  return (
    <div ref={caixaRef} className={`grafo${compacto ? ' grafo-compacto' : ''}`} style={{ height: altura }}>
      {largura > 0 && posicionado && (
        <svg
          ref={svgRef}
          width={largura}
          height={altura}
          viewBox={`0 0 ${largura} ${altura}`}
          onPointerDown={aoApertarFundo}
          onPointerMove={aoMover}
          onPointerUp={aoSoltar}
          onPointerCancel={aoSoltar}
          role="img"
          aria-label="Mapa de ligações entre termos"
        >
          <g transform={`translate(${t.x},${t.y}) scale(${t.k})`}>
            {dados.ligs.map((l, i) => {
              const s = l.source as No;
              const d = l.target as No;
              const forte = !!ativo && (s.id === ativo || d.id === ativo);
              const corda = radial && s.id !== foco && d.id !== foco;
              return (
                <line
                  key={i}
                  x1={s.x}
                  y1={s.y}
                  x2={d.x}
                  y2={d.y}
                  className={`aresta${forte ? ' forte' : ''}${ativo && !forte ? ' apagada' : ''}${corda && !forte ? ' corda' : ''}`}
                />
              );
            })}
            {dados.nos.map((n) => {
              const r = raio(n, foco);
              const classes = [
                'no',
                aceso(n.id) ? '' : 'apagado',
                n.id === selecionado ? 'selecionado' : '',
                n.id === foco ? 'foco' : '',
                destaque?.has(n.id) ? 'destacado' : '',
              ].join(' ');
              return (
                <g
                  key={n.id}
                  className={classes}
                  transform={`translate(${n.x},${n.y})`}
                  onPointerDown={(ev) => aoApertarNo(ev, n)}
                  onPointerEnter={() => setHover(n.id)}
                  onPointerLeave={() => setHover(null)}
                >
                  <title>{n.titulo}</title>
                  {destaque?.has(n.id) && <circle r={r + 6} className="anel" />}
                  {n.tipo === 'procedimento' || n.tipo === 'cliente' ? (
                    <rect x={-r} y={-r} width={r * 2} height={r * 2} rx={3} fill={n.cor} />
                  ) : (
                    <circle r={r} fill={n.cor} />
                  )}
                  {mostrarNome(n) && <Rotulo n={n} r={r} radial={radial} centro={n.id === foco} />}
                </g>
              );
            })}
          </g>
        </svg>
      )}
      {!compacto && (
        <div className="grafo-controles">
          <button type="button" className="botao-icone" onClick={() => zoom(1.25)} title="Aproximar" aria-label="Aproximar">
            <Icone nome="mais" tamanho={16} />
          </button>
          <button type="button" className="botao-icone" onClick={() => zoom(0.8)} title="Afastar" aria-label="Afastar">
            <Icone nome="menos" tamanho={16} />
          </button>
          <button type="button" className="botao-icone" onClick={enquadrar} title="Centralizar" aria-label="Centralizar">
            <Icone nome="alvo" tamanho={16} />
          </button>
        </div>
      )}
    </div>
  );
}
