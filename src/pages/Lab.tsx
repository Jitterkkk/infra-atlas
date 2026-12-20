import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { alternarCabo } from '../lab/acoes';
import { laboratorio, LABORATORIOS, NIVEL_LAB } from '../lab';
import { aplicar, estiloTerminal, iniciarLab, promptDe, rodarComando, telasDe, temTerminal, type EstadoLab } from '../lab/motor';
import { narrar } from '../lab/narrar';
import { IMAGENS } from '../lab/nuvem';
import type { Dispositivo, Laboratorio, LinhaSaida, Missao, Resultado, Tela } from '../lab/tipos';
import { hrefDe, porId } from '../lib/content';
import { renderizarLinha, renderizarSimples } from '../lib/markdown';
import { labsFeitos, useStore } from '../lib/storage';
import { Icone } from '../components/Icone';
import { Terminal } from '../components/lab/Terminal';
import { nomeDe, Topologia, type Animacao } from '../components/lab/Topologia';
import { TelaArquivos, TelaImpressoras, TelaRede, TelaSessao } from '../components/lab/TelasWindows';
import { PainelServidor, TelaPastas, TelaUsuarios } from '../components/lab/TelasServidor';
import { PainelImpressora, TelaPortas, TelaProvedor, TelaWinbox } from '../components/lab/TelasRede';
import { TelaCelular, TelaNavegador, type Memoria } from '../components/lab/Navegador';
import { PainelDvr, PainelOnu, TelaTraseira } from '../components/lab/RoteadorWeb';
import { DiagramaVpc, TelaVm } from '../components/lab/ConsoleNuvem';
import { TelaAgente, TelaMonitor } from '../components/lab/ZabbixWeb';
import { CartaoBmc } from '../components/lab/GerenciaWeb';
import { ServidorFisico } from '../components/lab/ServidorFisico';
import { TelaSwitchGerenciavel } from '../components/lab/SwitchFrente';
import { PainelCameraIp, PainelNvr, PainelTelefone } from '../components/lab/Cftv';
import { TelaGerenciador } from '../components/lab/GerenciadorTarefas';
import { TelaAgendador } from '../components/lab/AgendadorTarefas';
import { TelaRack, TelaScanner } from '../components/lab/Rack';
import { NaoEncontrado } from './NaoEncontrado';

interface EstadoTerminal {
  linhas: LinhaSaida[];
  historico: string[];
  contexto: string[];
}

const TERMINAL_VAZIO: EstadoTerminal = { linhas: [], historico: [], contexto: [] };

const ROTULO_TELA: Record<Tela, string> = {
  terminal: 'Terminal',
  rede: 'Configuração de IP',
  arquivos: 'Arquivos',
  impressoras: 'Impressoras',
  sessao: 'Sessão',
  pastas: 'Pastas',
  usuarios: 'Usuários do AD',
  winbox: 'WinBox',
  painel: 'Painel',
  portas: 'Portas',
  provedor: 'Dados do link',
  navegador: 'Navegador',
  traseira: 'Traseira e LEDs',
  celular: 'Celular',
  vpc: 'Rede da nuvem (VPC)',
  vm: 'Máquina virtual',
  agente: 'Agente Zabbix',
  monitor: 'Servidor Zabbix',
  hardware: 'Hardware',
  tarefas: 'Gerenciador de Tarefas',
  agendador: 'Agendador de Tarefas',
  rack: 'Rack',
  scanner: 'Scanner de rede',
};

const SISTEMA: Record<Dispositivo['sistema'], string> = {
  windows: 'Windows 11',
  'windows-server': 'Windows Server 2022',
  routeros: 'MikroTik RouterOS',
  'roteador-web': 'Roteador Wi-Fi · configura pelo navegador',
  linux: 'Linux',
  nuvem: 'Provedor de nuvem',
  'switch-gerenciavel': 'Switch gerenciável',
  celular: 'Celular',
  impressora: 'Impressora de rede',
  nenhum: '',
};

const sistemaDe = (d: Dispositivo) =>
  d.gerenciavel
    ? `${d.gerenciavel.marca} ${d.gerenciavel.modelo} · switch gerenciável PoE`
    : d.nvr
      ? `${d.nvr.modelo} · gravador de câmeras`
      : d.cameraIp
        ? `${d.cameraIp.modelo} · câmera IP`
        : d.ramal
          ? `Telefone IP · ramal ${d.ramal}`
          : d.bmc ? `Atlas RMC · firmware ${d.bmc.firmware}` : d.chassi ? `Windows Server 2022 · ${d.chassi.marca} ${d.chassi.modelo} (físico)` : d.vm ? `${IMAGENS[d.vm.imagem].nome} · VM na nuvem` : d.proxyZabbix ? 'Debian 12 · Zabbix proxy 7.0' : d.zabbix ? `Zabbix server ${d.zabbix.versao} · na nuvem` : SISTEMA[d.sistema];

