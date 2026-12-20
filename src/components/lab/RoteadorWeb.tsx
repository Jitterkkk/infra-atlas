import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { alternarEnergia, alternarFibra, reiniciarOnu, verOnu } from '../../lab/acoes';
import { mascaraDe } from '../../lab/ip';
import {
  adicionarEncaminhamento,
  clientesDoRoteador,
  concluirConfiguracaoRapida,
  criarSenhaAdmin,
  encadear,
  entrarNoPainel,
  ipWan,
  ligarNaPorta,
  removerEncaminhamento,
  removerReserva,
  reservarIP,
  salvarConvidados,
  salvarInternet,
  salvarWifi,
  statusWan,
} from '../../lab/painel';
import { PROVEDOR, provedorDaRede, semLuz, temLink } from '../../lab/rede';
import type { Rede, Resultado, Roteador, SegurancaWifi, WebRoteador } from '../../lab/tipos';
import { nomeDe } from './Topologia';
import type { PropsTela } from './TelasWindows';

/*
 * O roteador Wi-Fi doméstico: a traseira (portas e LEDs) e o painel web que
 * abre no navegador. O painel segue o que a maioria das marcas tem: primeiro
 * acesso criando a senha, configuração rápida, mapa da rede, Internet, Wi-Fi,
 * convidados, LAN/DHCP, redirecionamento de portas e sistema.
 */

/* ============ Senhas: força e regras ============ */

export function forcaSenha(s: string): { nivel: 0 | 1 | 2 | 3; rotulo: string } {
  const tipos = [/[a-z]/, /[A-Z]/, /\d/, /[^a-zA-Z\d]/].filter((re) => re.test(s)).length;
  if (s.length < 8) return { nivel: 0, rotulo: 'Muito curta (mínimo 8)' };
  if (s.length < 12) return { nivel: 1, rotulo: 'Fraca: use 12 ou mais caracteres' };
  if (tipos < 3) return { nivel: 2, rotulo: 'Boa: misture letras, números e símbolos' };
  return { nivel: 3, rotulo: 'Forte' };
}

function MedidorSenha({ senha }: { senha: string }) {
  if (!senha) return null;
  const f = forcaSenha(senha);
  return (
    <div className={`rw-forca n${f.nivel}`} aria-live="polite">
      <span className="rw-forca-barra">
        <span />
        <span />
        <span />
      </span>
      {f.rotulo}
    </div>
  );
}

function CampoSenha({ valor, mudar, id, placeholder }: { valor: string; mudar: (s: string) => void; id: string; placeholder?: string }) {
  const [ver, setVer] = useState(false);
  return (
    <span className="rw-senha">
      <input id={id} type={ver ? 'text' : 'password'} value={valor} onChange={(e) => mudar(e.target.value)} placeholder={placeholder} autoComplete="new-password" />
      <button type="button" onClick={() => setVer(!ver)} aria-label={ver ? 'Esconder a senha' : 'Mostrar a senha'}>
        {ver ? 'ocultar' : 'mostrar'}
      </button>
    </span>
  );
}

const SEGURANCA: [SegurancaWifi, string][] = [
  ['wpa2-wpa3', 'WPA2/WPA3-Personal (recomendado)'],
  ['wpa3', 'WPA3-Personal'],
  ['wpa2', 'WPA2-Personal (AES)'],
  ['wep', 'WEP'],
  ['aberta', 'Sem segurança'],
];

const CANAIS_2G = ['auto', 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] as const;
const CANAIS_5G = ['auto', 36, 40, 44, 48, 149, 153, 157, 161] as const;

/* ============ Ícones do painel ============ */

const ICONE_PAINEL: Record<string, ReactNode> = {
  mapa: <path d="M3 12h4m10 0h4M12 3v4m0 10v4M7 12a5 5 0 1 0 10 0 5 5 0 1 0-10 0" />,
  rapida: <path d="m4 20 10-10M14 4v3m0 6v3m-7-9h3m6 0h3m-2.5-4.5-2 2m-5 0-2-2" />,
  internet: <path d="M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18Zm-9 9h18M12 3c2.5 2.7 3.6 5.7 3.6 9s-1.1 6.3-3.6 9c-2.5-2.7-3.6-5.7-3.6-9S9.5 5.7 12 3" />,
  wifi: <path d="M2.5 9a14 14 0 0 1 19 0M5.8 12.4a9.3 9.3 0 0 1 12.4 0M9.1 15.8a4.6 4.6 0 0 1 5.8 0M12 19.5h.01" />,
  convidados: <path d="M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm-6 9a6 6 0 0 1 12 0m1.5-9a3 3 0 1 0 0-6m2.5 15a5 5 0 0 0-3-4.6" />,
  lan: <path d="M9 3h6v5H9zM3 16h6v5H3zm12 0h6v5h-6zM12 8v4M6 16v-4h12v4" />,
  portas: <path d="M4 7h11m0 0-3-3m3 3-3 3M20 17H9m0 0 3-3m-3 3 3 3" />,
  sistema: <path d="M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Zm7.4 3a7.4 7.4 0 0 0-.1-1.3l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-2.2-1.3L14.4 2h-4.8l-.3 2.4a7.6 7.6 0 0 0-2.2 1.3l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 0 0 0 2.6l-2 1.6 2 3.4 2.4-1a7.6 7.6 0 0 0 2.2 1.3l.3 2.4h4.8l.3-2.4a7.6 7.6 0 0 0 2.2-1.3l2.4 1 2-3.4-2-1.6c.1-.4.1-.9.1-1.3Z" />,
  sair: <path d="M14 4h5v16h-5M10 8l-4 4 4 4M6 12h10" />,
};

function IconeP({ nome }: { nome: string }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONE_PAINEL[nome]}
    </svg>
  );
}

function Logo({ web }: { web: WebRoteador }) {
  return (
    <span className="rw-logo">
      <svg viewBox="0 0 32 32" width="26" height="26" aria-hidden="true">
        <circle cx="16" cy="16" r="15" fill="currentColor" opacity=".18" />
        <path d="M8 21 16 7l8 14M11 16.5h10" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span>
        <strong>{web.marca.toLowerCase()}</strong>
        <small>{web.modelo}</small>
      </span>
    </span>
  );
}

/* ============ Painel web ============ */

export interface PropsPainel {
  rede: Rede;
  rtId: string;
  origem: string;
  agir: (res: Resultado) => void;
  logado: boolean;
  setLogado: (v: boolean) => void;
}

type Secao = 'mapa' | 'rapida' | 'internet' | 'wifi' | 'convidados' | 'lan' | 'portas' | 'sistema';

const MENU: [Secao, string][] = [
  ['mapa', 'Mapa da rede'],
  ['rapida', 'Configuração rápida'],
  ['internet', 'Internet'],
  ['wifi', 'Wi-Fi'],
  ['convidados', 'Rede de convidados'],
  ['lan', 'LAN e DHCP'],
  ['portas', 'Redirecionar portas'],
  ['sistema', 'Sistema'],
];

