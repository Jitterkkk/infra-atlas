import { useEffect, useRef, useState } from 'react';
import type { Hardware as DadosHardware, PecaHardware } from '../lib/visuais';

/*
 * Servidor de rack 2U desenhado em SVG (```hardware): frente e traseira, com as
 * peças clicáveis, LEDs de atividade piscando, ventoinhas das fontes girando e as
 * falhas (disco ou fonte) acesas em âmbar. Um tour passa peça por peça.
 */

const TOUR_MS = 4200;
const LARGURA = 800;
const ALTURA = 160;

// atraso e ritmo diferentes para cada LED de atividade, para não piscarem juntos
const RITMO = [0.9, 1.3, 0.7, 1.7, 1.1, 0.8, 1.5, 1.2];

interface PropsPeca {
  id: string;
  /** área clicável */
  x: number;
  y: number;
  w: number;
  h: number;
  ctx: Contexto;
  children: React.ReactNode;
}

interface Contexto {
  pecas: Map<string, PecaHardware>;
  sel?: string;
  pulsando: Set<string>;
  escolher: (id: string) => void;
}

function Peca({ id, x, y, w, h, ctx, children }: PropsPeca) {
  const p = ctx.pecas.get(id);
  if (!p) return <g className="hw-desenho">{children}</g>;
  const ativo = ctx.sel === id;
  return (
    <g
      className={`hw-peca${ativo ? ' ativo' : ''}${ctx.pulsando.has(id) ? ' pulsa' : ''}`}
      role="button"
      tabIndex={0}
      aria-label={p.nome}
      aria-pressed={ativo}
      onClick={() => ctx.escolher(id)}
      onKeyDown={(ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          ctx.escolher(id);
        }
      }}
    >
      <title>{p.nome}</title>
      {children}
      <rect className="hw-alvo" x={x} y={y} width={w} height={h} rx={7} />
    </g>
  );
}

/** Porta de rede RJ45 com os dois LEDs (link e atividade). */
function Rj45({ x, y, led = true, k = 0 }: { x: number; y: number; led?: boolean; k?: number }) {
  return (
    <g>
      <rect className="hw-porta" x={x} y={y} width={24} height={20} rx={2} />
      <path className="hw-porta-boca" d={`M${x + 5} ${y + 20}v-6h3v-3h8v3h3v6`} />
      {led && (
        <>
          <rect className="hw-led led-link" x={x + 2} y={y + 2} width={5} height={3} rx={1} />
          <rect className="hw-led led-atividade" x={x + 17} y={y + 2} width={5} height={3} rx={1} style={{ animationDuration: `${RITMO[k % 8] * 0.6}s` }} />
        </>
      )}
    </g>
  );
}

function Usb({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <rect className="hw-porta" x={x} y={y} width={26} height={10} rx={1.5} />
      <rect className="hw-porta-boca" x={x + 4} y={y + 3} width={18} height={4} />
    </g>
  );
}

function Vga({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <path className="hw-porta" d={`M${x} ${y}h42l-4 18h-34z`} />
      {[0, 1, 2, 3, 4].map((i) => (
        <circle key={i} className="hw-pino" cx={x + 9 + i * 6} cy={y + 6} r={1.3} />
      ))}
      {[0, 1, 2, 3].map((i) => (
        <circle key={i} className="hw-pino" cx={x + 12 + i * 6} cy={y + 12} r={1.3} />
      ))}
    </g>
  );
}

