import { useEffect, useMemo, useState } from 'react';
import { GRUPO, ICONES } from '../Cena';
import { semLuz, switchesEmLoop, temLink } from '../../lab/rede';
import { saudeGeral } from '../../lab/hardware';
import { corVlan, vlanDoCabo } from '../../lab/switch';
import type { Dispositivo, EtapaAnimacao, Rede } from '../../lab/tipos';

/*
 * O desenho da rede do laboratório: equipamentos clicáveis, cabos que ligam e
 * desligam com um clique e os pacotes andando pelos cabos a cada ação.
 */

const CW = 176;
const CH = 150;
const PAD = 16;
const IY = 46;
const R = 26;
const SEG_MS = 560; // tempo de cada trecho de cabo
const PAUSA_MS = 260; // entre uma etapa e outra

export interface Animacao {
  etapas: EtapaAnimacao[];
  chave: number;
}

type Ponto = { x: number; y: number };

const centro = (d: Dispositivo): Ponto => ({ x: PAD + d.pos[0] * CW + CW / 2, y: PAD + d.pos[1] * CH + IY });

export const nomeDe = (d: Dispositivo) => d.roteador?.identidade ?? d.nome;

/** Linhas embaixo do nome: o IP (ao vivo) e a nota. */
function linhasDe(r: Rede, d: Dispositivo): { texto: string; classe?: string }[] {
  const out: { texto: string; classe?: string }[] = [];
  if (!d.ligado) return [{ texto: 'desligado', classe: 'apagado' }];
  if (d.sistema === 'roteador-web' && d.roteador) {
    const lan = d.roteador.enderecos.find((e) => e.interface === 'LAN');
    const wan = d.roteador.enderecos.find((e) => e.dinamico);
    if (lan) out.push({ texto: `LAN ${lan.ip}` });
    out.push(wan ? { texto: `WAN ${wan.ip}`, classe: 'ok' } : { texto: 'sem internet', classe: 'alerta' });
    return out;
  }
  if (d.vm) {
    const parada = d.vm.estado !== 'executando';
    out.push(d.vm.ipPublico ? { texto: d.vm.ipPublico, classe: parada ? 'apagado' : 'ok' } : { texto: 'sem IP público', classe: 'alerta' });
    out.push(parada ? { texto: 'parada', classe: 'apagado' } : { texto: `privado ${d.vm.ipPrivado}`, classe: 'nota' });
    return out;
  }
  if (d.nuvem) return [{ texto: d.nuvem.vpc.cidr }, { texto: d.nuvem.provedor, classe: 'nota' }];
  if (d.zabbix) return [{ texto: d.zabbix.url, classe: 'ok' }, { texto: d.nota ?? 'Zabbix server', classe: 'nota' }];
  if (d.roteador) {
    const ends = d.roteador.enderecos.slice(0, 2);
    if (!ends.length) out.push({ texto: 'sem IP', classe: 'alerta' });
    ends.forEach((e) => out.push({ texto: `${e.interface} ${e.ip}` }));
  } else if (d.ip) {
    const semFio = r.cabos.some((c) => c.semFio && (c.a === d.id || c.b === d.id));
    if (!temLink(r, d.id)) out.push({ texto: semFio ? 'sem Wi-Fi' : 'sem cabo', classe: 'erro' });
    else if (!d.ip.ip) out.push({ texto: 'sem IP', classe: 'alerta' });
    else out.push({ texto: d.ip.ip, classe: d.ip.apipa ? 'alerta' : 'ok' });
  }
  if (d.chassi && out.length < 2) {
    const s = saudeGeral(d.chassi);
    out.push(s === 'ok' ? { texto: 'hardware ok', classe: 'ok' } : { texto: s === 'critico' ? 'hardware: falha' : 'hardware: aviso', classe: s === 'critico' ? 'erro' : 'alerta' });
  }
  if (d.nota && out.length < 2) out.push({ texto: d.nota, classe: 'nota' });
  return out;
}

function pontoNoCaminho(pts: Ponto[], f: number): Ponto {
  if (pts.length === 1) return pts[0];
  const n = pts.length - 1;
  const t = Math.min(Math.max(f, 0), 1) * n;
  const i = Math.min(Math.floor(t), n - 1);
  const k = t - i;
  return { x: pts[i].x + (pts[i + 1].x - pts[i].x) * k, y: pts[i].y + (pts[i + 1].y - pts[i].y) * k };
}