export function PainelRoteador({ rede, rtId, origem, agir, logado, setLogado }: PropsPainel) {
  const rt = rede.dispositivos.find((x) => x.id === rtId)!;
  const cfg = rt.roteador!;
  const web = cfg.web!;
  const [secao, setSecao] = useState<Secao>(web.configurado ? 'mapa' : 'rapida');

  if (!web.senhaAdmin) {
    return (
      <PrimeiroAcesso
        web={web}
        criar={() => {
          agir(criarSenhaAdmin(rede, rtId, origem));
          setLogado(true);
          setSecao(web.configurado ? 'mapa' : 'rapida');
        }}
      />
    );
  }
  if (!logado) {
    return (
      <Login
        web={web}
        entrar={() => {
          agir(entrarNoPainel(rede, rtId, origem));
          setLogado(true);
        }}
      />
    );
  }

  const corpo: Record<Secao, ReactNode> = {
    mapa: <MapaDaRede rede={rede} rtId={rtId} irPara={setSecao} />,
    rapida: <ConfiguracaoRapida rede={rede} rtId={rtId} agir={agir} irPara={setSecao} />,
    internet: <SecaoInternet rede={rede} rtId={rtId} agir={agir} />,
    wifi: <SecaoWifi rede={rede} rtId={rtId} agir={agir} />,
    convidados: <SecaoConvidados rede={rede} rtId={rtId} agir={agir} />,
    lan: <SecaoLan rede={rede} rtId={rtId} agir={agir} />,
    portas: <SecaoPortas rede={rede} rtId={rtId} agir={agir} />,
    sistema: <SecaoSistema web={web} />,
  };

  return (
    <div className="rw">
      <header className="rw-topo">
        <Logo web={web} />
        <span className="rw-topo-info">
          Firmware {web.firmware}
          <button type="button" onClick={() => setLogado(false)}>
            <IconeP nome="sair" /> Sair
          </button>
        </span>
      </header>
      <div className="rw-corpo">
        <nav className="rw-menu" aria-label="Menu do roteador">
          {MENU.map(([id, rotulo]) => (
            <button key={id} type="button" className={secao === id ? 'ativo' : ''} onClick={() => setSecao(id)}>
              <IconeP nome={id} /> <span>{rotulo}</span>
            </button>
          ))}
        </nav>
        <main className="rw-conteudo">{corpo[secao]}</main>
      </div>
    </div>
  );
}

function PrimeiroAcesso({ web, criar }: { web: WebRoteador; criar: () => void }) {
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [erro, setErro] = useState('');
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    if (a.length < 8) return setErro('A senha precisa ter pelo menos 8 caracteres.');
    if (/^(admin|12345678|password|senha123)$/i.test(a)) return setErro('Essa senha é das primeiras que um invasor testa. Escolha outra.');
    if (a !== b) return setErro('As duas senhas não são iguais.');
    criar();
  };
  return (
    <div className="rw rw-centro">
      <form className="rw-cartao-login" onSubmit={enviar}>
        <Logo web={web} />
        <h3>Bem-vindo! Crie a senha de administrador</h3>
        <p>É ela que protege este painel. Sem ela, qualquer pessoa na sua rede poderia mudar o Wi-Fi ou ver quem está conectado.</p>
        <label htmlFor="rw-nova">Nova senha</label>
        <CampoSenha id="rw-nova" valor={a} mudar={setA} />
        <MedidorSenha senha={a} />
        <label htmlFor="rw-conf">Confirme a senha</label>
        <CampoSenha id="rw-conf" valor={b} mudar={setB} />
        {erro && <p className="rw-erro">{erro}</p>}
        <button type="submit" className="rw-botao">
          Vamos começar
        </button>
        <small className="rw-lab">Guarde a senha no cofre de senhas da empresa, junto com o nome do cliente.</small>
      </form>
    </div>
  );
}

function Login({ web, entrar }: { web: WebRoteador; entrar: () => void }) {
  const [s, setS] = useState('');
  const [erro, setErro] = useState('');
  return (
    <div className="rw rw-centro">
      <form
        className="rw-cartao-login"
        onSubmit={(e) => {
          e.preventDefault();
          if (s.length < 8) return setErro('Senha incorreta.');
          entrar();
        }}
      >
        <Logo web={web} />
        <h3>Senha do administrador</h3>
        <CampoSenha id="rw-login" valor={s} mudar={setS} />
        {erro && <p className="rw-erro">{erro}</p>}
        <button type="submit" className="rw-botao">
          Entrar
        </button>
        <small className="rw-lab">No laboratório, qualquer senha com 8 ou mais caracteres entra.</small>
      </form>
    </div>
  );
}

/* ---- peças comuns ---- */

function Cartao({ titulo, children, extra }: { titulo: string; children: ReactNode; extra?: ReactNode }) {
  return (
    <section className="rw-cartao">
      <header>
        <h4>{titulo}</h4>
        {extra}
      </header>
      {children}
    </section>
  );
}

function Linha({ rotulo, children, para }: { rotulo: string; children: ReactNode; para?: string }) {
  return (
    <div className="rw-linha">
      <label htmlFor={para}>{rotulo}</label>
      <div>{children}</div>
    </div>
  );
}

function Chave({ ligada, mudar, rotulo }: { ligada: boolean; mudar: (v: boolean) => void; rotulo: string }) {
  return (
    <button type="button" role="switch" aria-checked={ligada} aria-label={rotulo} className={`rw-chave${ligada ? ' ligada' : ''}`} onClick={() => mudar(!ligada)}>
      <span />
    </button>
  );
}

function Aviso({ tipo, children }: { tipo: 'ok' | 'erro' | 'alerta' | 'info'; children: ReactNode }) {
  return <div className={`rw-aviso ${tipo}`}>{children}</div>;
}

function useSalvo(): [string, (t: string) => void] {
  const [msg, setMsg] = useState('');
  useEffect(() => {
    if (!msg) return;
    const t = window.setTimeout(() => setMsg(''), 3500);
    return () => window.clearTimeout(t);
  }, [msg]);
  return [msg, setMsg];
}

const STATUS_WAN: Record<string, { texto: string; classe: string }> = {
  conectado: { texto: 'Conectado', classe: 'ok' },
  'falha-autenticacao': { texto: 'Falha na autenticação PPPoE', classe: 'erro' },
  'sem-resposta': { texto: 'Desconectado', classe: 'erro' },
};

function descricaoWan(rede: Rede, rtId: string, cfg: Roteador): string {
  const st = statusWan(rede, rtId);
  if (!temLink(rede, rtId, 'WAN')) return 'Cabo desconectado da porta WAN.';
  if (st === 'conectado') return '';
  if (cfg.pppoe && st === 'falha-autenticacao') return 'O provedor recusou o usuário ou a senha. Confira os dados do contrato.';
  if (provedorDaRede(rede).modo === 'pppoe' && !cfg.pppoe) return 'O provedor não respondeu ao pedido de IP dinâmico. Este link pede PPPoE (usuário e senha).';
  if (cfg.pppoe && provedorDaRede(rede).modo === 'pppoe')
    return 'Sem resposta do servidor PPPoE. Verifique o cabo da porta WAN e o modem/ONU do provedor.';
  return 'O provedor não respondeu.';
}

/* ---- Mapa da rede ---- */

function MapaDaRede({ rede, rtId, irPara }: { rede: Rede; rtId: string; irPara: (s: Secao) => void }) {
  const rt = rede.dispositivos.find((x) => x.id === rtId)!;
  const cfg = rt.roteador!;
  const web = cfg.web!;
  const st = statusWan(rede, rtId);
  const ok = st === 'conectado';
  const clientes = clientesDoRoteador(rede, rtId);
  const lan = cfg.enderecos.find((e) => e.interface === 'LAN');
  const motivo = descricaoWan(rede, rtId, cfg);
  return (
    <>
      <div className="rw-mapa">
        <button type="button" className={`rw-mapa-no ${ok ? 'ok' : 'erro'}`} onClick={() => irPara('internet')}>
          <IconeP nome="internet" />
          <strong>Internet</strong>
          <span>{STATUS_WAN[st]?.texto ?? st}</span>
        </button>
        <span className={`rw-mapa-linha ${ok ? 'ok' : 'erro'}`}>{!ok && <b aria-hidden="true">×</b>}</span>
        <div className="rw-mapa-no roteador">
          <IconeP nome="lan" />
          <strong>Roteador</strong>
          <span>{lan?.ip}</span>
        </div>
        <span className="rw-mapa-linha ok" />
        <button type="button" className="rw-mapa-no" onClick={() => irPara('lan')}>
          <IconeP nome="convidados" />
          <strong>Clientes</strong>
          <span>{clientes.length} conectado(s)</span>
        </button>
      </div>
      {motivo && <Aviso tipo="erro">{motivo}</Aviso>}
      <div className="rw-grade">
        <Cartao titulo="Internet">
          <dl className="rw-dados">
            <dt>Status</dt>
            <dd>
              <span className={`rw-selo ${STATUS_WAN[st]?.classe}`}>{STATUS_WAN[st]?.texto}</span>
            </dd>
            <dt>Tipo de conexão</dt>
            <dd>{web.wan === 'pppoe' ? 'PPPoE' : web.wan === 'dhcp' ? 'IP dinâmico' : 'IP estático'}</dd>
            <dt>Endereço IP</dt>
            <dd>{ipWan(cfg) ?? '0.0.0.0'}</dd>
            <dt>Gateway</dt>
            <dd>{ok ? PROVEDOR.gateway : '0.0.0.0'}</dd>
            <dt>DNS</dt>
            <dd>{ok ? PROVEDOR.dns.join(' / ') : '0.0.0.0'}</dd>
          </dl>
        </Cartao>
        <Cartao titulo="Roteador">
          <dl className="rw-dados">
            <dt>Modelo</dt>
            <dd>
              {web.marca} {web.modelo}
            </dd>
            <dt>IP da LAN</dt>
            <dd>
              {lan?.ip} / {lan && mascaraDe(lan.prefixo)}
            </dd>
            <dt>MAC</dt>
            <dd>{rt.mac.toUpperCase()}</dd>
            <dt>Wi-Fi 2,4 GHz</dt>
            <dd>{web.wifi.ativo ? web.wifi.ssid2g : 'desligado'}</dd>
            <dt>Wi-Fi 5 GHz</dt>
            <dd>{web.wifi.ativo ? web.wifi.ssid5g : 'desligado'}</dd>
          </dl>
        </Cartao>
      </div>
      <Cartao titulo={`Clientes conectados (${clientes.length})`}>
        <TabelaClientes clientes={clientes} />
      </Cartao>
    </>
  );
}