function Frente({ ctx, falha }: { ctx: Contexto; falha: Set<string> }) {
  const algumaFalha = falha.size > 0;
  return (
    <svg viewBox={`0 0 ${LARGURA} ${ALTURA}`} className="hw-svg" role="group" aria-label="Frente do servidor">
      <rect className="hw-chassi" x={20} y={10} width={760} height={140} rx={6} />
      <rect className="hw-orelha" x={20} y={10} width={46} height={140} rx={6} />
      <rect className="hw-orelha" x={734} y={10} width={46} height={140} rx={6} />
      {[
        [43, 22],
        [43, 138],
        [757, 22],
        [757, 138],
      ].map(([cx, cy]) => (
        <circle key={`${cx}-${cy}`} className="hw-parafuso" cx={cx} cy={cy} r={4} />
      ))}

      <Peca id="painel" x={25} y={34} w={36} h={66} ctx={ctx}>
        <rect className={`hw-lcd${algumaFalha ? ' falha' : ''}`} x={30} y={40} width={26} height={22} rx={2} />
        <text className="hw-lcd-texto" x={43} y={55}>
          {algumaFalha ? '!' : 'OK'}
        </text>
        <circle className={`hw-led ${algumaFalha ? 'led-falha' : 'led-ok'}`} cx={36} cy={74} r={3.5} />
        <circle className="hw-led led-ok" cx={50} cy={74} r={3.5} />
        <circle className="hw-led led-info" cx={43} cy={88} r={3} />
      </Peca>

      <Peca id="botao" x={28} y={104} w={30} h={30} ctx={ctx}>
        <circle className="hw-botao" cx={43} cy={119} r={10} />
        <path className="hw-botao-simbolo" d="M43 113v6M39.2 115.2a6 6 0 1 0 7.6 0" />
      </Peca>

      <Peca id="discos" x={74} y={13} w={526} h={134} ctx={ctx}>
        {Array.from({ length: 8 }, (_, n) => {
          const c = n % 4;
          const l = Math.floor(n / 4);
          const x = 78 + c * 130;
          const y = 17 + l * 64;
          const ruim = falha.has(`disco-${n}`);
          return (
            <g key={n} className={`hw-baia${ruim ? ' falha' : ''}`}>
              <rect className="hw-baia-corpo" x={x} y={y} width={126} height={60} rx={3} />
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <path key={i} className="hw-grade" d={`M${x + 26 + i * 12} ${y + 10}v40`} />
              ))}
              <rect className="hw-alca" x={x + 6} y={y + 8} width={12} height={44} rx={3} />
              <text className="hw-baia-num" x={x + 12} y={y + 34}>
                {n}
              </text>
              <circle
                className={`hw-led ${ruim ? 'led-apagado' : 'led-atividade'}`}
                cx={x + 112}
                cy={y + 18}
                r={3.5}
                style={ruim ? undefined : { animationDuration: `${RITMO[n]}s`, animationDelay: `${n * 0.17}s` }}
              />
              <circle className={`hw-led ${ruim ? 'led-falha' : 'led-ok'}`} cx={x + 112} cy={y + 34} r={3.5} />
            </g>
          );
        })}
      </Peca>

      <Peca id="usb-frente" x={604} y={18} w={126} h={84} ctx={ctx}>
        <rect className="hw-placa" x={608} y={22} width={118} height={76} rx={4} />
        <Vga x={614} y={32} />
        <Usb x={614} y={64} />
        <Usb x={646} y={64} />
        <text className="hw-legenda" x={692} y={44}>
          vídeo
        </text>
        <text className="hw-legenda" x={697} y={92}>
          USB
        </text>
      </Peca>

      <Peca id="etiqueta" x={604} y={106} w={126} h={36} ctx={ctx}>
        <rect className="hw-etiqueta" x={610} y={112} width={114} height={24} rx={3} />
        <text className="hw-etiqueta-texto" x={667} y={128}>
          SERVICE TAG
        </text>
      </Peca>
    </svg>
  );
}