/** Toca as etapas uma depois da outra. Devolve a etapa atual e o tempo dentro dela. */
function useAnimacao(anim: Animacao | null) {
  const [quadro, setQuadro] = useState<{ etapa: number; ms: number } | null>(null);
  useEffect(() => {
    if (!anim || !anim.etapas.length) {
      setQuadro(null);
      return;
    }
    const duracoes = anim.etapas.map((e) => Math.max(1, ...e.rotas.map((r) => r.caminho.length - 1)) * SEG_MS + PAUSA_MS + (e.rotas.some((r) => r.bloqueado) ? 700 : 0));
    const total = duracoes.reduce((a, b) => a + b, 0);
    const reduzir = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let id = 0;
    const t0 = performance.now();
    const passo = (agora: number) => {
      let ms = (agora - t0) * (reduzir ? 3 : 1);
      if (ms >= total) {
        setQuadro(null);
        return;
      }
      let etapa = 0;
      while (ms >= duracoes[etapa]) {
        ms -= duracoes[etapa];
        etapa++;
      }
      setQuadro({ etapa, ms });
      id = requestAnimationFrame(passo);
    };
    id = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(id);
  }, [anim]);
  return quadro;
}

function Plugue({ ligado }: { ligado: boolean }) {
  return ligado ? (
    <path d="M-4.5-1.5h9M-4.5 1.5h9" />
  ) : (
    <>
      <path d="M-5.5-3.5v-3M-1.5-3.5v-3" />
      <rect x="-7.5" y="-3.5" width="8" height="6" rx="1.5" />
      <path d="M-3.5 2.5v4.5M2 0h6" />
    </>
  );
}

