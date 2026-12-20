import { useEffect, useRef, useState } from 'react';
import { alternarCabo } from '../../lab/acoes';
import { cargaNobreak, escanear, essencial, mudarTomada, naEnergia, testarQueda, varrer, verRack, type Achado } from '../../lab/campo';
import { naTempestade, switchesEmLoop } from '../../lab/rede';
import type { Cabo, Dispositivo } from '../../lab/tipos';
import { nomeDe } from './Topologia';
import type { PropsTela } from './TelasWindows';

/** Cor do patch cord pelo tipo do que está na outra ponta (como num rack organizado). */
const COR_CABO: Partial<Record<Dispositivo['tipo'], string>> = {
  pc: '#3b82f6',
  notebook: '#3b82f6',
  impressora: '#a855f7',
  servidor: '#ef4444',
  roteador: '#22c55e',
};

const PECAS: Record<string, { titulo: string; texto: string }> = {
  patch: { titulo: 'Patch panel 24 portas', texto: 'Cada tomada de rede da clínica chega numa porta daqui, e um cabo curto (patch cord) liga a porta ao switch. Nenhuma porta tem etiqueta: ninguém sabe qual tomada é qual sala.' },
  switch: { titulo: 'Atlas SW-1016 · 16 portas gigabit', texto: 'Switch comum, não gerenciável: não tem STP, então não percebe nem bloqueia um loop. Portas ímpares em cima, pares embaixo.' },
  bandeja: { titulo: 'Bandeja: roteador e ONU', texto: 'O roteador Wi-Fi e a ONU da fibra, apoiados na bandeja. Os dois saem da mesma régua de tomadas.' },
  servidor: { titulo: 'SRV-CLINICA', texto: 'O servidor do sistema da clínica e dos arquivos, ligado no nobreak.' },
  nobreak: { titulo: 'Atlas NB-1200 · 1200 VA / 600 W', texto: 'O visor mostra a carga de agora. Repare no aviso de pico: é o que a impressora laser puxa quando esquenta o fusor para imprimir.' },
};