function Traseira({ ctx, falha }: { ctx: Contexto; falha: Set<string> }) {
  return (
    <svg viewBox={`0 0 ${LARGURA} ${ALTURA}`} className="hw-svg" role="group" aria-label="Traseira do servidor">
      <rect className="hw-chassi" x={20} y={10} width={760} height={140} rx={6} />

      <Peca id="slots" x={28} y={14} w={278} h={72} ctx={ctx}>
        {[0, 1, 2].map((i) => (
          <g key={i}>
            <rect className="hw-slot" x={34} y={20 + i * 21} width={266} height={17} rx={2} />
            {Array.from({ length: 14 }, (_, k) => (
              <rect key={k} className="hw-furo" x={60 + k * 16} y={26 + i * 21} width={9} height={5} rx={1} />
            ))}
          </g>
        ))}
      </Peca>

      <Peca id="video" x={30} y={94} w={54} h={50} ctx={ctx}>
        <Vga x={36} y={104} />
        <text className="hw-legenda" x={57} y={136}>
          VGA
        </text>
      </Peca>

      <Peca id="usb" x={88} y={94} w={40} h={50} ctx={ctx}>
        <Usb x={95} y={100} />
        <Usb x={95} y={116} />
        <text className="hw-legenda" x={108} y={138}>
          USB
        </text>
      </Peca>

      <Peca id="idrac" x={132} y={94} w={42} h={50} ctx={ctx}>
        <rect className="hw-moldura-gerencia" x={137} y={99} width={32} height={30} rx={3} />
        <Rj45 x={141} y={104} k={5} />
        <text className="hw-legenda gerencia" x={153} y={140}>
          iDRAC
        </text>
      </Peca>

      <Peca id="rede" x={178} y={94} w={128} h={50} ctx={ctx}>
        {[0, 1, 2, 3].map((i) => (
          <Rj45 key={i} x={184 + i * 30} y={104} led={i < 2} k={i} />
        ))}
        <text className="hw-legenda" x={242} y={140}>
          rede 1 · 2 · 3 · 4
        </text>
      </Peca>

      <g className="hw-desenho" aria-hidden="true">
        {Array.from({ length: 6 }, (_, l) =>
          Array.from({ length: 13 }, (_, c) => (
            <circle key={`${l}-${c}`} className="hw-furo" cx={326 + c * 15 + (l % 2) * 7} cy={30 + l * 19} r={4.5} />
          )),
        )}
      </g>

      <Peca id="fontes" x={526} y={16} w={252} h={128} ctx={ctx}>
        {[1, 2].map((f) => {
          const x = f === 1 ? 532 : 656;
          const ruim = falha.has(`fonte-${f}`);
          return (
            <g key={f} className={`hw-fonte${ruim ? ' falha' : ''}`}>
              <rect className="hw-fonte-corpo" x={x} y={22} width={116} height={116} rx={4} />
              <circle className="hw-ventoinha-aro" cx={x + 50} cy={62} r={30} />
              <g className={`hw-ventoinha${ruim ? ' parada' : ''}`} style={{ transformOrigin: `${x + 50}px 62px` }}>
                {[0, 72, 144, 216, 288].map((a) => (
                  <path
                    key={a}
                    className="hw-pa"
                    d={`M${x + 50} 62q10 -6 4 -24q-10 2 -4 24`}
                    transform={`rotate(${a} ${x + 50} 62)`}
                  />
                ))}
                <circle className="hw-cubo" cx={x + 50} cy={62} r={6} />
              </g>
              <rect className="hw-tomada" x={x + 12} y={104} width={30} height={22} rx={3} />
              {[0, 1, 2].map((i) => (
                <rect key={i} className="hw-pino-tomada" x={x + 18 + i * 7} y={111} width={3} height={8} rx={1} />
              ))}
              <path className="hw-alca-fonte" d={`M${x + 100} 32v92`} />
              <circle className={`hw-led ${ruim ? 'led-falha' : 'led-ok'}`} cx={x + 70} cy={116} r={4} />
              <text className="hw-legenda" x={x + 70} y={133}>
                fonte {f}
              </text>
            </g>
          );
        })}
      </Peca>
    </svg>
  );
}