export function Topologia({
  rede,
  selecionado,
  destacar,
  animacao,
  onSelecionar,
  onCabo,
}: {
  rede: Rede;
  selecionado: string | null;
  destacar?: string;
  animacao: Animacao | null;
  onSelecionar: (id: string) => void;
  onCabo: (id: string) => void;
}) {
  const porId = useMemo(() => new Map(rede.dispositivos.map((d) => [d.id, d])), [rede]);
  const colunas = Math.max(...rede.dispositivos.map((d) => d.pos[0])) + 1;
  const linhas = Math.max(...rede.dispositivos.map((d) => d.pos[1])) + 1;
  const largura = PAD * 2 + Math.max(colunas, 3) * CW;
  const altura = PAD + linhas * CH - 10;
  const quadro = useAnimacao(animacao);
  const etapa = quadro && animacao ? animacao.etapas[quadro.etapa] : null;

  const pacotes = (etapa?.rotas ?? []).map((r, k) => {
    const pts = r.caminho.map((id) => porId.get(id)).filter((d): d is Dispositivo => !!d).map(centro);
    const segs = Math.max(1, pts.length - 1);
    const f = Math.min(1, (quadro?.ms ?? 0) / (segs * SEG_MS));
    const primeiroComRotulo = etapa!.rotas.findIndex((x) => x.rotulo === r.rotulo) === k;
    return { ...r, pos: pontoNoCaminho(pts, f), chegou: f >= 1, mostraRotulo: !!r.rotulo && primeiroComRotulo };
  });

  const loop = switchesEmLoop(rede);
  // a alça de um cabo com as duas pontas no mesmo equipamento sobe acima da primeira linha
  const folga = rede.cabos.some((c) => c.a === c.b && porId.get(c.a)?.pos[1] === 0) ? 24 : 0;
  const rotuloAlca = (p: { x: number; y: number }, a?: string, b?: string) =>
    a && b ? (
      <text x={p.x + 40} y={p.y - R - 22} className="lab-porta">
        {a} ↔ {b}
      </text>
    ) : null;

  return (
    <div className="lab-palco">
      <svg viewBox={`0 ${-folga} ${largura} ${altura + folga}`} role="img" aria-label="Desenho da rede do laboratório">
        {rede.cabos.map((c) => {
          const a = porId.get(c.a);
          const b = porId.get(c.b);
          if (!a || !b) return null;
          const pa = centro(a);
          const pb = centro(b);
          // cabo com as duas pontas no mesmo equipamento (loop): uma alça em cima dele
          if (c.a === c.b) {
            const topo = { x: pa.x, y: pa.y - R - 34 };
            return (
              <g key={c.id}>
                <path
                  d={`M${pa.x - 12} ${pa.y - R + 4} C${pa.x - 46} ${pa.y - R - 52} ${pa.x + 46} ${pa.y - R - 52} ${pa.x + 12} ${pa.y - R + 4}`}
                  className={`cabo lab-alca${c.conectado ? ' loop' : ' lab-cabo-solto'}`}
                  fill="none"
                />
                {c.conectado && rotuloAlca(pa, c.portaA, c.portaB)}
                <g
                  className={`lab-plugue${c.conectado ? ' ligado' : ''}`}
                  transform={`translate(${topo.x} ${topo.y})`}
                  role="button"
                  tabIndex={0}
                  aria-label={c.conectado ? `Desligar o cabo com as duas pontas no ${nomeDe(a)}` : `Ligar de novo o cabo nas duas portas do ${nomeDe(a)}`}
                  onClick={() => onCabo(c.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onCabo(c.id);
                    }
                  }}
                >
                  <title>{c.conectado ? 'Clique para desligar o cabo' : 'Clique para ligar o cabo'}</title>
                  <circle r={c.conectado ? 9 : 14} />
                  <g className="lab-plugue-icone">
                    <Plugue ligado={c.conectado} />
                  </g>
                </g>
              </g>
            );
          }
          const meio = { x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 };
          const rotuloPorta = (p: Ponto, q: Ponto, porta?: string) => {
            if (!porta) return null;
            const d = Math.hypot(q.x - p.x, q.y - p.y) || 1;
            const k = Math.min(0.42, (R + 26) / d);
            return (
              <text x={p.x + (q.x - p.x) * k} y={p.y + (q.y - p.y) * k - 7} className="lab-porta">
                {porta}
              </text>
            );
          };
          const ativo = pacotes.some((p) => {
            const i = p.caminho.indexOf(c.a);
            const j = p.caminho.indexOf(c.b);
            return i >= 0 && j >= 0 && Math.abs(i - j) === 1;
          });
          const nomeA = nomeDe(a);
          const nomeB = nomeDe(b);
          if (c.semFio) {
            const movel = a.movel || b.movel;
            const cliente = a.roteador || a.tipo === 'internet' ? b : a;
            return (
              <g key={c.id}>
                <line x1={pa.x} y1={pa.y} x2={pb.x} y2={pb.y} className={`cabo lab-sem-fio${c.conectado ? ' ligado' : ''}${ativo ? ' ativo' : ''}`} />
                <g
                  className={`lab-plugue lab-plugue-wifi${c.conectado ? ' ligado' : ''}`}
                  transform={`translate(${meio.x} ${meio.y})`}
                  role="button"
                  tabIndex={0}
                  aria-label={movel ? `${nomeDe(cliente)} usa o 4G` : `Wi-Fi de ${nomeDe(cliente)}: ${c.conectado ? 'conectado' : 'desconectado'}. Abrir o aparelho.`}
                  onClick={() => onCabo(c.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onCabo(c.id);
                    }
                  }}
                >
                  <title>{movel ? 'Dados móveis da operadora' : c.conectado ? 'Conectado no Wi-Fi' : 'Sem Wi-Fi: abra o celular e conecte'}</title>
                  <circle r={12} />
                  {movel ? (
                    <text y={4} className="lab-4g">
                      4G
                    </text>
                  ) : (
                    <g className="lab-plugue-icone" transform="translate(0 2)">
                      <path d="M-6.5-2.5a9.2 9.2 0 0 1 13 0M-4-.1a5.6 5.6 0 0 1 8 0" />
                      <circle r={1.2} cy={2.6} />
                    </g>
                  )}
                </g>
              </g>
            );
          }
          // cabo de porta de switch gerenciável: pintado com a cor da VLAN (trunk tracejado)
          const vl = c.conectado ? vlanDoCabo(rede, c) : null;
          return (
            <g key={c.id}>
              <line
                x1={pa.x}
                y1={pa.y}
                x2={pb.x}
                y2={pb.y}
                className={`cabo${c.conectado ? '' : ' lab-cabo-solto'}${ativo ? ' ativo' : ''}${vl ? (vl.trunk ? ' cabo-trunk' : ' cabo-vlan') : ''}${c.fibra ? ` cabo-fibra${c.conectado && !rede.dispositivos.some((x) => (x.id === c.a || x.id === c.b) && semLuz(x)) ? ' luz' : ''}` : ''}`}
                style={vl && !vl.trunk ? { stroke: corVlan(vl.vlan) } : undefined}
              />
              {c.conectado && rotuloPorta(pa, pb, c.portaA)}
              {c.conectado && rotuloPorta(pb, pa, c.portaB)}
              <g
                className={`lab-plugue${c.conectado ? ' ligado' : ''}`}
                transform={`translate(${meio.x} ${meio.y})`}
                role="button"
                tabIndex={0}
                aria-label={c.conectado ? `Desligar o cabo entre ${nomeA} e ${nomeB}` : `Ligar o cabo entre ${nomeA} e ${nomeB}`}
                onClick={() => onCabo(c.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onCabo(c.id);
                  }
                }}
              >
                <title>{c.conectado ? 'Clique para desligar o cabo' : 'Clique para ligar o cabo'}</title>
                <circle r={c.conectado ? 9 : 14} />
                <g className="lab-plugue-icone">
                  <Plugue ligado={c.conectado} />
                </g>
              </g>
            </g>
          );
        })}

        {rede.dispositivos.map((d) => {
          const c = centro(d);
          const sel = selecionado === d.id;
          const info = linhasDe(rede, d);
          return (
            <g
              key={d.id}
              className={`eq eq-${GRUPO[d.tipo]} lab-eq${sel ? ' ativo selecionado' : ''}${d.ligado ? '' : ' desligado'}`}
              transform={`translate(${c.x} ${c.y})`}
              role="button"
              tabIndex={0}
              aria-pressed={sel}
              aria-label={`${nomeDe(d)}${info.length ? `, ${info.map((x) => x.texto).join(', ')}` : ''}`}
              onClick={() => onSelecionar(d.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelecionar(d.id);
                }
              }}
            >
              {destacar === d.id && !sel && <circle r={R + 6} className="eq-halo" />}
              {loop.has(d.id) && <circle r={R + 9} className="lab-tempestade" />}
              {sel && <circle r={R + 7} className="lab-selecao" />}
              <circle r={R} className="eq-fundo" />
              <g className="eq-icone" transform="translate(-12 -12)">
                {ICONES[d.tipo]}
              </g>
              {d.ligado && d.ip && (
                <circle cx={R * 0.72} cy={-R * 0.72} r={5.5} className={`lab-led ${temLink(rede, d.id) ? (d.ip.ip && !d.ip.apipa ? 'ok' : 'alerta') : 'erro'}`} />
              )}
              <text y={R + 19} className="eq-nome">
                {nomeDe(d)}
              </text>
              {info.map((l, k) => (
                <text key={k} y={R + 35 + k * 15} className={`eq-linha lab-linha ${l.classe ?? ''}`}>
                  {l.texto}
                </text>
              ))}
            </g>
          );
        })}

        {pacotes.map((p, k) => {
          // a pílula cresce com o texto e não sai do desenho nas pontas
          const pilula = p.mostraRotulo && p.rotulo ? p.rotulo.length * 7.1 + 24 : 0;
          const x = pilula ? Math.min(Math.max(p.pos.x, pilula / 2 + 2), largura - pilula / 2 - 2) : p.pos.x;
          return (
            <g key={`${animacao?.chave}-${quadro?.etapa}-${k}`} className={`pacote pacote-${p.bloqueado && p.chegou ? 'erro' : p.tipo}`} transform={`translate(${x} ${p.pos.y})`}>
              {p.mostraRotulo ? (
                <>
                  <rect x={-pilula / 2} y={-12} width={pilula} height={24} rx={12} />
                  <text y={4}>{p.rotulo}</text>
                </>
              ) : (
                <circle r={7} />
              )}
              {p.bloqueado && p.chegou && (
                <g className="bloqueio" transform={`translate(${(p.mostraRotulo ? pilula / 2 : 7) + 4} -12)`}>
                  <circle r={10} />
                  <path d="M-4-4 4 4M4-4-4 4" />
                </g>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
