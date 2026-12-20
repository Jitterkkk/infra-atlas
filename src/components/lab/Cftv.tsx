import { useEffect, useState } from 'react';
import { cameraNoNvr } from '../../lab/cftv';
import type { Dispositivo, Rede } from '../../lab/tipos';
import type { PropsTela } from './TelasWindows';

/*
 * CFTV do laboratório: o gravador (NVR) com os canais ao vivo, a câmera IP com o
 * adesivo do MAC e o telefone IP. A imagem de cada câmera é um desenho; sem rede,
 * o canal fica preto com "Sem vídeo", como num gravador de verdade.
 */

function useRelogio() {
  const [agora, setAgora] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setAgora(new Date()), 1000);
    return () => window.clearInterval(t);
  }, []);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(agora.getDate())}-${p(agora.getMonth() + 1)}-${agora.getFullYear()} ${p(agora.getHours())}:${p(agora.getMinutes())}:${p(agora.getSeconds())}`;
}

/** O que a câmera "vê": um desenho simples da cena. */
export function CenaCamera({ cena, rotulo, online, motivo }: { cena?: 'entrada' | 'estoque'; rotulo: string; online: boolean; motivo?: string }) {
  const hora = useRelogio();
  return (
    <div className={`cftv-canal${online ? '' : ' sem-video'}`}>
      {online && cena === 'estoque' && (
        <svg viewBox="0 0 320 180" className="cftv-cena" aria-hidden="true">
          <rect width="320" height="180" fill="#4a4740" />
          <rect y="140" width="320" height="40" fill="#5d5a52" />
          {[20, 120, 220].map((x) => (
            <g key={x}>
              <rect x={x} y="20" width="80" height="125" fill="#2f2c27" />
              {[50, 85, 120].map((y) => (
                <rect key={y} x={x} y={y} width="80" height="4" fill="#8a6d3b" />
              ))}
              {[0, 1, 2].map((k) => (
                <g key={k}>
                  <rect x={x + 6 + k * 24} y={30 + ((k + x) % 3) * 3} width="20" height={20 - ((k + x) % 3) * 3} fill={['#b08a5a', '#c49a62', '#9c7a4c'][k]} />
                  <rect x={x + 4 + k * 25} y={66} width="22" height="19" fill={['#c49a62', '#9c7a4c', '#b08a5a'][k]} />
                  <rect x={x + 8 + k * 23} y={100} width="18" height="20" fill={['#9c7a4c', '#b08a5a', '#c49a62'][k]} />
                </g>
              ))}
            </g>
          ))}
          <rect x="0" y="0" width="320" height="180" fill="url(#cftv-vinheta)" />
          <defs>
            <radialGradient id="cftv-vinheta">
              <stop offset="60%" stopColor="#000" stopOpacity="0" />
              <stop offset="100%" stopColor="#000" stopOpacity="0.45" />
            </radialGradient>
          </defs>
        </svg>
      )}
      {online && cena === 'entrada' && (
        <svg viewBox="0 0 320 180" className="cftv-cena" aria-hidden="true">
          <rect width="320" height="180" fill="#d8d2c4" />
          <polygon points="0,180 320,180 260,120 60,120" fill="#9b9384" />
          <rect x="110" y="30" width="100" height="92" fill="#8fb3c4" stroke="#55606a" strokeWidth="5" />
          <line x1="160" y1="30" x2="160" y2="122" stroke="#55606a" strokeWidth="4" />
          <rect x="120" y="40" width="30" height="40" fill="#b9d4df" opacity="0.6" />
          <rect x="130" y="124" width="60" height="10" fill="#6b4f3a" />
          <rect x="235" y="70" width="18" height="40" fill="#7a5a3a" />
          <circle cx="244" cy="62" r="18" fill="#4f7d4a" />
          <circle cx="234" cy="72" r="12" fill="#5f9358" />
          <rect x="40" y="56" width="50" height="14" fill="#2d3a4a" />
          <text x="65" y="66" fontSize="8" fill="#fff" textAnchor="middle" fontFamily="sans-serif">
            RECEPÇÃO
          </text>
          <rect x="0" y="0" width="320" height="180" fill="url(#cftv-vinheta2)" />
          <defs>
            <radialGradient id="cftv-vinheta2">
              <stop offset="60%" stopColor="#000" stopOpacity="0" />
              <stop offset="100%" stopColor="#000" stopOpacity="0.4" />
            </radialGradient>
          </defs>
        </svg>
      )}
      <span className="cftv-nome">{rotulo}</span>
      {online ? (
        <>
          <span className="cftv-hora">{hora}</span>
          <span className="cftv-rec">● REC</span>
        </>
      ) : (
        <span className="cftv-semvideo">
          <strong>SEM VÍDEO</strong>
          {motivo && <small>{motivo}</small>}
        </span>
      )}
    </div>
  );
}

/** A tela do gravador: 4 canais e a lista de câmeras. `local` = monitor ligado no HDMI do NVR. */
export function TelaNvr({ rede, nvrId, local }: { rede: Rede; nvrId: string; local?: boolean }) {
  const nvr = rede.dispositivos.find((x) => x.id === nvrId)!;
  const canais = nvr.nvr!.canais;
  const status = canais.map((c) => ({ c, s: cameraNoNvr(rede, nvrId, c.camera), cam: rede.dispositivos.find((x) => x.id === c.camera) }));
  const vazios = Math.max(0, 4 - canais.length);
  return (
    <div className={`cftv${local ? ' local' : ''}`}>
      <header>
        <strong>{nvr.nvr!.modelo}</strong>
        <span>{local ? 'Monitor do gravador (HDMI)' : `Visualização ao vivo · ${nvr.ip?.ip}`}</span>
      </header>
      <div className="cftv-grade">
        {status.map(({ c, s, cam }, i) => (
          <CenaCamera key={c.camera} cena={cam?.cameraIp?.cena} rotulo={`CH${i + 1} ${c.nome}`} online={s.online} motivo={s.motivo} />
        ))}
        {Array.from({ length: vazios }, (_, i) => (
          <div key={i} className="cftv-canal vazio">
            <span className="cftv-nome">CH{canais.length + i + 1}</span>
            <span className="cftv-semvideo">
              <small>canal livre</small>
            </span>
          </div>
        ))}
      </div>
      <table className="cftv-lista">
        <thead>
          <tr>
            <th>Canal</th>
            <th>Câmera</th>
            <th>Endereço</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {status.map(({ c, s }, i) => (
            <tr key={c.camera}>
              <td>CH{i + 1}</td>
              <td>{c.nome}</td>
              <td className="cftv-mono">{s.online ? s.ip : '—'}</td>
              <td className={s.online ? 'ok' : 'ruim'}>{s.online ? 'Online' : `Offline · ${s.motivo}`}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="cftv-nota">O gravador acha as câmeras pela rede (ONVIF). Para isso, câmera e gravador precisam estar na mesma VLAN, e a câmera precisa de um IP válido.</p>
    </div>
  );
}

export function PainelNvr({ rede, d }: PropsTela) {
  return <TelaNvr rede={rede} nvrId={d.id} local />;
}

/** A câmera de perto: o desenho, o LED e o adesivo com o MAC. */
export function PainelCameraIp({ rede, d }: PropsTela) {
  const c = d.cameraIp!;
  const comLink = d.ligado && rede.cabos.some((x) => x.conectado && (x.a === d.id || x.b === d.id));
  const ip = d.ip?.ip;
  return (
    <div className="cam-painel">
      <svg viewBox="0 0 220 150" className="cam-desenho" aria-hidden="true">
        <rect x="20" y="20" width="60" height="16" rx="3" fill="#cbd5e1" />
        <rect x="44" y="34" width="12" height="30" fill="#94a3b8" />
        <rect x="30" y="60" width="150" height="56" rx="14" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="2" />
        <rect x="150" y="56" width="44" height="64" rx="10" fill="#f8fafc" stroke="#94a3b8" strokeWidth="2" />
        <circle cx="178" cy="88" r="18" fill="#0f172a" />
        <circle cx="178" cy="88" r="10" fill="#1e3a5f" />
        <circle cx="174" cy="84" r="3" fill="#7dd3fc" opacity="0.8" />
        <circle cx="60" cy="88" r="4" className={comLink ? 'cam-led on' : 'cam-led'} />
        <path d="M30 100 C 10 110, 10 130, 40 140" fill="none" stroke="#1f2937" strokeWidth="5" />
      </svg>
      <div className="cam-etiqueta">
        <strong>{c.modelo}</strong>
        <span>Câmera IP bullet 4 MP · PoE 802.3af</span>
        <span className="cam-mono">MAC {d.mac.toUpperCase()}</span>
        <span className="cam-mono">S/N 2K0{d.mac.replace(/[^0-9a-f]/gi, '').slice(-6).toUpperCase()}</span>
        <span>Rede de fábrica: DHCP ativado</span>
      </div>
      <dl className="cam-estado">
        <dt>Local</dt>
        <dd>{c.local}</dd>
        <dt>Energia</dt>
        <dd>{comLink ? 'ligada pelo cabo (PoE do switch)' : 'desligada: sem cabo, sem PoE'}</dd>
        <dt>IP</dt>
        <dd className={!ip ? 'ruim' : d.ip?.apipa ? 'ruim' : 'ok'}>{!ip ? 'sem IP' : d.ip?.apipa ? `${ip} (APIPA: ninguém respondeu o DHCP)` : `${ip} (recebido por DHCP)`}</dd>
      </dl>
      <p className="win-exemplo">O MAC do adesivo é o mesmo que aparece na tabela MAC do switch: é assim que se descobre em que porta e em que VLAN a câmera caiu.</p>
    </div>
  );
}

export function PaginaCameraIp({ d }: { d: Dispositivo }) {
  return (
    <div className="cftv">
      <header>
        <strong>{d.cameraIp!.modelo}</strong>
        <span>Live view · {d.ip?.ip}</span>
      </header>
      <div className="cftv-grade um">
        <CenaCamera cena={d.cameraIp!.cena} rotulo={d.cameraIp!.local.toUpperCase()} online />
      </div>
      <p className="cftv-nota">
        Rede: DHCP · IP {d.ip?.ip} · MAC {d.mac.toUpperCase()}
      </p>
    </div>
  );
}

/** Telefone IP na mesa: a tela mostra se ele registrou no ramal. */
export function PainelTelefone({ d }: PropsTela) {
  const ok = d.ligado && !!d.ip?.ip && !d.ip.apipa;
  return (
    <div className="tel-painel">
      <svg viewBox="0 0 260 150" className="tel-desenho" aria-hidden="true">
        <rect x="10" y="40" width="240" height="100" rx="12" fill="#1f2937" />
        <rect x="16" y="20" width="56" height="116" rx="20" fill="#111827" />
        <rect x="90" y="52" width="140" height="44" rx="4" fill={ok ? '#bfe3c6' : '#9ca3af'} />
        {Array.from({ length: 12 }, (_, i) => (
          <rect key={i} x={96 + (i % 6) * 22} y={104 + Math.floor(i / 6) * 16} width="16" height="10" rx="2" fill="#374151" />
        ))}
        <text x="98" y="68" fontSize="10" fontFamily="monospace" fill="#111827">
          {ok ? `Ramal ${d.ramal}` : 'Rede...'}
        </text>
        <text x="98" y="84" fontSize="9" fontFamily="monospace" fill="#111827">
          {ok ? d.ip!.ip : 'sem IP'}
        </text>
      </svg>
      <p className="win-exemplo">{ok ? `Telefone registrado no ramal ${d.ramal}: está na VLAN de voz e pegou IP do DHCP dela.` : 'O telefone ainda não pegou IP: sem rede, ele não registra o ramal.'}</p>
    </div>
  );
}