export function Hardware({ dados }: { dados: DadosHardware }) {
  const pecas = new Map(dados.pecas.map((p) => [p.id, p]));
  const [sel, setSel] = useState<string | undefined>(dados.destaque[0]);
  const [visitadas, setVisitadas] = useState<Set<string>>(() => new Set(dados.destaque.slice(0, 1)));
  const [tocando, setTocando] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  const escolher = (id: string) => {
    setSel(id);
    setVisitadas((v) => new Set(v).add(id));
  };
  const pulsando = new Set(dados.destaque.filter((id) => !visitadas.has(id)));
  const ctx: Contexto = { pecas, sel, pulsando, escolher };
  const falha = new Set(dados.falha);

  const pos = sel ? dados.tour.indexOf(sel) : -1;
  const andar = (d: number) => {
    const n = dados.tour.length;
    escolher(dados.tour[pos < 0 ? (d > 0 ? 0 : n - 1) : (pos + d + n) % n]);
  };

  useEffect(() => {
    if (!tocando) return;
    timer.current = window.setTimeout(() => {
      const n = dados.tour.length;
      if (pos === n - 1) setTocando(false);
      else escolher(dados.tour[pos + 1]);
    }, sel ? TOUR_MS : 300);
    return () => window.clearTimeout(timer.current);
  }, [tocando, sel, pos, dados.tour]);

  const atual = sel ? pecas.get(sel) : undefined;
  const ambas = dados.vista === 'ambas';

  return (
    <div className="cena hardware">
      <div className="cena-topo">
        <span className="cena-selo">Clique nas peças</span>
        {dados.titulo && <strong className="cena-titulo" dangerouslySetInnerHTML={{ __html: dados.titulo }} />}
      </div>

      <div className="hw-palco">
        {(ambas || dados.vista === 'frente') && (
          <div className="hw-vista">
            {ambas && <span className="hw-vista-nome">Frente</span>}
            <Frente ctx={ctx} falha={falha} />
          </div>
        )}
        {(ambas || dados.vista === 'traseira') && (
          <div className="hw-vista">
            {ambas && <span className="hw-vista-nome">Traseira</span>}
            <Traseira ctx={ctx} falha={falha} />
          </div>
        )}
        <div className="hw-legenda-leds" aria-hidden="true">
          <span>
            <i className="pt verde piscando" /> atividade
          </span>
          <span>
            <i className="pt verde" /> tudo certo
          </span>
          <span>
            <i className="pt ambar piscando" /> falha: troque a peça
          </span>
          <span>
            <i className="pt azul" /> identificação / gerência
          </span>
        </div>
      </div>

      <div className="cena-controles">
        <button type="button" className="botao cena-botao" onClick={() => andar(-1)}>
          ← Anterior
        </button>
        <button type="button" className="botao primario cena-botao" onClick={() => andar(1)}>
          Próxima peça →
        </button>
        <span className="cena-espaco" />
        <button
          type="button"
          className="botao cena-botao"
          onClick={() => {
            if (!tocando && pos === dados.tour.length - 1) setSel(undefined);
            setTocando((t) => !t);
          }}
        >
          {tocando ? '❚❚ Pausar' : '▶ Tour guiado'}
        </button>
      </div>

      <div className="cena-painel">
        <div className="cena-texto hw-texto" aria-live="polite">
          {atual ? (
            <>
              <span className="cena-contador">
                {atual.vista === 'frente' ? 'Frente' : 'Traseira'}
                {pos >= 0 && ` · peça ${pos + 1} de ${dados.tour.length}`}
              </span>
              <strong className="hw-nome">{atual.nome}</strong>
              <div dangerouslySetInnerHTML={{ __html: atual.html ?? atual.texto }} />
            </>
          ) : (
            <p>
              Clique numa peça do servidor (ou em <strong>Tour guiado</strong>) para ver o que ela é e para que serve.
            </p>
          )}
        </div>
      </div>
      {dados.rodape && <p className="visual-rodape hw-rodape" dangerouslySetInnerHTML={{ __html: dados.rodape }} />}
    </div>
  );
}