function rotuloTela(t: Tela, d: Dispositivo) {
  if (t === 'terminal') return d.sistema === 'routeros' ? 'Terminal' : d.gerenciavel ? 'Console' : 'PowerShell';
  return ROTULO_TELA[t];
}

const html = (h: string) => ({ __html: h });

export function PaginaLab({ id }: { id: string }) {
  const lab = laboratorio(id);
  const [rodada, setRodada] = useState(0);
  if (!lab) return <NaoEncontrado />;
  return <Bancada key={`${lab.id}-${rodada}`} lab={lab} recomecar={() => setRodada((n) => n + 1)} />;
}

function Bancada({ lab, recomecar }: { lab: Laboratorio; recomecar: () => void }) {
  const [estado, setEstado] = useState<EstadoLab>(() => iniciarLab(lab));
  const estadoRef = useRef(estado);
  const primeiro = lab.missoes[0]?.onde ?? estado.rede.dispositivos[0].id;
  const [sel, setSel] = useState(primeiro);
  const [abas, setAbas] = useState<Record<string, Tela>>({});
  const [terminais, setTerminais] = useState<Record<string, EstadoTerminal>>({});
  const terminaisRef = useRef(terminais);
  const [anim, setAnim] = useState<Animacao | null>(null);
  const [narracao, setNarracao] = useState('Clique num equipamento para abrir a tela dele. Os cabos também são clicáveis.');
  const [ultima, setUltima] = useState<Missao | null>(null);
  const [dicas, setDicas] = useState(0);
  const [resposta, setResposta] = useState(false);
  const [fila, setFila] = useState<{ disp: string; linhas: string[]; chave: number } | null>(null);
  const [toast, setToast] = useState<{ titulo: string; proxima?: string; chave: number } | null>(null);
  const feitos = useStore(labsFeitos);
  const janela = useRef<HTMLDivElement>(null);
  /** Estado das telas que não pode sumir ao trocar de equipamento (navegador, celular). */
  const memoria = useRef<Memoria>(new Map());

  const rede = estado.rede;
  const missao = lab.missoes[estado.atual] as Missao | undefined;
  const terminou = estado.atual >= lab.missoes.length;
  const d = rede.dispositivos.find((x) => x.id === sel) ?? rede.dispositivos[0];
  const telas = telasDe(lab, d);
  const tela = abas[d.id] && telas.includes(abas[d.id]) ? abas[d.id] : telas[0];

  const agir = useCallback(
    (res: Resultado) => {
      const { estado: novo, concluidas } = aplicar(lab, estadoRef.current, res);
      estadoRef.current = novo;
      setEstado(novo);
      if (res.animacao.length) setAnim({ etapas: res.animacao, chave: Date.now() });
      const frase = narrar(novo.rede, res.eventos);
      if (frase) setNarracao(frase);
      if (concluidas.length) {
        setUltima(lab.missoes.find((m) => m.id === concluidas[concluidas.length - 1]) ?? null);
        setToast({
          titulo: concluidas.map((id) => lab.missoes.find((m) => m.id === id)?.titulo).join(' · '),
          proxima: lab.missoes[novo.atual]?.titulo,
          chave: Date.now(),
        });
        setDicas(0);
        setResposta(false);
        if (novo.atual >= lab.missoes.length && !labsFeitos.get()[lab.id]) {
          labsFeitos.set((f) => ({ ...f, [lab.id]: { concluidoEm: new Date().toISOString() } }));
        }
      }
    },
    [lab],
  );

  const enviar = (dispId: string, linha: string) => {
    const atual = estadoRef.current.rede.dispositivos.find((x) => x.id === dispId)!;
    const t = terminaisRef.current[dispId] ?? TERMINAL_VAZIO;
    const prompt = promptDe(estadoRef.current.rede, atual, t.contexto);
    const res = rodarComando(estadoRef.current.rede, atual, linha, t.contexto);
    const limpar = res.saida.some((l) => l.texto === '\f');
    const novo: EstadoTerminal = {
      linhas: limpar ? [] : [...t.linhas, { texto: `${prompt} ${linha}`, tipo: 'eco' as const }, ...res.saida].slice(-500),
      historico: linha.trim() ? [...t.historico.filter((h) => h !== linha), linha].slice(-50) : t.historico,
      contexto: res.contexto,
    };
    terminaisRef.current = { ...terminaisRef.current, [dispId]: novo };
    setTerminais(terminaisRef.current);
    agir(res);
    if (fila && fila.disp === dispId && fila.linhas[0]?.trim() === linha.trim()) {
      const resto = fila.linhas.slice(1);
      setFila(resto.length ? { disp: dispId, linhas: resto, chave: Date.now() } : null);
    }
  };

  const abrir = (id: string, t?: Tela) => {
    setSel(id);
    if (t) setAbas((a) => ({ ...a, [id]: t }));
    janela.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const digitar = (m: Missao) => {
    if (!m.comando) return;
    const alvo = rede.dispositivos.find((x) => x.id === (m.onde ?? sel));
    if (!alvo || !temTerminal(alvo)) return;
    abrir(alvo.id, 'terminal');
    setFila({ disp: alvo.id, linhas: m.comando.split('\n'), chave: Date.now() });
  };

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 6000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const sugestao = useMemo(() => (fila && fila.disp === d.id ? { texto: fila.linhas[0], chave: fila.chave } : null), [fila, d.id]);

  const termo = terminais[d.id] ?? TERMINAL_VAZIO;
  const props = { rede, d, agir };
  let corpo: React.ReactNode;
  switch (tela) {
    case 'terminal':
      corpo = temTerminal(d) ? (
        <Terminal
          key={d.id}
          linhas={termo.linhas}
          historico={termo.historico}
          prompt={promptDe(rede, d, termo.contexto)}
          estilo={estiloTerminal(d, termo.contexto)}
          intro={
            d.proxyZabbix
              ? `Console do ${d.nome} (Debian 12, Zabbix proxy). Digite ajuda para ver os comandos.`
              : d.gerenciavel
                ? `Cabo de console (azul) ligado na porta CONSOLE do ${d.nome}, 9600 8N1. Digite ajuda para ver os comandos, ou ? para a lista do próprio switch.`
                : undefined
          }
          sugestao={sugestao}
          onEnviar={(l) => enviar(d.id, l)}
        />
      ) : null;
      break;
    case 'rede':
      corpo = <TelaRede key={d.id} {...props} />;
      break;
    case 'arquivos':
      corpo = <TelaArquivos key={d.id} {...props} />;
      break;
    case 'impressoras':
      corpo = <TelaImpressoras key={d.id} {...props} />;
      break;
    case 'sessao':
      corpo = <TelaSessao key={d.id} {...props} />;
      break;
    case 'pastas':
      corpo = <TelaPastas key={d.id} {...props} />;
      break;
    case 'usuarios':
      corpo = <TelaUsuarios key={d.id} {...props} />;
      break;
    case 'winbox':
      corpo = <TelaWinbox key={d.id} {...props} />;
      break;
    case 'portas':
      corpo = d.gerenciavel ? <TelaSwitchGerenciavel key={d.id} {...props} /> : <TelaPortas key={d.id} {...props} />;
      break;
    case 'provedor':
      corpo = <TelaProvedor rede={rede} />;
      break;
    case 'painel':
      corpo = d.impressora ? (
        <PainelImpressora key={d.id} {...props} />
      ) : d.servidor ? (
        <PainelServidor key={d.id} {...props} />
      ) : d.tipo === 'modem' ? (
        <PainelOnu key={d.id} {...props} />
      ) : d.nvr ? (
        <PainelNvr key={d.id} {...props} />
      ) : d.cameraIp ? (
        <PainelCameraIp key={d.id} {...props} />
      ) : d.ramal ? (
        <PainelTelefone key={d.id} {...props} />
      ) : d.tipo === 'camera' ? (
        <PainelDvr key={d.id} {...props} />
      ) : d.bmc ? (
        <CartaoBmc key={d.id} rede={rede} d={d} />
      ) : null;
      break;
    case 'navegador':
      corpo = <TelaNavegador key={d.id} {...props} memoria={memoria.current} />;
      break;
    case 'traseira':
      corpo = <TelaTraseira key={d.id} {...props} />;
      break;
    case 'celular':
      corpo = <TelaCelular key={d.id} {...props} memoria={memoria.current} />;
      break;
    case 'vpc':
      corpo = d.nuvem ? (
        <div className="nv nv-solta">
          <DiagramaVpc rede={rede} nuvemId={d.id} />
        </div>
      ) : null;
      break;
    case 'vm':
      corpo = d.vm ? <TelaVm key={d.id} rede={rede} d={d} /> : null;
      break;
    case 'agente':
      corpo = d.agente ? <TelaAgente key={d.id} {...props} /> : null;
      break;
    case 'monitor':
      corpo = d.zabbix ? <TelaMonitor key={d.id} rede={rede} d={d} /> : null;
      break;
    case 'hardware':
      corpo = d.chassi ? <ServidorFisico key={d.id} {...props} /> : null;
      break;
    case 'tarefas':
      corpo = <TelaGerenciador key={d.id} {...props} />;
      break;
    case 'agendador':
      corpo = <TelaAgendador key={d.id} {...props} />;
      break;
    case 'rack':
      corpo = <TelaRack key="rack" {...props} />;
      break;
    case 'scanner':
      corpo = <TelaScanner key={d.id} {...props} />;
      break;
  }

  const ondeNome = (id?: string) => {
    const x = rede.dispositivos.find((y) => y.id === id);
    return x ? nomeDe(x) : '';
  };
  const indice = LABORATORIOS.findIndex((l) => l.id === lab.id);
  const proximo = LABORATORIOS[indice + 1];
  const relacionados = lab.relacionados.map((id) => porId.get(id)).filter((e) => !!e);

  return (
    <div className="pagina-lab">
      <nav className="migalhas" aria-label="Caminho">
        <a href="#/lab">Laboratório</a> <span>/</span> <span>{lab.titulo}</span>
      </nav>
      <header className="lab-cabecalho">
        <div>
          <span className={`lab-nivel-selo ${lab.nivel}`}>{NIVEL_LAB[lab.nivel]}</span>
          {feitos[lab.id] && (
            <span className="lab-feito-selo">
              <Icone nome="check" tamanho={13} /> Terminado em {new Date(feitos[lab.id].concluidoEm).toLocaleDateString('pt-BR')}
            </span>
          )}
          <h1>{lab.titulo}</h1>
        </div>
        <button type="button" className="botao discreto" onClick={recomecar} title="Volta a rede ao estado inicial e as missões ao começo">
          <Icone nome="recomecar" tamanho={15} /> Recomeçar do zero
        </button>
      </header>

      <section className="lab-chamado">
        <span className="lab-chamado-selo">Chamado</span>
        <div dangerouslySetInnerHTML={html(renderizarSimples(lab.historia))} />
      </section>

      <div className="lab-grade">
        <div className="lab-bancada">
          <section className="lab-quadro" aria-label="Rede do laboratório">
            <Topologia
              rede={rede}
              selecionado={d.id}
              destacar={missao?.onde}
              animacao={anim}
              onSelecionar={(id) => abrir(id)}
              onCabo={(id) => {
                const atual = estadoRef.current.rede;
                const c = atual.cabos.find((x) => x.id === id)!;
                const pontas = [c.a, c.b].map((x) => atual.dispositivos.find((y) => y.id === x)!);
                const rtWeb = pontas.find((x) => x.sistema === 'roteador-web');
                // Wi-Fi não tem plugue: abre o aparelho. Cabo do roteador doméstico: escolhe a porta na traseira.
                if (c.semFio) abrir(pontas.find((x) => !x.roteador && x.tipo !== 'internet')?.id ?? c.a);
                else if (rtWeb) abrir(rtWeb.id, 'traseira');
                else agir(alternarCabo(atual, id));
              }}
            />
            <p className="lab-narracao" aria-live="polite">
              <Icone nome="raio" tamanho={14} /> {narracao}
            </p>
          </section>

          <section className="lab-janela" ref={janela} aria-label={`Tela de ${nomeDe(d)}`}>
            <header className="lab-janela-topo">
              <div className="lab-janela-nome">
                <strong>{nomeDe(d)}</strong>
                {sistemaDe(d) && <span>{sistemaDe(d)}</span>}
              </div>
              {telas.length > 1 && (
                <div className="lab-abas" role="tablist">
                  {telas.map((t) => (
                    <button key={t} type="button" role="tab" aria-selected={t === tela} className={t === tela ? 'ativa' : ''} onClick={() => setAbas((a) => ({ ...a, [d.id]: t }))}>
                      {rotuloTela(t, d)}
                    </button>
                  ))}
                </div>
              )}
            </header>
            <div className="lab-janela-corpo">{corpo}</div>
          </section>
        </div>

        <aside className="lab-missoes" aria-label="Missões">
          <div className="lab-progresso">
            <span>
              {terminou ? 'Todas as missões feitas' : `Missão ${estado.atual + 1} de ${lab.missoes.length}`}
            </span>
            <div className="lab-progresso-barra" role="progressbar" aria-valuemin={0} aria-valuemax={lab.missoes.length} aria-valuenow={estado.atual}>
              <span style={{ width: `${(estado.atual / lab.missoes.length) * 100}%` }} />
            </div>
          </div>

          {ultima && (
            <div className="lab-acertou" key={ultima.id}>
              <strong>
                <Icone nome="check" tamanho={15} /> {ultima.titulo}
              </strong>
              <p>
                <span className="lab-acertou-rotulo">Por que importa: </span>
                <span dangerouslySetInnerHTML={html(renderizarLinha(ultima.porque))} />
              </p>
            </div>
          )}

          {missao && (
            <div className="lab-missao" key={missao.id}>
              <span className="lab-missao-num">Missão {estado.atual + 1}</span>
              <h2>{missao.titulo}</h2>
              <p dangerouslySetInnerHTML={html(renderizarLinha(missao.texto))} />
              {missao.onde && missao.onde !== d.id && (
                <button type="button" className="botao" onClick={() => abrir(missao.onde!)}>
                  Abrir {ondeNome(missao.onde)} <Icone nome="direita" tamanho={14} />
                </button>
              )}
              {dicas > 0 && (
                <ul className="lab-dicas">
                  {missao.dicas.slice(0, dicas).map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              )}
              <div className="lab-missao-acoes">
                {dicas < missao.dicas.length && (
                  <button type="button" className="botao discreto" onClick={() => setDicas(dicas + 1)}>
                    Preciso de uma dica ({dicas + 1} de {missao.dicas.length})
                  </button>
                )}
                {missao.comando && !resposta && (
                  <button type="button" className="botao discreto" onClick={() => setResposta(true)}>
                    Mostrar a resposta
                  </button>
                )}
              </div>
              {missao.comando && resposta && (
                <div className="lab-resposta">
                  <pre>{missao.comando}</pre>
                  {(() => {
                    const alvo = rede.dispositivos.find((x) => x.id === (missao.onde ?? d.id));
                    return alvo && temTerminal(alvo) ? (
                      <button type="button" className="botao primario" onClick={() => digitar(missao)}>
                        Digitar no terminal de {nomeDe(alvo)}
                      </button>
                    ) : null;
                  })()}
                  <small>O comando aparece digitado: aperte Enter para rodar{missao.comando.includes('\n') ? ' (um de cada vez)' : ''}.</small>
                </div>
              )}
            </div>
          )}

          {terminou && (
            <div className="lab-fim">
              <div className="lab-fim-trofeu" aria-hidden="true">
                <Icone nome="trofeu" tamanho={30} />
              </div>
              <h2>Laboratório concluído!</h2>
              <div dangerouslySetInnerHTML={html(renderizarSimples(lab.conclusao))} />
              <div className="lab-fim-acoes">
                {proximo && (
                  <a className="botao primario" href={`#/lab/${proximo.id}`}>
                    Próximo: {proximo.titulo} <Icone nome="direita" tamanho={14} />
                  </a>
                )}
                <button type="button" className="botao" onClick={recomecar}>
                  Fazer de novo
                </button>
              </div>
            </div>
          )}

          <ol className="lab-lista">
            {lab.missoes.map((m, i) => (
              <li key={m.id} className={i < estado.atual ? 'feita' : i === estado.atual ? 'atual' : ''}>
                <span className="lab-lista-marca">{i < estado.atual ? <Icone nome="check" tamanho={12} /> : i + 1}</span>
                {m.titulo}
              </li>
            ))}
          </ol>
        </aside>
      </div>

      {toast && (
        <div className="lab-toast" key={toast.chave} role="status">
          <span className="lab-toast-check">
            <Icone nome="check" tamanho={16} />
          </span>
          <span>
            <strong>Missão cumprida:</strong> {toast.titulo}
            <small>{toast.proxima ? `Próxima: ${toast.proxima}` : 'Laboratório concluído!'}</small>
          </span>
        </div>
      )}

      {relacionados.length > 0 && (
        <section className="lab-estude">
          <h2>Para estudar junto</h2>
          <div className="tags">
            {relacionados.map((e) => (
              <a key={e!.id} className="tag" href={hrefDe(e!)}>
                {e!.titulo}
              </a>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
