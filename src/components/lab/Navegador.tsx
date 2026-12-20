import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { codigoMfa, janelaMfa } from '../../lab/nuvem';
import { conectarWifi, esquecerWifi, ipWan, navegar, roteadorDoWifi, type CodigoErro, type Pagina } from '../../lab/painel';
import { redeWifi, temLink } from '../../lab/rede';
import type { Dispositivo, Rede, Resultado } from '../../lab/tipos';
import { ConsoleNuvem, PaginaNginx } from './ConsoleNuvem';
import { ZabbixWeb } from './ZabbixWeb';
import { GerenciaWeb } from './GerenciaWeb';
import { PaginaErp } from './GerenciadorTarefas';
import { SwitchWeb } from './SwitchWeb';
import { PaginaCameraIp, TelaNvr } from './Cftv';
import { PainelRoteador } from './RoteadorWeb';
import type { PropsTela } from './TelasWindows';

/*
 * O navegador do PC (parecido com o Chrome) e o celular (Wi-Fi + navegador).
 * O estado de cada um fica na `memoria` da bancada, para não sumir quando a
 * pessoa troca de equipamento e volta.
 */

export type Memoria = Map<string, unknown>;

interface EstadoNavegador {
  digitado: string;
  endereco: string;
  pagina: Pagina | null;
  /** Roteadores em que já fez login (o painel continua aberto). */
  logados: string[];
}

const NOVO: EstadoNavegador = { digitado: '', endereco: '', pagina: null, logados: [] };

function useNavegador(memoria: Memoria | undefined, chave: string): [EstadoNavegador, (e: EstadoNavegador) => void] {
  const [estado, setEstado] = useState<EstadoNavegador>(() => (memoria?.get(chave) as EstadoNavegador | undefined) ?? NOVO);
  return [
    estado,
    (e) => {
      memoria?.set(chave, e);
      setEstado(e);
    },
  ];
}

/* ============ Páginas ============ */

const ERROS: Record<CodigoErro, { titulo: string; texto: (h: string) => string; tente: string[] }> = {
  ERR_INTERNET_DISCONNECTED: {
    titulo: 'Sem internet',
    texto: () => 'O computador não está conectado a nenhuma rede.',
    tente: ['Verificar os cabos de rede, o modem e o roteador', 'Conectar novamente ao Wi-Fi', 'Executar o Diagnóstico de Rede do Windows'],
  },
  ERR_NAME_NOT_RESOLVED: {
    titulo: 'Não é possível acessar esse site',
    texto: (h) => `Não foi possível encontrar o endereço IP do servidor de ${h}.`,
    tente: ['Verificar a conexão', 'Verificar o proxy, o firewall e a configuração de DNS', 'Executar o Diagnóstico de Rede do Windows'],
  },
  ERR_CONNECTION_TIMED_OUT: {
    titulo: 'Não é possível acessar esse site',
    texto: (h) => `${h} demorou muito para responder.`,
    tente: ['Verificar a conexão', 'Verificar o proxy e o firewall', 'Executar o Diagnóstico de Rede do Windows'],
  },
  ERR_CONNECTION_REFUSED: {
    titulo: 'Não é possível acessar esse site',
    texto: (h) => `${h} recusou a conexão.`,
    tente: ['Verificar a conexão', 'Verificar o proxy e o firewall'],
  },
  ERR_ADDRESS_UNREACHABLE: {
    titulo: 'Não é possível acessar esse site',
    texto: (h) => `${h} está inacessível.`,
    tente: ['Verificar se o endereço está correto', 'Verificar a conexão'],
  },
  ERR_INVALID_URL: {
    titulo: 'Não é possível acessar esse site',
    texto: () => 'O endereço digitado não é válido.',
    tente: ['Digite só o IP ou o nome, por exemplo 192.168.0.1 ou exemplo.com.br'],
  },
};