function TabelaClientes({ clientes, reservar }: { clientes: ReturnType<typeof clientesDoRoteador>; reservar?: (c: ReturnType<typeof clientesDoRoteador>[number]) => void }) {
  if (!clientes.length) return <p className="rw-vazio">Nenhum aparelho pegou IP do roteador ainda.</p>;
  return (
    <div className="rw-tabela-rolagem">
      <table className="rw-tabela">
        <thead>
          <tr>
            <th>Nome</th>
            <th>Endereço IP</th>
            <th>MAC</th>
            <th>Conexão</th>
            {reservar && <th />}
          </tr>
        </thead>
        <tbody>
          {clientes.map((c) => (
            <tr key={c.mac}>
              <td>{nomeDe(c.disp)}</td>
              <td>{c.ip}</td>
              <td className="rw-mono">{c.mac.toUpperCase()}</td>
              <td>{c.conexao}</td>
              {reservar && (
                <td>
                  <button type="button" className="rw-botao pequeno secundario" onClick={() => reservar(c)}>
                    Reservar IP
                  </button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ---- Configuração rápida ---- */

function ConfiguracaoRapida({ rede, rtId, agir, irPara }: { rede: Rede; rtId: string; agir: (r: Resultado) => void; irPara: (s: Secao) => void }) {
  const cfg = rede.dispositivos.find((x) => x.id === rtId)!.roteador!;
  const web = cfg.web!;
  const [passo, setPasso] = useState(0);
  const [modo, setModo] = useState<WebRoteador['wan']>(web.wan);
  const [usuario, setUsuario] = useState(cfg.pppoe?.usuario ?? '');
  const [senhaPppoe, setSenhaPppoe] = useState('');
  const [detectando, setDetectando] = useState(false);
  const [detectado, setDetectado] = useState('');
  const [ssid2, setSsid2] = useState(web.wifi.ssid2g);
  const [ssid5, setSsid5] = useState(web.wifi.ssid5g);
  const [senhaWifi, setSenhaWifi] = useState('');
  const [seg, setSeg] = useState<SegurancaWifi>('wpa2-wpa3');
  const [erro, setErro] = useState('');
  const [salvo, setSalvo] = useState(false);
  const passos = ['Fuso horário', 'Internet', 'Wi-Fi', 'Resumo'];

  useEffect(() => {
    if (!detectando) return;
    const t = window.setTimeout(() => {
      setDetectando(false);
      if (!temLink(rede, rtId, 'WAN')) return setDetectado('sem-cabo');
      const m = provedorDaRede(rede).modo;
      const novo = m === 'pppoe' ? 'pppoe' : m === 'fixo' ? 'estatico' : 'dhcp';
      setModo(novo);
      setDetectado(novo);
    }, 1400);
    return () => window.clearTimeout(t);
  }, [detectando, rede, rtId]);

  const avancar = () => {
    setErro('');
    if (passo === 1) {
      if (modo === 'pppoe' && (!usuario.trim() || !senhaPppoe)) return setErro('Preencha o usuário e a senha do PPPoE (estão no contrato).');
      if (modo === 'estatico') return setErro('Este link não usa IP estático. Use "Detectar automaticamente".');
    }
    if (passo === 2) {
      if (!ssid2.trim() || !ssid5.trim() || ssid2.length > 32 || ssid5.length > 32) return setErro('O nome da rede (SSID) precisa ter de 1 a 32 caracteres.');
      if (senhaWifi.length < 8) return setErro('A senha do Wi-Fi precisa ter pelo menos 8 caracteres (regra do WPA2).');
    }
    setPasso(passo + 1);
  };

  const salvar = () => {
    agir(
      encadear(rede, [
        (r) => salvarInternet(r, rtId, { modo, usuario, temSenha: !!senhaPppoe }),
        (r) => salvarWifi(r, rtId, { ssid2g: ssid2.trim(), ssid5g: ssid5.trim(), senha: senhaWifi, seguranca: seg, ativo: true }),
        (r) => concluirConfiguracaoRapida(r, rtId),
      ]),
    );
    setSalvo(true);
  };

  if (salvo) {
    const st = statusWan(rede, rtId);
    return (
      <Cartao titulo="Configuração rápida concluída">
        <div className="rw-fim-rapida">
          <div className={`rw-resultado ${st === 'conectado' ? 'ok' : 'erro'}`}>
            <IconeP nome="internet" />
            <span>
              <strong>Internet: {STATUS_WAN[st]?.texto}</strong>
              <small>{st === 'conectado' ? `IP público ${ipWan(cfg)}` : descricaoWan(rede, rtId, cfg)}</small>
            </span>
          </div>
          <div className="rw-resultado ok">
            <IconeP nome="wifi" />
            <span>
              <strong>Wi-Fi: {web.wifi.ssid2g}</strong>
              <small>e {web.wifi.ssid5g} (5 GHz)</small>
            </span>
          </div>
        </div>
        <div className="rw-botoes">
          {st !== 'conectado' && (
            <button type="button" className="rw-botao secundario" onClick={() => { setSalvo(false); setPasso(1); }}>
              Voltar e corrigir a internet
            </button>
          )}
          <button type="button" className="rw-botao" onClick={() => irPara('mapa')}>
            Ir para o mapa da rede
          </button>
        </div>
      </Cartao>
    );
  }

  return (
    <Cartao titulo="Configuração rápida">
      <ol className="rw-passos">
        {passos.map((p, i) => (
          <li key={p} className={i < passo ? 'feito' : i === passo ? 'atual' : ''}>
            <span>{i + 1}</span> {p}
          </li>
        ))}
      </ol>

      {passo === 0 && (
        <div className="rw-form">
          <Linha rotulo="Fuso horário" para="rw-fuso">
            <select id="rw-fuso" defaultValue="-3">
              <option value="-3">(GMT-03:00) Brasília</option>
              <option value="-4">(GMT-04:00) Manaus</option>
              <option value="-5">(GMT-05:00) Rio Branco</option>
            </select>
          </Linha>
          <p className="rw-nota">A hora certa importa para os logs e para agendar o Wi-Fi e o controle dos pais.</p>
        </div>
      )}

      {passo === 1 && (
        <div className="rw-form">
          <Linha rotulo="Tipo de conexão">
            <div className="rw-opcoes">
              {(
                [
                  ['dhcp', 'IP dinâmico', 'O provedor entrega o IP sozinho (cabo, alguns modems).'],
                  ['estatico', 'IP estático', 'Links empresariais com IP fixo.'],
                  ['pppoe', 'PPPoE', 'Fibra e ADSL: usuário e senha do contrato.'],
                ] as const
              ).map(([v, t, d]) => (
                <label key={v} className={`rw-opcao${modo === v ? ' marcada' : ''}`}>
                  <input type="radio" name="rw-modo" checked={modo === v} onChange={() => setModo(v)} />
                  <strong>{t}</strong>
                  <small>{d}</small>
                </label>
              ))}
            </div>
          </Linha>
          <div className="rw-detectar">
            <button type="button" className="rw-botao secundario" disabled={detectando} onClick={() => { setDetectado(''); setDetectando(true); }}>
              {detectando ? 'Detectando...' : 'Detectar automaticamente'}
            </button>
            {detectando && <span className="rw-giro" aria-hidden="true" />}
            {detectado === 'sem-cabo' && <Aviso tipo="erro">Nenhum cabo na porta WAN. Ligue o cabo da ONU/modem na porta azul (WAN) do roteador.</Aviso>}
            {detectado && detectado !== 'sem-cabo' && <Aviso tipo="ok">Tipo detectado: {detectado === 'pppoe' ? 'PPPoE' : detectado === 'dhcp' ? 'IP dinâmico' : 'IP estático'}.</Aviso>}
          </div>
          {modo === 'pppoe' && (
            <>
              <Linha rotulo="Usuário" para="rw-user">
                <input id="rw-user" value={usuario} onChange={(e) => setUsuario(e.target.value)} placeholder="como está no contrato" autoComplete="off" />
              </Linha>
              <Linha rotulo="Senha" para="rw-pass">
                <CampoSenha id="rw-pass" valor={senhaPppoe} mudar={setSenhaPppoe} />
              </Linha>
            </>
          )}
        </div>
      )}

      {passo === 2 && (
        <div className="rw-form">
          <Linha rotulo="Nome da rede 2,4 GHz" para="rw-s2">
            <input id="rw-s2" value={ssid2} onChange={(e) => setSsid2(e.target.value)} maxLength={32} />
          </Linha>
          <Linha rotulo="Nome da rede 5 GHz" para="rw-s5">
            <input id="rw-s5" value={ssid5} onChange={(e) => setSsid5(e.target.value)} maxLength={32} />
          </Linha>
          <Linha rotulo="Segurança" para="rw-seg">
            <select id="rw-seg" value={seg} onChange={(e) => setSeg(e.target.value as SegurancaWifi)}>
              {SEGURANCA.filter(([v]) => v !== 'aberta' && v !== 'wep').map(([v, t]) => (
                <option key={v} value={v}>
                  {t}
                </option>
              ))}
            </select>
          </Linha>
          <Linha rotulo="Senha do Wi-Fi" para="rw-sw">
            <CampoSenha id="rw-sw" valor={senhaWifi} mudar={setSenhaWifi} />
            <MedidorSenha senha={senhaWifi} />
          </Linha>
          <p className="rw-nota">A mesma senha vale para as duas redes. O 2,4 GHz chega mais longe; o 5 GHz é mais rápido perto do roteador.</p>
        </div>
      )}

      {passo === 3 && (
        <dl className="rw-dados rw-resumo">
          <dt>Internet</dt>
          <dd>{modo === 'pppoe' ? `PPPoE, usuário ${usuario}` : modo === 'dhcp' ? 'IP dinâmico' : 'IP estático'}</dd>
          <dt>Wi-Fi 2,4 GHz</dt>
          <dd>{ssid2}</dd>
          <dt>Wi-Fi 5 GHz</dt>
          <dd>{ssid5}</dd>
          <dt>Segurança</dt>
          <dd>{SEGURANCA.find(([v]) => v === seg)?.[1]}</dd>
          <dt>Senha do Wi-Fi</dt>
          <dd>{'•'.repeat(senhaWifi.length)}</dd>
        </dl>
      )}

      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      <div className="rw-botoes">
        {passo > 0 && (
          <button type="button" className="rw-botao secundario" onClick={() => { setErro(''); setPasso(passo - 1); }}>
            Voltar
          </button>
        )}
        {passo < 3 ? (
          <button type="button" className="rw-botao" onClick={avancar}>
            Próximo
          </button>
        ) : (
          <button type="button" className="rw-botao" onClick={salvar}>
            Salvar
          </button>
        )}
      </div>
    </Cartao>
  );
}

/* ---- Internet ---- */

function SecaoInternet({ rede, rtId, agir }: { rede: Rede; rtId: string; agir: (r: Resultado) => void }) {
  const cfg = rede.dispositivos.find((x) => x.id === rtId)!.roteador!;
  const web = cfg.web!;
  const [modo, setModo] = useState<WebRoteador['wan']>(web.wan);
  const [usuario, setUsuario] = useState(cfg.pppoe?.usuario ?? '');
  const [senha, setSenha] = useState('');
  const [msg, setMsg] = useSalvo();
  const [erro, setErro] = useState('');
  const st = statusWan(rede, rtId);
  const motivo = descricaoWan(rede, rtId, cfg);
  const salvar = (e: FormEvent) => {
    e.preventDefault();
    setErro('');
    if (modo === 'pppoe' && (!usuario.trim() || !senha)) return setErro('Preencha o usuário e a senha do PPPoE.');
    if (modo === 'estatico') return setErro('Este link não usa IP estático.');
    agir(salvarInternet(rede, rtId, { modo, usuario, temSenha: !!senha }));
    setMsg('Configurações salvas. Conectando...');
  };
  return (
    <Cartao titulo="Internet (WAN)" extra={<span className={`rw-selo ${STATUS_WAN[st]?.classe}`}>{STATUS_WAN[st]?.texto}</span>}>
      <form className="rw-form" onSubmit={salvar}>
        <Linha rotulo="Tipo de conexão" para="rw-wan">
          <select id="rw-wan" value={modo} onChange={(e) => setModo(e.target.value as WebRoteador['wan'])}>
            <option value="dhcp">IP dinâmico</option>
            <option value="estatico">IP estático</option>
            <option value="pppoe">PPPoE</option>
          </select>
        </Linha>
        {modo === 'pppoe' && (
          <>
            <Linha rotulo="Usuário" para="rw-iu">
              <input id="rw-iu" value={usuario} onChange={(e) => setUsuario(e.target.value)} autoComplete="off" />
            </Linha>
            <Linha rotulo="Senha" para="rw-is">
              <CampoSenha id="rw-is" valor={senha} mudar={setSenha} placeholder={cfg.pppoe?.temSenha ? '(salva: digite de novo para trocar)' : ''} />
            </Linha>
          </>
        )}
        <dl className="rw-dados">
          <dt>Endereço IP</dt>
          <dd>{ipWan(cfg) ?? '0.0.0.0'}</dd>
          <dt>Gateway</dt>
          <dd>{st === 'conectado' ? PROVEDOR.gateway : '0.0.0.0'}</dd>
          <dt>DNS</dt>
          <dd>{st === 'conectado' ? PROVEDOR.dns.join(' / ') : '0.0.0.0'}</dd>
        </dl>
        {motivo && <Aviso tipo="erro">{motivo}</Aviso>}
        {erro && <Aviso tipo="erro">{erro}</Aviso>}
        {msg && <Aviso tipo="ok">{msg}</Aviso>}
        <div className="rw-botoes">
          <button type="submit" className="rw-botao">
            Salvar
          </button>
        </div>
      </form>
    </Cartao>
  );
}

/* ---- Wi-Fi ---- */

function SecaoWifi({ rede, rtId, agir }: { rede: Rede; rtId: string; agir: (r: Resultado) => void }) {
  const web = rede.dispositivos.find((x) => x.id === rtId)!.roteador!.web!;
  const [w, setW] = useState(web.wifi);
  const [msg, setMsg] = useSalvo();
  const [erro, setErro] = useState('');
  const mudar = (parcial: Partial<WebRoteador['wifi']>) => setW((x) => ({ ...x, ...parcial }));
  const salvar = (e: FormEvent) => {
    e.preventDefault();
    setErro('');
    if (!w.ssid2g.trim() || !w.ssid5g.trim()) return setErro('O nome da rede não pode ficar vazio.');
    if (w.seguranca !== 'aberta' && w.senha.length < 8) return setErro('A senha precisa ter pelo menos 8 caracteres.');
    const novo = { ...w, ssid2g: w.ssid2g.trim(), ssid5g: w.ssid5g.trim() };
    const derruba =
      !novo.ativo ||
      novo.ssid2g !== web.wifi.ssid2g ||
      novo.ssid5g !== web.wifi.ssid5g ||
      novo.senha !== web.wifi.senha ||
      novo.seguranca !== web.wifi.seguranca;
    agir(salvarWifi(rede, rtId, novo));
    setMsg(derruba ? 'Wi-Fi salvo. Quem usava a senha ou o nome antigo vai precisar conectar de novo.' : 'Configurações salvas.');
  };
  const inseguro = w.seguranca === 'aberta' || w.seguranca === 'wep';
  return (
    <form onSubmit={salvar}>
      <Cartao titulo="Rede sem fio" extra={<Chave ligada={w.ativo} mudar={(v) => mudar({ ativo: v })} rotulo="Wi-Fi ligado" />}>
        <div className="rw-bandas">
          <div>
            <h5>2,4 GHz</h5>
            <Linha rotulo="Nome da rede (SSID)" para="rw-w2">
              <input id="rw-w2" value={w.ssid2g} onChange={(e) => mudar({ ssid2g: e.target.value })} maxLength={32} />
            </Linha>
            <Linha rotulo="Canal" para="rw-c2">
              <select id="rw-c2" value={String(w.canal2g)} onChange={(e) => mudar({ canal2g: e.target.value === 'auto' ? 'auto' : Number(e.target.value) })}>
                {CANAIS_2G.map((c) => (
                  <option key={c} value={c}>
                    {c === 'auto' ? 'Automático' : c}
                  </option>
                ))}
              </select>
            </Linha>
          </div>
          <div>
            <h5>5 GHz</h5>
            <Linha rotulo="Nome da rede (SSID)" para="rw-w5">
              <input id="rw-w5" value={w.ssid5g} onChange={(e) => mudar({ ssid5g: e.target.value })} maxLength={32} />
            </Linha>
            <Linha rotulo="Canal" para="rw-c5">
              <select id="rw-c5" value={String(w.canal5g)} onChange={(e) => mudar({ canal5g: e.target.value === 'auto' ? 'auto' : Number(e.target.value) })}>
                {CANAIS_5G.map((c) => (
                  <option key={c} value={c}>
                    {c === 'auto' ? 'Automático' : c}
                  </option>
                ))}
              </select>
            </Linha>
          </div>
        </div>
        <Linha rotulo="Segurança" para="rw-ws">
          <select id="rw-ws" value={w.seguranca} onChange={(e) => mudar({ seguranca: e.target.value as SegurancaWifi })}>
            {SEGURANCA.map(([v, t]) => (
              <option key={v} value={v}>
                {t}
              </option>
            ))}
          </select>
        </Linha>
        {inseguro && (
          <Aviso tipo="erro">
            {w.seguranca === 'wep' ? 'WEP é quebrado em minutos com ferramentas gratuitas.' : 'Rede aberta: qualquer um entra e o tráfego vai sem criptografia.'} Use WPA2 ou WPA3.
          </Aviso>
        )}
        {w.seguranca !== 'aberta' && (
          <Linha rotulo="Senha" para="rw-wp">
            <CampoSenha id="rw-wp" valor={w.senha} mudar={(s) => mudar({ senha: s })} />
            <MedidorSenha senha={w.senha} />
          </Linha>
        )}
      </Cartao>
      <Cartao titulo="WPS" extra={<Chave ligada={w.wps} mudar={(v) => mudar({ wps: v })} rotulo="WPS ligado" />}>
        <p className="rw-nota">
          O WPS deixa um aparelho entrar apertando o botão do roteador ou digitando um PIN de 8 dígitos. O PIN pode ser descoberto por força bruta em poucas horas.
          Deixe <strong>desligado</strong>.
        </p>
        {w.wps && <Aviso tipo="alerta">WPS ligado. PIN do roteador: 7184 5223.</Aviso>}
      </Cartao>
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      {msg && <Aviso tipo="ok">{msg}</Aviso>}
      <div className="rw-botoes">
        <button type="submit" className="rw-botao">
          Salvar
        </button>
      </div>
    </form>
  );
}

/* ---- Convidados ---- */

function SecaoConvidados({ rede, rtId, agir }: { rede: Rede; rtId: string; agir: (r: Resultado) => void }) {
  const web = rede.dispositivos.find((x) => x.id === rtId)!.roteador!.web!;
  const [c, setC] = useState(web.convidados);
  const [msg, setMsg] = useSalvo();
  const [erro, setErro] = useState('');
  const salvar = (e: FormEvent) => {
    e.preventDefault();
    setErro('');
    if (c.ativo && !c.ssid.trim()) return setErro('Dê um nome para a rede de convidados.');
    if (c.ativo && c.senha && c.senha.length < 8) return setErro('A senha precisa ter pelo menos 8 caracteres (ou deixe em branco para rede aberta).');
    agir(salvarConvidados(rede, rtId, { ...c, ssid: c.ssid.trim() }));
    setMsg(c.ativo ? 'Rede de convidados ligada.' : 'Rede de convidados desligada.');
  };
  return (
    <form onSubmit={salvar}>
      <Cartao titulo="Rede de convidados" extra={<Chave ligada={c.ativo} mudar={(v) => setC({ ...c, ativo: v })} rotulo="Rede de convidados ligada" />}>
        <div className="rw-isolamento" aria-hidden="true">
          <div className="rw-bolha">
            <strong>Rede da empresa</strong>
            <span>PCs, impressora, câmeras</span>
          </div>
          <div className={`rw-muro${c.acessoLocal ? ' aberto' : ''}`}>{c.acessoLocal ? 'sem barreira' : 'bloqueado'}</div>
          <div className="rw-bolha convidado">
            <strong>Convidados</strong>
            <span>{c.acessoLocal ? 'internet e rede local' : 'só internet'}</span>
          </div>
        </div>
        <div className={`rw-form${c.ativo ? '' : ' inativo'}`}>
          <Linha rotulo="Nome da rede (SSID)" para="rw-gn">
            <input id="rw-gn" value={c.ssid} onChange={(e) => setC({ ...c, ssid: e.target.value })} maxLength={32} disabled={!c.ativo} />
          </Linha>
          <Linha rotulo="Senha" para="rw-gs">
            <CampoSenha id="rw-gs" valor={c.senha} mudar={(s) => setC({ ...c, senha: s })} />
          </Linha>
          <label className="rw-check">
            <input type="checkbox" checked={c.acessoLocal} onChange={(e) => setC({ ...c, acessoLocal: e.target.checked })} disabled={!c.ativo} />
            Permitir que convidados acessem a rede local
          </label>
          {c.acessoLocal && <Aviso tipo="alerta">Com isso marcado, o celular de um visitante enxerga os computadores, a impressora e as câmeras da empresa.</Aviso>}
        </div>
      </Cartao>
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      {msg && <Aviso tipo="ok">{msg}</Aviso>}
      <div className="rw-botoes">
        <button type="submit" className="rw-botao">
          Salvar
        </button>
      </div>
    </form>
  );
}

/* ---- LAN e DHCP ---- */

function SecaoLan({ rede, rtId, agir }: { rede: Rede; rtId: string; agir: (r: Resultado) => void }) {
  const cfg = rede.dispositivos.find((x) => x.id === rtId)!.roteador!;
  const lan = cfg.enderecos.find((e) => e.interface === 'LAN')!;
  const pool = cfg.pools.find((p) => p.nome === 'lan');
  const clientes = clientesDoRoteador(rede, rtId).filter((c) => c.conexao !== 'Wi-Fi convidados');
  const [mac, setMac] = useState('');
  const [ip, setIp] = useState('');
  const [nome, setNome] = useState('');
  const [erro, setErro] = useState('');
  const [msg, setMsg] = useSalvo();
  const adicionar = (e: FormEvent) => {
    e.preventDefault();
    const res = reservarIP(rede, rtId, mac, ip.trim(), nome);
    if (res.erro) return setErro(res.erro);
    setErro('');
    agir(res);
    setMsg(`Reserva salva: ${mac.toUpperCase()} → ${ip}. O aparelho recebe esse IP na próxima vez que pedir (reinicie ou reconecte).`);
    setMac('');
    setIp('');
    setNome('');
  };
  return (
    <>
      <Cartao titulo="LAN">
        <dl className="rw-dados">
          <dt>IP do roteador</dt>
          <dd>{lan.ip}</dd>
          <dt>Máscara</dt>
          <dd>{mascaraDe(lan.prefixo)}</dd>
        </dl>
      </Cartao>
      <Cartao titulo="Servidor DHCP" extra={<span className="rw-selo ok">Ativado</span>}>
        <dl className="rw-dados">
          <dt>Faixa de endereços</dt>
          <dd>
            {pool?.inicio} a {pool?.fim}
          </dd>
          <dt>Tempo de concessão</dt>
          <dd>120 minutos</dd>
          <dt>Gateway e DNS entregues</dt>
          <dd>{lan.ip}</dd>
        </dl>
      </Cartao>
      <Cartao titulo="Clientes DHCP">
        <TabelaClientes
          clientes={clientes}
          reservar={(c) => {
            setMac(c.mac.toUpperCase());
            setNome(nomeDe(c.disp));
            setIp('');
            setErro('');
          }}
        />
      </Cartao>
      <Cartao titulo="Reserva de endereço">
        {(cfg.reservas ?? []).length > 0 && (
          <div className="rw-tabela-rolagem">
            <table className="rw-tabela">
              <thead>
                <tr>
                  <th>Descrição</th>
                  <th>MAC</th>
                  <th>IP reservado</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {(cfg.reservas ?? []).map((x) => (
                  <tr key={x.mac}>
                    <td>{x.host}</td>
                    <td className="rw-mono">{x.mac.toUpperCase()}</td>
                    <td>{x.ip}</td>
                    <td>
                      <button type="button" className="rw-botao pequeno secundario" onClick={() => agir(removerReserva(rede, rtId, x.mac))}>
                        Excluir
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <form className="rw-form rw-form-linha" onSubmit={adicionar}>
          <label>
            MAC
            <input value={mac} onChange={(e) => setMac(e.target.value)} placeholder="AA:BB:CC:DD:EE:FF" className="rw-mono" />
          </label>
          <label>
            IP
            <input value={ip} onChange={(e) => setIp(e.target.value)} placeholder="192.168.0.50" />
          </label>
          <label>
            Descrição
            <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Impressora" />
          </label>
          <button type="submit" className="rw-botao">
            Adicionar
          </button>
        </form>
        <p className="rw-nota">Dica: reserve fora da faixa do DHCP ({pool?.inicio} a {pool?.fim}) para ficar fácil de lembrar que é fixo.</p>
        {erro && <Aviso tipo="erro">{erro}</Aviso>}
        {msg && <Aviso tipo="ok">{msg}</Aviso>}
      </Cartao>
    </>
  );
}

/* ---- Redirecionamento de portas ---- */

function SecaoPortas({ rede, rtId, agir }: { rede: Rede; rtId: string; agir: (r: Resultado) => void }) {
  const cfg = rede.dispositivos.find((x) => x.id === rtId)!.roteador!;
  const [nome, setNome] = useState('');
  const [externa, setExterna] = useState('');
  const [ip, setIp] = useState('');
  const [interna, setInterna] = useState('');
  const [protocolo, setProtocolo] = useState<'TCP' | 'UDP' | 'TCP/UDP'>('TCP');
  const [erro, setErro] = useState('');
  const [msg, setMsg] = useSalvo();
  const wan = ipWan(cfg);
  const adicionar = (e: FormEvent) => {
    e.preventDefault();
    const res = adicionarEncaminhamento(rede, rtId, { nome, externa: Number(externa), ip: ip.trim(), interna: Number(interna), protocolo });
    if (res.erro) return setErro(res.erro);
    setErro('');
    agir(res);
    setMsg(`Regra criada. De fora: http://${wan ?? '<ip-da-wan>'}:${externa}`);
    setNome('');
    setExterna('');
    setIp('');
    setInterna('');
  };
  return (
    <>
      <Aviso tipo="info">
        Seu IP na internet (WAN): <strong>{wan ?? 'sem conexão'}</strong>. Se ele começar com 100.64 a 100.127, o provedor usa CGNAT e nenhum
        redirecionamento funciona: peça um IP público ao provedor.
      </Aviso>
      <Cartao titulo="Servidor virtual (redirecionamento de portas)">
        {(cfg.encaminhamentos ?? []).length ? (
          <div className="rw-tabela-rolagem">
            <table className="rw-tabela">
              <thead>
                <tr>
                  <th>Serviço</th>
                  <th>Porta externa</th>
                  <th>IP interno</th>
                  <th>Porta interna</th>
                  <th>Protocolo</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {(cfg.encaminhamentos ?? []).map((x) => (
                  <tr key={x.externa}>
                    <td>{x.nome}</td>
                    <td>{x.externa}</td>
                    <td>{x.ip}</td>
                    <td>{x.interna}</td>
                    <td>{x.protocolo}</td>
                    <td>
                      <button type="button" className="rw-botao pequeno secundario" onClick={() => agir(removerEncaminhamento(rede, rtId, x.externa))}>
                        Excluir
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="rw-vazio">Nenhuma regra. Sem regra, quem tenta entrar de fora é descartado: isso é bom.</p>
        )}
        <form className="rw-form rw-form-linha" onSubmit={adicionar}>
          <label>
            Nome do serviço
            <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Câmeras" />
          </label>
          <label>
            Porta externa
            <input value={externa} onChange={(e) => setExterna(e.target.value.replace(/\D/g, ''))} inputMode="numeric" placeholder="8080" />
          </label>
          <label>
            IP interno
            <input value={ip} onChange={(e) => setIp(e.target.value)} placeholder="192.168.0.60" />
          </label>
          <label>
            Porta interna
            <input value={interna} onChange={(e) => setInterna(e.target.value.replace(/\D/g, ''))} inputMode="numeric" placeholder="80" />
          </label>
          <label>
            Protocolo
            <select value={protocolo} onChange={(e) => setProtocolo(e.target.value as 'TCP' | 'UDP' | 'TCP/UDP')}>
              <option value="TCP">TCP</option>
              <option value="UDP">UDP</option>
              <option value="TCP/UDP">TCP/UDP</option>
            </select>
          </label>
          <button type="submit" className="rw-botao">
            Adicionar
          </button>
        </form>
        {erro && <Aviso tipo="erro">{erro}</Aviso>}
        {msg && <Aviso tipo="ok">{msg}</Aviso>}
        <p className="rw-nota">Nunca redirecione a porta do RDP (3389) nem a do painel do roteador. Para acesso remoto a computadores, use VPN.</p>
      </Cartao>
    </>
  );
}

/* ---- Sistema ---- */

function SecaoSistema({ web }: { web: WebRoteador }) {
  const [firmware, setFirmware] = useState<'' | 'buscando' | 'ok'>('');
  const [reiniciando, setReiniciando] = useState(false);
  const [backup, setBackup] = useState(false);
  useEffect(() => {
    if (firmware !== 'buscando') return;
    const t = window.setTimeout(() => setFirmware('ok'), 1500);
    return () => window.clearTimeout(t);
  }, [firmware]);
  useEffect(() => {
    if (!reiniciando) return;
    const t = window.setTimeout(() => setReiniciando(false), 2500);
    return () => window.clearTimeout(t);
  }, [reiniciando]);
  return (
    <>
      <Cartao titulo="Atualização de firmware">
        <dl className="rw-dados">
          <dt>Versão atual</dt>
          <dd>{web.firmware}</dd>
        </dl>
        <div className="rw-botoes esquerda">
          <button type="button" className="rw-botao secundario" disabled={firmware === 'buscando'} onClick={() => setFirmware('buscando')}>
            {firmware === 'buscando' ? 'Verificando...' : 'Verificar atualização'}
          </button>
        </div>
        {firmware === 'ok' && <Aviso tipo="ok">Você já está na versão mais recente.</Aviso>}
        <p className="rw-nota">Firmware desatualizado é a porta de entrada mais comum em roteador doméstico. Confira a cada visita.</p>
      </Cartao>
      <Cartao titulo="Backup das configurações">
        <div className="rw-botoes esquerda">
          <button type="button" className="rw-botao secundario" onClick={() => setBackup(true)}>
            Fazer backup
          </button>
        </div>
        {backup && <Aviso tipo="ok">Arquivo de backup gerado (no laboratório não baixa nada). Guarde junto com a documentação do cliente.</Aviso>}
      </Cartao>
      <Cartao titulo="Reiniciar">
        <div className="rw-botoes esquerda">
          <button type="button" className="rw-botao secundario" disabled={reiniciando} onClick={() => setReiniciando(true)}>
            {reiniciando ? 'Reiniciando...' : 'Reiniciar o roteador'}
          </button>
        </div>
        {reiniciando && <span className="rw-giro" aria-hidden="true" />}
      </Cartao>
    </>
  );
}

/* ============ Traseira: portas, LEDs e etiqueta ============ */

const PORTAS = ['WAN', 'LAN1', 'LAN2', 'LAN3', 'LAN4'];

export function TelaTraseira({ rede, d, agir }: PropsTela) {
  const cfg = d.roteador!;
  const web = cfg.web!;
  const [pego, setPego] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const cabos = rede.cabos.filter((c) => !c.semFio && (c.a === d.id || c.b === d.id));
  const portaDo = (c: (typeof cabos)[number]) => (c.conectado ? (c.a === d.id ? c.portaA : c.portaB) : undefined);
  const outroDo = (c: (typeof cabos)[number]) => rede.dispositivos.find((x) => x.id === (c.a === d.id ? c.b : c.a))!;
  const naPorta = (p: string) => cabos.find((c) => portaDo(c) === p);
  const st = statusWan(rede, d.id);
  const ledInternet = !d.ligado ? '' : st === 'conectado' ? 'verde' : temLink(rede, d.id, 'WAN') ? 'laranja' : '';
  const algumaLan = PORTAS.slice(1).some((p) => temLink(rede, d.id, p));

  const clicarPorta = (p: string) => {
    const ocupado = naPorta(p);
    if (pego) {
      if (ocupado && ocupado.id !== pego) return setMsg(`A ${p} já tem o cabo de ${nomeDe(outroDo(ocupado))}. Tire ele antes (clique na porta).`);
      agir(ligarNaPorta(rede, pego, d.id, p));
      setMsg('');
      setPego(null);
      return;
    }
    if (ocupado) {
      agir(ligarNaPorta(rede, ocupado.id, d.id, null));
      setMsg(`Cabo de ${nomeDe(outroDo(ocupado))} solto. Clique nele na lista para ligar em outra porta.`);
    } else setMsg('Primeiro escolha um cabo na lista abaixo, depois clique na porta.');
  };

  const leds: [string, string, string][] = [
    ['Energia', d.ligado ? 'verde' : '', 'energia'],
    ['Internet', ledInternet, 'internet'],
    ['2,4G', d.ligado && web.wifi.ativo ? 'verde' : '', 'wifi'],
    ['5G', d.ligado && web.wifi.ativo ? 'verde' : '', 'wifi'],
    ['LAN', d.ligado && algumaLan ? 'verde' : '', 'lan'],
    ['WPS', '', 'wps'],
  ];

  return (
    <div className="tr">
      <div className="tr-frente" aria-label="Frente do roteador">
        <div className="tr-antenas" aria-hidden="true">
          <span />
          <span />
          <span />
          <span />
        </div>
        <div className="tr-caixa">
          <span className="tr-marca">{web.marca.toLowerCase()}</span>
          <div className="tr-leds">
            {leds.map(([rotulo, cor]) => (
              <span key={rotulo} className="tr-led">
                <i className={cor} />
                {rotulo}
              </span>
            ))}
          </div>
        </div>
        <p className="tr-legenda">
          {!d.ligado
            ? 'Roteador desligado.'
            : ledInternet === 'verde'
              ? 'LED Internet verde: o roteador está autenticado no provedor.'
              : ledInternet === 'laranja'
                ? 'LED Internet laranja: tem cabo na WAN, mas o roteador ainda não conseguiu internet (falta configurar ou o login falhou).'
                : 'LED Internet apagado: nada ligado na porta WAN.'}
        </p>
      </div>

      <div className="tr-traseira" aria-label="Traseira do roteador">
        <div className="tr-extra">
          <button type="button" className={`tr-power${d.ligado ? ' ligado' : ''}`} onClick={() => agir(alternarEnergia(rede, d.id))} aria-label={d.ligado ? 'Desligar o roteador' : 'Ligar o roteador'}>
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
              <path d="M12 3v8M6.3 7.3a8 8 0 1 0 11.4 0" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
            </svg>
          </button>
          <span className="tr-rotulo">POWER</span>
        </div>
        <div className="tr-extra">
          <span className="tr-reset" title="Reset: segurar 10 s volta tudo para o padrão de fábrica" />
          <span className="tr-rotulo">RESET</span>
        </div>
        {PORTAS.map((p) => {
          const c = naPorta(p);
          const link = d.ligado && temLink(rede, d.id, p) && !!c && outroDo(c).ligado;
          return (
            <button
              key={p}
              type="button"
              className={`tr-porta ${p === 'WAN' ? 'wan' : 'lan'}${pego ? ' alvo' : ''}${c ? ' ocupada' : ''}`}
              onClick={() => clicarPorta(p)}
              aria-label={c ? `Porta ${p}: cabo de ${nomeDe(outroDo(c))}. Clique para soltar.` : `Porta ${p} vazia`}
            >
              <span className={`tr-led-porta${link ? ' aceso' : ''}`} />
              <span className="tr-rj45">{c && <span className="tr-plug" />}</span>
              <span className="tr-rotulo">{p === 'WAN' ? 'WAN / INTERNET' : p}</span>
              {c && <span className="tr-quem">{nomeDe(outroDo(c))}</span>}
            </button>
          );
        })}
      </div>

      <div className="tr-cabos">
        <strong>Cabos chegando no roteador</strong>
        <div className="tr-cabos-lista">
          {cabos.map((c) => {
            const p = portaDo(c);
            const o = outroDo(c);
            return (
              <button key={c.id} type="button" className={`tr-cabo${pego === c.id ? ' pego' : ''}${p ? ' ligado' : ''}`} onClick={() => { setPego(pego === c.id ? null : c.id); setMsg(''); }}>
                <span className="tr-cabo-ponta" aria-hidden="true" />
                <span>
                  Cabo de <strong>{nomeDe(o)}</strong>
                  <small>{p ? `na porta ${p}` : 'solto'}</small>
                </span>
              </button>
            );
          })}
        </div>
        {pego && <p className="tr-dica">Agora clique na porta onde esse cabo vai.</p>}
        {msg && <p className="tr-dica alerta">{msg}</p>}
      </div>

      <div className="tr-etiqueta">
        <strong>
          {web.marca} {web.modelo}
        </strong>
        <span>Acesso: http://192.168.0.1</span>
        <span>Wi-Fi: {web.wifi.ssid2g} / {web.wifi.ssid5g}</span>
        <span>MAC: {d.mac.toUpperCase()}</span>
        <small>WAN (azul) vai no modem/ONU do provedor. LAN (amarelas) vão nos computadores e no switch.</small>
      </div>
    </div>
  );
}

/* ============ ONU (fibra) ============ */

const LEDS_ONU = ['POWER', 'PON', 'LOS', 'LAN'] as const;
type LedOnu = (typeof LEDS_ONU)[number];

export function PainelOnu({ rede, d, agir }: PropsTela) {
  const cabos = rede.cabos.filter((c) => c.a === d.id || c.b === d.id);
  const outro = (c: (typeof cabos)[number]) => rede.dispositivos.find((x) => x.id === (c.a === d.id ? c.b : c.a))!;
  const caboFibra = cabos.find((c) => c.fibra || outro(c).tipo === 'internet');
  const caboLan = cabos.find((c) => c !== caboFibra && !c.semFio);
  const solto = semLuz(d);
  const luz = d.ligado && !solto && !!caboFibra?.conectado;
  const lan = d.ligado && !!caboLan?.conectado && outro(caboLan).ligado;
  const [led, setLed] = useState<LedOnu | null>(null);
  const [perto, setPerto] = useState(false);
  // quando a luz volta (ou depois de reiniciar), o PON pisca uns segundos: a ONU se registrando na OLT
  const [registrando, setRegistrando] = useState(false);
  const [reiniciando, setReiniciando] = useState(false);
  const antes = useRef(luz);
  useEffect(() => {
    const voltou = luz && !antes.current;
    antes.current = luz;
    if (!voltou) return;
    setRegistrando(true);
    const t = window.setTimeout(() => setRegistrando(false), 3000);
    return () => window.clearTimeout(t);
  }, [luz]);
  useEffect(() => {
    if (!reiniciando) return;
    const t = window.setTimeout(() => {
      setReiniciando(false);
      if (luz) setRegistrando(true);
      window.setTimeout(() => setRegistrando(false), 2500);
    }, 2200);
    return () => window.clearTimeout(t);
  }, [reiniciando, luz]);

  const cor: Record<LedOnu, string> = reiniciando
    ? { POWER: 'verde', PON: '', LOS: '', LAN: '' }
    : {
        POWER: d.ligado ? 'verde' : '',
        PON: luz ? (registrando ? 'verde pisca' : 'verde') : '',
        LOS: d.ligado && !luz ? 'vermelho pisca' : '',
        LAN: lan ? 'verde pisca-rapido' : '',
      };
  const significado: Record<LedOnu, string> = {
    POWER: d.ligado ? 'POWER verde: a ONU está ligada.' : 'POWER apagado: sem energia (tomada, fonte, nobreak).',
    PON: luz
      ? registrando
        ? 'PON piscando: a ONU está se registrando na central do provedor (OLT).'
        : 'PON aceso fixo: registrada na central do provedor. Normal.'
      : 'PON apagado: sem luz, a ONU nem consegue falar com a central do provedor.',
    LOS: luz
      ? 'LOS apagado: a luz está chegando pela fibra. Normal.'
      : 'LOS vermelho (Loss of Signal): não chega luz pela fibra. Conector solto ou sujo, cordão dobrado, ou fibra rompida na rua. Reiniciar não resolve.',
    LAN: lan ? 'LAN piscando: o cabo até o roteador está bom e passando tráfego.' : 'LAN apagado: cabo de rede solto ou roteador desligado.',
  };
  const resumo = reiniciando
    ? 'Reiniciando... só o POWER aceso.'
    : luz
      ? 'PON fixo e LOS apagado: a fibra está boa.'
      : 'LOS vermelho piscando e PON apagado: não está chegando luz.';

  return (
    <div className="onu">
      <div className="onu-frente" aria-label="Frente da ONU">
        <div className="onu-marca">
          <strong>Atlas G-110</strong>
          <span>ONU GPON</span>
        </div>
        <div className="onu-leds">
          {LEDS_ONU.map((l) => (
            <button
              key={l}
              type="button"
              className={`onu-led${led === l ? ' sel' : ''}`}
              onClick={() => {
                setLed(l);
                agir(verOnu(rede, d.id, l));
              }}
              aria-label={`LED ${l}: ${significado[l]}`}
            >
              <i className={cor[l]} />
              {l}
            </button>
          ))}
        </div>
      </div>
      <p className={`onu-legenda${!luz && !reiniciando ? ' ruim' : ''}`}>{led ? significado[led] : resumo}</p>

      <div className="onu-traseira-cab">
        <strong>Traseira</strong>
        <button
          type="button"
          className="onu-btn"
          onClick={() => {
            setPerto(true);
            agir(verOnu(rede, d.id, 'traseira'));
          }}
        >
          Olhar de perto
        </button>
      </div>
      <div className={`onu-traseira${perto ? ' perto' : ''}`} aria-label="Traseira da ONU">
        <div className="onu-porta">
          <span className="onu-rotulo">PON · SC/APC</span>
          <button
            type="button"
            className={`onu-sc${solto ? ' solto' : ''}`}
            onClick={() => agir(alternarFibra(rede, d.id))}
            aria-label={solto ? 'Conector verde da fibra: solto, alguns milímetros para fora. Clique para encaixar até o clique.' : 'Conector verde da fibra: encaixado. Clique para puxar.'}
          >
            <span className="onu-sc-boca" />
            <span className="onu-sc-corpo" />
            <span className="onu-cordao" />
          </button>
          {perto && solto && <span className="onu-aviso">↕ 3 mm para fora, cordão esticado</span>}
        </div>
        <div className="onu-porta">
          <span className="onu-rotulo">LAN</span>
          <span className="onu-rj45">
            <span className={`onu-led-porta${lan ? ' aceso' : ''}`} />
            {caboLan?.conectado && <span className="onu-plug" />}
          </span>
          {caboLan?.conectado && <span className="onu-quem">{nomeDe(outro(caboLan))}</span>}
        </div>
        <div className="onu-porta">
          <span className="onu-rotulo">DC 12V</span>
          <span className="onu-dc" />
        </div>
        <div className="onu-porta">
          <span className="onu-rotulo">RESET</span>
          <span className="onu-reset" />
        </div>
      </div>

      <div className="onu-acoes">
        <button type="button" className="onu-btn prim" onClick={() => agir(alternarFibra(rede, d.id))}>
          {solto ? 'Encaixar o conector da fibra' : 'Puxar o conector da fibra'}
        </button>
        <button
          type="button"
          className="onu-btn"
          disabled={reiniciando}
          onClick={() => {
            setReiniciando(true);
            agir(reiniciarOnu(rede, d.id));
          }}
        >
          Reiniciar a ONU (tirar da tomada)
        </button>
      </div>

      <div className="onu-etiqueta">
        <strong>Atlas G-110 · GPON</strong>
        <span>S/N: ATLS1A2B3C4D</span>
        <span>Modo: bridge (o roteador faz o PPPoE)</span>
        <span>Fibra: conector SC/APC (verde)</span>
        <small>Laser invisível: não olhe dentro do conector nem da porta óptica.</small>
      </div>

      <ul className="onu-explica">
        <li>
          <strong>PON fixo e LOS apagado</strong>: a fibra está boa. <strong>LOS vermelho</strong> = não chega luz: confira o conector e o cordão; se estiver tudo certo, é chamado no provedor.
        </li>
        <li>
          <strong>Modo bridge</strong>: a ONU só converte a luz da fibra em cabo de rede. Quem faz o login (PPPoE), o NAT e o Wi-Fi é o seu roteador.
        </li>
        <li>Se a ONU também fosse roteador, a rede teria dois NATs (duplo NAT), e redirecionamento de portas e VPN dariam problema.</li>
      </ul>
    </div>
  );
}

/* ============ DVR das câmeras ============ */

export function PainelDvr({ rede, d }: PropsTela) {
  const link = temLink(rede, d.id);
  return (
    <div className="onu">
      <div className="onu-caixa dvr-caixa">
        <span className="onu-marca">DVR 4 canais</span>
        <div className="onu-leds">
          {(
            [
              ['POWER', d.ligado ? 'verde' : ''],
              ['HDD', d.ligado ? 'verde' : ''],
              ['REDE', d.ligado && link ? 'verde' : ''],
            ] as const
          ).map(([r, c]) => (
            <span key={r} className="tr-led">
              <i className={c} />
              {r}
            </span>
          ))}
        </div>
      </div>
      <div className="tr-etiqueta">
        <strong>{d.nome}</strong>
        <span>IP fixo: {d.ip?.ip}</span>
        <span>Página web: porta 80 · vídeo (RTSP): porta 554</span>
        <span>MAC: {d.mac.toUpperCase()}</span>
        <small>Abra pelo navegador de um computador da rede: http://{d.ip?.ip}</small>
      </div>
    </div>
  );
}