export function TelaRack({ rede, d, agir }: PropsTela) {
  const [peca, setPeca] = useState<string | null>(null);
  const sw = rede.dispositivos.find((x) => x.tipo === 'switch' && !x.gerenciavel);
  const loop = switchesEmLoop(rede);
  const tempestade = !!sw && loop.has(sw.id);
  const nb = rede.nobreak;
  const carga = nb ? cargaNobreak(rede) : null;
  const ver = (p: string) => {
    setPeca(p);
    agir(verRack(rede, d.id, p));
  };
  const outro = (c: Cabo, id: string) => rede.dispositivos.find((x) => x.id === (c.a === id ? c.b : c.a));
  const naPorta = (n: number) =>
    sw ? rede.cabos.find((c) => c.conectado && ((c.a === sw.id && c.portaA === String(n)) || (c.b === sw.id && c.portaB === String(n)))) : undefined;
  const caboLoop = sw ? rede.cabos.find((c) => c.a === sw.id && c.b === sw.id) : undefined;
  const rt = rede.dispositivos.find((x) => x.sistema === 'roteador-web');
  const onu = rede.dispositivos.find((x) => x.tipo === 'modem');
  const srv = rede.dispositivos.find((x) => x.tipo === 'servidor');

  const porta = (n: number) => {
    const c = naPorta(n);
    const viz = c ? outro(c, sw!.id) : undefined;
    const ehLoop = !!c && c.a === c.b;
    const link = !!c && (ehLoop || !!viz?.ligado);
    return (
      <span key={n} className="rk-porta" title={`Porta ${n}${viz && !ehLoop ? `: ${nomeDe(viz)}` : ehLoop ? ': cabo com a outra ponta no próprio switch' : ''}`}>
        <i className={`rk-led${link ? (tempestade ? ' tempestade' : ' ativo') : ''}`} style={link && !tempestade ? { animationDelay: `${(n * 0.37) % 1.3}s` } : undefined} />
        <span className="rk-rj">{c && <span className="rk-plug" style={{ background: ehLoop ? '#eab308' : (viz && COR_CABO[viz.tipo]) || '#94a3b8' }} />}</span>
        <small>{n}</small>
      </span>
    );
  };

  return (
    <div className="rk">
      <div className="rk-armario" aria-label="Rack da clínica, visto de frente">
        <button type="button" className={`rk-u rk-patch${peca === 'patch' ? ' sel' : ''}`} onClick={() => ver('patch')}>
          <span className="rk-marca">PATCH 24</span>
          <span className="rk-patch-portas">
            {Array.from({ length: 24 }, (_, i) => (
              <span key={i} className="rk-patch-porta">
                {i < 4 && <span className="rk-plug" style={{ background: i === 3 ? '#a855f7' : '#3b82f6' }} />}
              </span>
            ))}
          </span>
          <span className="rk-etiqueta-vazia">sem etiquetas</span>
        </button>
        <div className="rk-u rk-organizador" aria-hidden="true" />
        <div className={`rk-u rk-switch${peca === 'switch' ? ' sel' : ''}${tempestade ? ' tempestade' : ''}`}>
          <button type="button" className="rk-switch-marca" onClick={() => ver('switch')}>
            <strong>Atlas</strong>
            <span>SW-1016</span>
          </button>
          <div className="rk-switch-portas" onClick={() => ver('switch')}>
            <div className="rk-fileira">{[1, 3, 5, 7, 9, 11, 13, 15].map(porta)}</div>
            <div className="rk-fileira baixo">{[2, 4, 6, 8, 10, 12, 14, 16].map(porta)}</div>
            {caboLoop?.conectado && (
              <button
                type="button"
                className="rk-alca"
                onClick={(e) => {
                  e.stopPropagation();
                  agir(alternarCabo(rede, caboLoop.id));
                }}
                aria-label="Cabo amarelo entre as portas 7 e 8 do mesmo switch. Clique para tirar uma das pontas."
                title="Cabo amarelo: porta 7 ↔ porta 8"
              />
            )}
          </div>
          <span className="rk-switch-pwr" aria-hidden="true" />
        </div>
        <button type="button" className={`rk-u rk-bandeja${peca === 'bandeja' ? ' sel' : ''}`} onClick={() => ver('bandeja')}>
          {rt && (
            <span className="rk-caixa rk-roteador">
              <i className={rt.ligado ? 'on' : ''} />
              <i className={rt.roteador?.pppoe?.status === 'conectado' ? 'on' : 'laranja'} />
              <span>{nomeDe(rt)}</span>
            </span>
          )}
          {onu && (
            <span className="rk-caixa rk-onu">
              <i className="on" />
              <i className={onu.onu?.conector === 'solto' ? 'vermelho' : 'on'} />
              <span>ONU</span>
            </span>
          )}
        </button>
        {srv && (
          <button type="button" className={`rk-u rk-2u rk-servidor${peca === 'servidor' ? ' sel' : ''}`} onClick={() => ver('servidor')}>
            <span className="rk-marca">{srv.nome}</span>
            <span className="rk-baias">
              {Array.from({ length: 4 }, (_, i) => (
                <span key={i} className="rk-baia">
                  <i />
                </span>
              ))}
            </span>
            <i className={`rk-pwr${srv.ligado ? ' on' : ''}`} />
          </button>
        )}
        <div className="rk-u rk-vazio" aria-hidden="true" />
        {nb && carga && (
          <button type="button" className={`rk-u rk-2u rk-nobreak${peca === 'nobreak' ? ' sel' : ''}`} onClick={() => ver('nobreak')}>
            <span className="rk-marca">
              {nb.modelo}
              <small>
                {nb.va} VA / {nb.watts} W
              </small>
            </span>
            <span className="rk-visor">
              <span>SAÍDA 120V · BAT 100%</span>
              <span>
                CARGA {carga.pct}% <b style={{ width: `${Math.min(carga.pct, 100)}%` }} />
              </span>
              {carga.picoPct > 100 ? <span className="rk-alerta">⚠ PICO {carga.picoPct}%</span> : <span>AUTONOMIA ~{carga.autonomiaMin} MIN</span>}
            </span>
          </button>
        )}
      </div>

      <div className="rk-lado">
        <div className="rk-detalhe">
          {peca ? (
            <>
              <strong>{PECAS[peca].titulo}</strong>
              <p>{PECAS[peca].texto}</p>
              {peca === 'switch' && (
                <p className={tempestade ? 'rk-ruim' : 'rk-bom'}>
                  {tempestade
                    ? 'Agora: todos os LEDs piscando juntos, rápido, sem parar. Tempestade de broadcast.'
                    : 'Agora: cada porta pisca no seu ritmo, conforme o tráfego. Normal.'}
                </p>
              )}
            </>
          ) : (
            <p className="rk-mudo">Clique numa peça do rack para ver de perto.</p>
          )}
        </div>

        {nb && carga && (
          <div className="rk-energia">
            <strong>Energia</strong>
            <p className="rk-mudo">Clique num equipamento para trocar de tomada.</p>
            <div className="rk-tomadas">
              {(['nobreak', 'parede'] as const).map((t) => (
                <div key={t} className={`rk-tomada ${t}`}>
                  <span className="rk-tomada-titulo">{t === 'nobreak' ? 'Saídas do nobreak' : 'Régua na parede (sem nobreak)'}</span>
                  {naEnergia(rede)
                    .filter((x) => x.tomada === t)
                    .map((x) => (
                      <button
                        key={x.id}
                        type="button"
                        className={`rk-plugue${essencial(x) ? ' essencial' : ''}${x.pico ? ' laser' : ''}`}
                        onClick={() => agir(mudarTomada(rede, x.id, t === 'nobreak' ? 'parede' : 'nobreak'))}
                        aria-label={`${nomeDe(x)}, ${x.watts} W. Mudar para ${t === 'nobreak' ? 'a régua da parede' : 'o nobreak'}.`}
                      >
                        <span>{nomeDe(x)}</span>
                        <small>
                          {x.watts} W{x.pico ? ` · pico ${x.pico} W` : ''}
                        </small>
                      </button>
                    ))}
                </div>
              ))}
            </div>
            <div className="rk-carga">
              <span>
                Carga no nobreak: <strong>{carga.w} W</strong> de {nb.watts} W ({carga.pct}%)
              </span>
              <span className={carga.picoPct > 100 ? 'rk-ruim' : ''}>
                Pico ao imprimir: {carga.pico} W ({carga.picoPct}%)
              </span>
            </div>
            <button type="button" className="rk-btn" onClick={() => agir(testarQueda(rede))}>
              Testar queda de energia (desligar o disjuntor)
            </button>
            {nb.teste && (
              <p className={`rk-resultado ${nb.teste.sobrecarga || nb.teste.caiu.some((n) => naEnergia(rede).some((x) => x.nome === n && essencial(x))) ? 'rk-ruim' : 'rk-bom'}`}>
                {nb.teste.sobrecarga
                  ? 'Último teste: o nobreak entrou em sobrecarga e desligou as saídas. Caiu tudo.'
                  : nb.teste.caiu.some((n) => naEnergia(rede).some((x) => x.nome === n && essencial(x)))
                    ? `Último teste: caíram ${nb.teste.caiu.join(', ')}. Sem o que está na parede, a rede ou a internet param.`
                    : nb.teste.caiu.length
                      ? `Último teste: o nobreak segurou o rack. Só desligou o que está na parede (${nb.teste.caiu.join(', ')}).`
                      : 'Último teste: nada caiu.'}
                {!nb.teste.sobrecarga && ` Autonomia estimada: ${nb.teste.autonomiaMin} min.`}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ============ Scanner de rede (Atlas IP Scanner, no notebook do técnico) ============ */

const NOME_PORTA: Record<number, string> = { 22: 'SSH', 80: 'HTTP', 443: 'HTTPS', 445: 'SMB', 3389: 'RDP', 9100: 'Impressão' };

export function TelaScanner({ rede, d, agir }: PropsTela) {
  const [fase, setFase] = useState<'pronto' | 'varrendo' | 'feito'>('pronto');
  const [progresso, setProgresso] = useState(0);
  const [achados, setAchados] = useState<Achado[]>([]);
  const timer = useRef<number | undefined>(undefined);
  const { faixa } = varrer(rede, d.id);
  const semIp = !faixa;
  useEffect(() => () => window.clearInterval(timer.current), []);

  const iniciar = () => {
    if (semIp || fase === 'varrendo') return;
    const reduzido = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const fim = () => {
      setAchados(varrer(rede, d.id).achados);
      setFase('feito');
      agir(escanear(rede, d.id));
    };
    if (reduzido) {
      setProgresso(254);
      fim();
      return;
    }
    setFase('varrendo');
    setProgresso(0);
    let n = 0;
    timer.current = window.setInterval(() => {
      n = Math.min(254, n + 17);
      setProgresso(n);
      if (n >= 254) {
        window.clearInterval(timer.current);
        fim();
      }
    }, 60);
  };

  const outros = achados.filter((a) => !a.eu);
  return (
    <div className="tm sc" aria-label="Atlas IP Scanner">
      <div className="tm-titulo">
        <span className="sc-logo" aria-hidden="true" />
        <strong>Atlas IP Scanner</strong>
        <span className="tm-host">{d.nome}</span>
      </div>
      <div className="sc-barra">
        <label>
          Faixa
          <input value={semIp ? 'sem IP válido' : faixa} readOnly />
        </label>
        <button type="button" className="sc-varrer" onClick={iniciar} disabled={semIp || fase === 'varrendo'}>
          {fase === 'varrendo' ? 'Varrendo...' : 'Varrer'}
        </button>
      </div>
      {semIp && <p className="sc-aviso">Este computador está sem IP válido (APIPA): o scanner não sabe que faixa varrer. Resolva a rede e peça um IP de novo.</p>}
      {fase === 'varrendo' && (
        <div className="sc-progresso" aria-live="polite">
          <span style={{ width: `${(progresso / 254) * 100}%` }} />
          <small>
            Testando {faixa.split(' - ')[0].replace(/\.1$/, '')}.{progresso || 1} de 254...
          </small>
        </div>
      )}
      {fase === 'feito' && (
        <>
          <table className="sc-tabela">
            <thead>
              <tr>
                <th aria-label="Situação" />
                <th>Nome</th>
                <th>IP</th>
                <th>MAC</th>
                <th>Portas abertas</th>
                <th>Provável</th>
              </tr>
            </thead>
            <tbody>
              {achados.map((a) => (
                <tr key={a.ip} className={a.eu ? 'eu' : ''}>
                  <td>
                    <i className="sc-vivo" />
                  </td>
                  <td>{a.nome}</td>
                  <td className="sc-mono">{a.ip}</td>
                  <td className="sc-mono">{a.mac}</td>
                  <td>{a.eu ? '—' : a.portas.length ? a.portas.map((p) => `${p} (${NOME_PORTA[p] ?? p})`).join(', ') : 'nenhuma das testadas'}</td>
                  <td>{a.tipo}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="sc-rodape">
            {outros.length
              ? `${outros.length} equipamento(s) responderam, fora este computador. Varredura com ping e teste das portas 22, 80, 443, 445, 3389 e 9100.`
              : naTempestade(rede, d.id)
                ? 'Ninguém respondeu. Com a rede em loop, nem o ping da varredura passa pelo switch.'
                : 'Ninguém respondeu além deste computador.'}
          </p>
        </>
      )}
      {fase === 'pronto' && !semIp && <p className="sc-aviso neutro">Clique em Varrer: o scanner pinga cada IP da faixa e testa as portas mais comuns de quem responder.</p>}
    </div>
  );
}