function PaginaErro({ codigo, host, celular }: { codigo: CodigoErro; host: string; celular?: boolean }) {
  const e = ERROS[codigo];
  // no celular não existe "Diagnóstico de Rede do Windows"
  const tente = celular ? e.tente.filter((t) => !t.includes('Windows')) : e.tente;
  return (
    <div className="nav-erro">
      <svg viewBox="0 0 48 48" width="56" height="56" aria-hidden="true">
        <path d="M12 6h17l9 9v27H12z" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" />
        <path d="M29 6v9h9M19 27l10 8m0-8-10 8" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
      <h3>{e.titulo}</h3>
      <p>{e.texto(host)}</p>
      <p>Tente:</p>
      <ul>
        {tente.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
      <code>{codigo}</code>
    </div>
  );
}

const CAMERAS = ['Recepção', 'Estoque', 'Portão', 'Corredor'];

function PaginaCamera({ externo, ip }: { externo: boolean; ip?: string }) {
  const hora = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  return (
    <div className="dvr">
      <header>
        <strong>DVR 4 canais</strong>
        <span>Visualização ao vivo</span>
      </header>
      {externo && <p className="dvr-externo">Acesso externo pelo IP público {ip} · o roteador repassou para o gravador</p>}
      <div className="dvr-grade">
        {CAMERAS.map((c, i) => (
          <div key={c} className={`dvr-cam c${i}`}>
            <span className="dvr-rec">● REC</span>
            <span className="dvr-nome">
              CH{i + 1} {c}
            </span>
            <span className="dvr-hora">{hora}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function PaginaImpressora({ d }: { d: Dispositivo }) {
  return (
    <div className="ews">
      <header>
        <strong>{d.impressora?.modelo}</strong>
        <span>Servidor da Web incorporado</span>
      </header>
      <div className="ews-corpo">
        <p>
          <span className="ews-status" /> Pronta
        </p>
        <dl>
          <dt>Toner</dt>
          <dd>
            <span className="ews-toner">
              <span style={{ width: '64%' }} />
            </span>{' '}
            64%
          </dd>
          <dt>Páginas impressas</dt>
          <dd>{d.impressora?.paginas}</dd>
          <dt>Endereço IP</dt>
          <dd>{d.ip?.ip}</dd>
          <dt>Configuração</dt>
          <dd>{d.ip?.modo === 'dhcp' ? 'Automática (DHCP)' : 'Manual'}</dd>
          <dt>MAC</dt>
          <dd>{d.mac.toUpperCase()}</dd>
        </dl>
      </div>
    </div>
  );
}

function PaginaSite({ host, ip }: { host: string; ip: string }) {
  return (
    <div className="site">
      <header>
        <strong>{host}</strong>
        <nav>
          <span>Notícias</span>
          <span>Tempo</span>
          <span>Esportes</span>
        </nav>
      </header>
      <div className="site-destaque">
        <h3>Você está na internet!</h3>
        <p>
          Esta página veio de <code>{ip}</code>, um IP de exemplo. O caminho foi: navegador → DNS → gateway → NAT do roteador → provedor → servidor do site.
        </p>
      </div>
      <div className="site-blocos" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
    </div>
  );
}

function tituloDa(rede: Rede, p: Pagina | null, endereco: string): string {
  if (!p) return 'Nova guia';
  if (p.tipo === 'roteador') {
    const w = rede.dispositivos.find((x) => x.id === p.rt)?.roteador?.web;
    return w ? `${w.marca} ${w.modelo}` : endereco;
  }
  if (p.tipo === 'camera') return 'DVR - Ao vivo';
  if (p.tipo === 'impressora') return 'Status da impressora';
  if (p.tipo === 'site') return p.host;
  if (p.tipo === 'nuvem') return 'Console · Atlas Cloud';
  if (p.tipo === 'web-vm') return 'Welcome to nginx!';
  if (p.tipo === 'zabbix') return 'Zabbix';
  if (p.tipo === 'bmc') return 'Atlas RMC';
  if (p.tipo === 'switch') return `Atlas ${rede.dispositivos.find((x) => x.id === p.disp)?.gerenciavel?.modelo ?? 'Switch'}`;
  if (p.tipo === 'nvr') return 'NVR - Ao vivo';
  if (p.tipo === 'camera-ip') return 'Live View';
  if (p.tipo === 'telefone') return 'Telefone IP';
  if (p.tipo === 'erp') return 'ERP · Notas fiscais';
  return endereco;
}

interface PropsPagina {
  rede: Rede;
  origem: string;
  pagina: Pagina;
  agir: (r: Resultado) => void;
  logados: string[];
  setLogado: (rt: string, v: boolean) => void;
}

function ConteudoPagina({ rede, origem, pagina, agir, logados, setLogado }: PropsPagina) {
  switch (pagina.tipo) {
    case 'erro':
      return <PaginaErro codigo={pagina.codigo} host={pagina.host} celular={rede.dispositivos.find((x) => x.id === origem)?.sistema === 'celular'} />;
    case 'site':
      return <PaginaSite host={pagina.host} ip={pagina.ip} />;
    case 'camera': {
      const rt = rede.dispositivos.find((x) => x.roteador && ipWan(x.roteador));
      return <PaginaCamera externo={pagina.externo} ip={rt?.roteador ? ipWan(rt.roteador) : undefined} />;
    }
    case 'impressora':
      return <PaginaImpressora d={rede.dispositivos.find((x) => x.id === pagina.disp)!} />;
    case 'web-vm':
      return <PaginaNginx rede={rede} vmId={pagina.disp} />;
    case 'nuvem': {
      // a sessão do console fica guardada como "id|usuário" na lista de logins do navegador
      const sessao = logados.find((x) => x.startsWith(`${pagina.disp}|`))?.split('|')[1] ?? null;
      return (
        <ConsoleNuvem
          rede={rede}
          nuvemId={pagina.disp}
          origem={origem}
          agir={agir}
          sessao={sessao}
          setSessao={(u) => {
            if (sessao) setLogado(`${pagina.disp}|${sessao}`, false);
            if (u) setLogado(`${pagina.disp}|${u}`, true);
          }}
        />
      );
    }
    case 'zabbix': {
      const sessao = logados.find((x) => x.startsWith(`${pagina.disp}|`))?.split('|')[1] ?? null;
      return (
        <ZabbixWeb
          rede={rede}
          zbxId={pagina.disp}
          agir={agir}
          sessao={sessao}
          setSessao={(u) => {
            if (sessao) setLogado(`${pagina.disp}|${sessao}`, false);
            if (u) setLogado(`${pagina.disp}|${u}`, true);
          }}
        />
      );
    }
    case 'bmc': {
      const sessao = logados.find((x) => x.startsWith(`${pagina.disp}|`))?.split('|')[1] ?? null;
      return (
        <GerenciaWeb
          rede={rede}
          bmcId={pagina.disp}
          agir={agir}
          sessao={sessao}
          setSessao={(u) => {
            if (sessao) setLogado(`${pagina.disp}|${sessao}`, false);
            if (u) setLogado(`${pagina.disp}|${u}`, true);
          }}
        />
      );
    }
    case 'switch': {
      const sessao = logados.find((x) => x.startsWith(`${pagina.disp}|`))?.split('|')[1] ?? null;
      return (
        <SwitchWeb
          rede={rede}
          swId={pagina.disp}
          agir={agir}
          sessao={sessao}
          setSessao={(u) => {
            if (sessao) setLogado(`${pagina.disp}|${sessao}`, false);
            if (u) setLogado(`${pagina.disp}|${u}`, true);
          }}
        />
      );
    }
    case 'nvr':
      return <TelaNvr rede={rede} nvrId={pagina.disp} />;
    case 'erp':
      return <PaginaErp rede={rede} dispId={pagina.disp} pagina={pagina} />;
    case 'camera-ip':
      return <PaginaCameraIp d={rede.dispositivos.find((x) => x.id === pagina.disp)!} />;
    case 'telefone': {
      const t = rede.dispositivos.find((x) => x.id === pagina.disp)!;
      return (
        <div className="ews">
          <header>
            <strong>Telefone IP</strong>
            <span>Ramal {t.ramal}</span>
          </header>
          <div className="ews-corpo">
            <p>Registrado no PABX · VLAN de voz · IP {t.ip?.ip}</p>
          </div>
        </div>
      );
    }
    case 'roteador':
      return (
        <PainelRoteador
          key={pagina.rt}
          rede={rede}
          rtId={pagina.rt}
          origem={origem}
          agir={agir}
          logado={logados.includes(pagina.rt)}
          setLogado={(v) => setLogado(pagina.rt, v)}
        />
      );
  }
}

/* ============ Barra de endereço ============ */

function Omnibox({ estado, set, ir, compacto }: { estado: EstadoNavegador; set: (e: EstadoNavegador) => void; ir: (url: string) => void; compacto?: boolean }) {
  const seguro = estado.endereco.startsWith('https://');
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    if (estado.digitado.trim()) ir(estado.digitado);
  };
  return (
    <form className={`nav-omni${compacto ? ' compacto' : ''}`} onSubmit={enviar}>
      {estado.endereco && !seguro && estado.pagina?.tipo !== 'erro' && (
        <span className="nav-inseguro" title="A conexão com este site não é segura (http)">
          <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
            <path d="M12 3 2 20h20L12 3Zm0 6v5m0 3v.01" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {!compacto && 'Não seguro'}
        </span>
      )}
      <input
        value={estado.digitado}
        onChange={(e) => set({ ...estado, digitado: e.target.value })}
        onFocus={(e) => e.target.select()}
        placeholder={compacto ? 'Pesquisar ou digitar URL' : 'Pesquise ou digite um endereço'}
        aria-label="Barra de endereço"
        spellCheck={false}
        autoCapitalize="off"
      />
      <button type="submit" className="nav-ir" aria-label="Abrir endereço">
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
          <path d="M5 12h14m-6-6 6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </form>
  );
}

function useAbrir(rede: Rede, d: Dispositivo, agir: (r: Resultado) => void, estado: EstadoNavegador, set: (e: EstadoNavegador) => void) {
  return (url: string) => {
    const res = navegar(rede, d.id, url);
    agir(res);
    set({ ...estado, digitado: res.endereco, endereco: res.endereco, pagina: res.pagina });
  };
}

/* ============ Navegador do PC ============ */

/** Guias do navegador do PC. O login no painel vale para todas (é o mesmo navegador). */
interface Guias {
  abas: (Omit<EstadoNavegador, 'logados'> & { id: number })[];
  ativa: number;
  logados: string[];
  proximo: number;
}

const MAX_GUIAS = 6;

function guiaNova(id: number) {
  return { id, digitado: '', endereco: '', pagina: null };
}

export function TelaNavegador({ rede, d, agir, memoria }: PropsTela & { memoria?: Memoria }) {
  const chave = `${d.id}:guias`;
  const [guias, setGuiasEstado] = useState<Guias>(() => (memoria?.get(chave) as Guias | undefined) ?? { abas: [guiaNova(1)], ativa: 1, logados: [], proximo: 2 });
  const setGuias = (g: Guias) => {
    memoria?.set(chave, g);
    setGuiasEstado(g);
  };
  const aba = guias.abas.find((a) => a.id === guias.ativa) ?? guias.abas[0];
  const estado: EstadoNavegador = { ...aba, logados: guias.logados };
  const set = (e: EstadoNavegador) => {
    const { logados, ...resto } = e;
    setGuias({ ...guias, logados, abas: guias.abas.map((a) => (a.id === aba.id ? { ...resto, id: a.id } : a)) });
  };
  const novaGuia = () => {
    if (guias.abas.length >= MAX_GUIAS) return;
    setGuias({ ...guias, abas: [...guias.abas, guiaNova(guias.proximo)], ativa: guias.proximo, proximo: guias.proximo + 1 });
  };
  const fecharGuia = (id: number) => {
    const i = guias.abas.findIndex((a) => a.id === id);
    const resto = guias.abas.filter((a) => a.id !== id);
    // fechar a última guia deixa uma "Nova guia" (a janela não some)
    if (!resto.length) return setGuias({ ...guias, abas: [guiaNova(guias.proximo)], ativa: guias.proximo, proximo: guias.proximo + 1 });
    const ativa = id === guias.ativa ? resto[Math.min(i, resto.length - 1)].id : guias.ativa;
    setGuias({ ...guias, abas: resto, ativa });
  };
  const ir = useAbrir(rede, d, agir, estado, set);
  const setLogado = (rt: string, v: boolean) => set({ ...estado, logados: v ? [...new Set([...estado.logados, rt])] : estado.logados.filter((x) => x !== rt) });
  let conteudo: ReactNode;
  if (!estado.pagina) {
    conteudo = (
      <div className="nav-inicio">
        <div className="nav-inicio-logo" aria-hidden="true">
          <span />
          <span />
          <span />
          <span />
        </div>
        <p>Digite um endereço na barra acima.</p>
        <small>O painel do roteador abre pelo IP dele, que é o <strong>Gateway Padrão</strong> mostrado no ipconfig.</small>
        <small>Para testar a internet, abra um site, por exemplo exemplo.com.br.</small>
      </div>
    );
  } else {
    conteudo = <ConteudoPagina rede={rede} origem={d.id} pagina={estado.pagina} agir={agir} logados={estado.logados} setLogado={setLogado} />;
  }
  return (
    <div className="navg">
      <div className="nav-abas" role="tablist" aria-label="Guias do navegador">
        {guias.abas.map((a) => {
          const titulo = tituloDa(rede, a.pagina, a.endereco);
          return (
            <span key={a.id} className={`nav-aba${a.id === aba.id ? ' ativa' : ''}`}>
              <button type="button" role="tab" aria-selected={a.id === aba.id} className="nav-aba-titulo" title={titulo} onClick={() => setGuias({ ...guias, ativa: a.id })}>
                {titulo}
              </button>
              <button type="button" className="nav-aba-fechar" aria-label={`Fechar guia ${titulo}`} onClick={() => fecharGuia(a.id)}>
                ×
              </button>
            </span>
          );
        })}
        <button type="button" className="nav-mais" aria-label="Nova guia" title={guias.abas.length >= MAX_GUIAS ? `No máximo ${MAX_GUIAS} guias` : 'Nova guia'} disabled={guias.abas.length >= MAX_GUIAS} onClick={novaGuia}>
          +
        </button>
      </div>
      <div className="nav-barra">
        <button type="button" className="nav-botao" aria-label="Página inicial" onClick={() => set({ ...NOVO, logados: estado.logados })}>
          <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true">
            <path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
          </svg>
        </button>
        <button type="button" className="nav-botao" aria-label="Recarregar" disabled={!estado.endereco} onClick={() => ir(estado.endereco)}>
          <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true">
            <path d="M19 12a7 7 0 1 1-2.1-5M19 4v4h-4" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <Omnibox estado={estado} set={set} ir={ir} />
      </div>
      <div className="nav-pagina" key={aba.id}>
        {conteudo}
      </div>
    </div>
  );
}

/* ============ Celular ============ */

function Barras({ n }: { n: number }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" className="cel-sinal">
      {[0, 1, 2].map((i) => (
        <path key={i} d={['M9.3 16.6a3.8 3.8 0 0 1 5.4 0', 'M6.2 13.5a8.2 8.2 0 0 1 11.6 0', 'M3.1 10.4a12.6 12.6 0 0 1 17.8 0'][i]} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity={i < n ? 1 : 0.25} />
      ))}
      <circle cx="12" cy="19.5" r="1.3" fill="currentColor" />
    </svg>
  );
}

const Cadeado = () => (
  <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true">
    <path d="M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
  </svg>
);

function AppWifi({ rede, d, agir }: PropsTela) {
  const [aberta, setAberta] = useState<string | null>(null);
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const rt = roteadorDoWifi(rede, d.id);
  const web = rt?.roteador?.web;
  const conectado = temLink(rede, d.id) && !!d.wifi;
  const atual = conectado ? d.wifi!.ssid : null;
  const redes: { ssid: string; sinal: number; protegida: boolean; nossa: boolean }[] = [];
  if (web && rt?.ligado) {
    if (web.wifi.ativo) {
      redes.push({ ssid: web.wifi.ssid2g, sinal: 3, protegida: web.wifi.seguranca !== 'aberta', nossa: true });
      if (web.wifi.ssid5g !== web.wifi.ssid2g) redes.push({ ssid: web.wifi.ssid5g, sinal: 2, protegida: web.wifi.seguranca !== 'aberta', nossa: true });
    }
    if (web.convidados.ativo) redes.push({ ssid: web.convidados.ssid, sinal: 3, protegida: !!web.convidados.senha, nossa: true });
  }
  for (const v of web?.vizinhos ?? []) redes.push({ ssid: v.ssid, sinal: v.sinal, protegida: true, nossa: false });

  if (d.movel) {
    return (
      <div className="cel-app">
        <h3>Wi-Fi</h3>
        <p className="cel-off">Wi-Fi desligado. Este celular está na rua, usando os dados móveis (4G) da operadora.</p>
      </div>
    );
  }

  const conectar = (ssid: string, protegida: boolean) => {
    const res = conectarWifi(rede, d.id, ssid, protegida ? senha : '');
    agir(res);
    if (!res.ok) return setErro('Verifique a senha e tente novamente.');
    setAberta(null);
    setSenha('');
    setErro('');
  };

  return (
    <div className="cel-app">
      <h3>Wi-Fi</h3>
      {atual && (
        <div className="cel-atual">
          <Barras n={3} />
          <span>
            <strong>{atual}</strong>
            <small>Conectado · {d.ip?.ip ?? 'obtendo IP...'}</small>
          </span>
          <button type="button" onClick={() => agir(esquecerWifi(rede, d.id))}>
            Esquecer
          </button>
        </div>
      )}
      {d.wifi && !conectado && rt?.roteador && redeWifi(rt.roteador, d.wifi) === null && (
        <p className="cel-aviso">A rede "{d.wifi.ssid}" sumiu ou mudou de nome.</p>
      )}
      <span className="cel-sub">Redes disponíveis</span>
      <ul className="cel-redes">
        {redes
          .filter((x) => x.ssid !== atual)
          .map((x) => (
            <li key={x.ssid} className={aberta === x.ssid ? 'aberta' : ''}>
              <button type="button" className="cel-rede" onClick={() => { setAberta(aberta === x.ssid ? null : x.ssid); setSenha(''); setErro(''); }}>
                <Barras n={x.sinal} />
                <span>
                  {x.ssid}
                  <small>{x.protegida ? 'Protegida' : 'Aberta'}</small>
                </span>
                {x.protegida && <Cadeado />}
              </button>
              {aberta === x.ssid && (
                <form
                  className="cel-senha"
                  onSubmit={(e) => {
                    e.preventDefault();
                    conectar(x.ssid, x.protegida);
                  }}
                >
                  {x.protegida && (
                    <input type="password" value={senha} onChange={(e) => setSenha(e.target.value)} placeholder="Senha" aria-label={`Senha da rede ${x.ssid}`} autoComplete="off" />
                  )}
                  {erro && <span className="cel-erro">{erro}</span>}
                  <div>
                    <button type="button" onClick={() => setAberta(null)}>
                      Cancelar
                    </button>
                    <button type="submit" className="primario">
                      Conectar
                    </button>
                  </div>
                </form>
              )}
            </li>
          ))}
      </ul>
    </div>
  );
}

function AppNavegador({ rede, d, agir, memoria }: PropsTela & { memoria?: Memoria }) {
  const [estado, set] = useNavegador(memoria, `${d.id}:nav`);
  const ir = useAbrir(rede, d, agir, estado, set);
  const setLogado = (rt: string, v: boolean) => set({ ...estado, logados: v ? [...new Set([...estado.logados, rt])] : estado.logados.filter((x) => x !== rt) });
  return (
    <div className="cel-app cel-nav">
      <Omnibox estado={estado} set={set} ir={ir} compacto />
      <div className="cel-pagina">
        {estado.pagina ? (
          <ConteudoPagina rede={rede} origem={d.id} pagina={estado.pagina} agir={agir} logados={estado.logados} setLogado={setLogado} />
        ) : (
          <p className="cel-off">Digite um endereço. Ex.: exemplo.com.br</p>
        )}
      </div>
    </div>
  );
}

/** App autenticador (MFA): o código de 6 dígitos muda a cada 30 segundos e funciona até sem internet. */
function AppAutenticador({ d }: PropsTela) {
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setAgora(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);
  const resta = 30 - Math.floor((agora / 1000) % 30);
  return (
    <div className="cel-app cel-auth">
      <h3>Autenticador</h3>
      <ul className="cel-contas">
        {(d.autenticador ?? []).map((a) => {
          const c = codigoMfa(a.segredo, janelaMfa(agora));
          const [usuario, conta] = a.conta.split('@');
          return (
            <li key={a.conta}>
              <span className="cel-auth-marca" aria-hidden="true">
                A
              </span>
              <span className="cel-auth-info">
                <small>Atlas Cloud · {conta}</small>
                <strong className={resta <= 5 ? 'acabando' : ''} aria-label={`Código ${c}`}>
                  {c.slice(0, 3)} {c.slice(3)}
                </strong>
                <small>{usuario}</small>
              </span>
              <span className="cel-auth-tempo" style={{ ['--resta' as string]: resta / 30 }} title={`Muda em ${resta} s`}>
                {resta}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="cel-off">O código é calculado no celular a partir de um segredo combinado com o relógio. Não precisa de internet.</p>
    </div>
  );
}

type AppCel = 'wifi' | 'nav' | 'auth';

export function TelaCelular(props: PropsTela & { memoria?: Memoria }) {
  const { rede, d, memoria } = props;
  const apps: AppCel[] = d.autenticador?.length ? ['auth', 'nav'] : ['wifi', 'nav'];
  const [app, setAppEstado] = useState<AppCel>(() => (memoria?.get(`${d.id}:app`) as AppCel | undefined) ?? (d.autenticador?.length ? 'auth' : d.movel ? 'nav' : 'wifi'));
  const setApp = (a: AppCel) => {
    memoria?.set(`${d.id}:app`, a);
    setAppEstado(a);
  };
  const noWifi = !d.movel && temLink(rede, d.id) && !!d.wifi;
  return (
    <div className="cel-mesa">
      <div className="cel">
        <div className="cel-tela">
          <div className="cel-status">
            <span>09:41</span>
            <span className="cel-ilha" aria-hidden="true" />
            <span className="cel-icones">
              {d.movel ? <b>4G</b> : noWifi ? <Barras n={3} /> : <b className="apagado">sem rede</b>}
              <span className="cel-bateria" aria-hidden="true" />
            </span>
          </div>
          {app === 'auth' ? <AppAutenticador {...props} /> : app === 'wifi' ? <AppWifi {...props} /> : <AppNavegador {...props} />}
          <nav className="cel-abas">
            {apps.includes('auth') && (
              <button type="button" className={app === 'auth' ? 'ativa' : ''} onClick={() => setApp('auth')}>
                <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                  <path d="M12 3 5 6v5c0 4.4 3 8.3 7 10 4-1.7 7-5.6 7-10V6zM9.5 12l2 2 3.5-4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                Autenticador
              </button>
            )}
            {apps.includes('wifi') && (
              <button type="button" className={app === 'wifi' ? 'ativa' : ''} onClick={() => setApp('wifi')}>
                <Barras n={3} />
                Wi-Fi
              </button>
            )}
            <button type="button" className={app === 'nav' ? 'ativa' : ''} onClick={() => setApp('nav')}>
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                <path d="M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18Zm-9 9h18M12 3c2.5 2.7 3.6 5.7 3.6 9s-1.1 6.3-3.6 9c-2.5-2.7-3.6-5.7-3.6-9S9.5 5.7 12 3" fill="none" stroke="currentColor" strokeWidth="1.7" />
              </svg>
              Navegador
            </button>
          </nav>
        </div>
      </div>
    </div>
  );
}
