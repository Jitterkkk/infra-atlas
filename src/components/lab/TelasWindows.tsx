import { useEffect, useState, type FormEvent } from 'react';
import {
  abrirUnidade,
  adicionarImpressora,
  configurarIP,
  criarArquivo,
  desmapear,
  imprimirTeste,
  mapear,
  MENSAGEM_ACESSO,
  relogar,
  removerImpressora,
  renovar,
} from '../../lab/acoes';
import { ehIP, mascaraDe, mesmaRede, prefixoDe } from '../../lab/ip';
import { gruposNoAD, semDominio, temLink, testarPorta, type ErroAcesso } from '../../lab/rede';
import type { ConfigIP, Dispositivo, Rede, Resultado } from '../../lab/tipos';

export interface PropsTela {
  rede: Rede;
  d: Dispositivo;
  agir: (res: Resultado) => void;
}

/* ============ Configuração de IP (vale para PC e impressora) ============ */

export function validarIP(ip: string, mascara: string, gateway: string, dns: string[]): { cfg?: ConfigIP; erro?: string } {
  if (!ehIP(ip)) return { erro: 'O endereço IP não é válido. Exemplo: 192.168.1.50' };
  const prefixo = prefixoDe(mascara);
  if (prefixo === null || prefixo < 8 || prefixo > 30) return { erro: 'A máscara não é válida. Na rede do escritório ela é 255.255.255.0' };
  if (gateway && !ehIP(gateway)) return { erro: 'O gateway não é um IP válido.' };
  if (gateway && !mesmaRede(ip, gateway, prefixo)) return { erro: `O gateway ${gateway} não está na mesma rede que ${ip}/${prefixo}. O PC nunca conseguiria falar com ele.` };
  if (gateway === ip) return { erro: 'O IP e o gateway não podem ser iguais.' };
  const lista = dns.filter(Boolean);
  if (lista.some((x) => !ehIP(x))) return { erro: 'Um dos servidores DNS não é um IP válido.' };
  return { cfg: { modo: 'estatico', ip, prefixo, gateway: gateway || undefined, dns: lista } };
}

export function TelaRede({ rede, d, agir }: PropsTela) {
  const atual = d.ip;
  const [modo, setModo] = useState<'dhcp' | 'estatico'>(atual?.modo ?? 'dhcp');
  const [ip, setIp] = useState(atual?.modo === 'estatico' ? (atual.ip ?? '') : '');
  const [mascara, setMascara] = useState(atual?.modo === 'estatico' && atual.prefixo !== undefined ? mascaraDe(atual.prefixo) : '255.255.255.0');
  const [gateway, setGateway] = useState(atual?.modo === 'estatico' ? (atual.gateway ?? '') : '');
  const [dns1, setDns1] = useState(atual?.modo === 'estatico' ? (atual.dns[0] ?? '') : '');
  const [dns2, setDns2] = useState(atual?.modo === 'estatico' ? (atual.dns[1] ?? '') : '');
  const [msg, setMsg] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null);

  const aplicar = (e: FormEvent) => {
    e.preventDefault();
    if (modo === 'dhcp') {
      agir(configurarIP(rede, d.id, { modo: 'dhcp', dns: [] }));
      setMsg({ tipo: 'ok', texto: 'Pronto: a placa vai pedir IP ao DHCP.' });
      return;
    }
    const v = validarIP(ip.trim(), mascara.trim(), gateway.trim(), [dns1.trim(), dns2.trim()]);
    if (!v.cfg) return setMsg({ tipo: 'erro', texto: v.erro! });
    agir(configurarIP(rede, d.id, v.cfg));
    setMsg({ tipo: 'ok', texto: 'Configuração aplicada.' });
  };

  const link = temLink(rede, d.id);
  return (
    <div className="win-janela">
      <div className="win-titulo">Propriedades de Protocolo IP Versão 4 (TCP/IPv4)</div>
      <form className="win-corpo" onSubmit={aplicar}>
        <p className="win-status">
          <span className={`lab-bolinha ${link ? (atual?.ip && !atual.apipa ? 'ok' : 'alerta') : 'erro'}`} />
          Agora: {!link ? 'cabo desconectado' : atual?.ip ? `${atual.ip}${atual.apipa ? ' (APIPA: o DHCP não respondeu)' : ''} · ${atual.modo === 'dhcp' ? 'automático (DHCP)' : 'fixo'}` : 'sem IP'}
          {atual?.modo === 'dhcp' && link && (
            <button type="button" className="botao discreto win-mini" onClick={() => agir(renovar(rede, d.id))}>
              Renovar
            </button>
          )}
        </p>
        <fieldset className="win-grupo">
          <label className="win-radio">
            <input type="radio" checked={modo === 'dhcp'} onChange={() => setModo('dhcp')} /> Obter um endereço IP automaticamente
          </label>
          <label className="win-radio">
            <input type="radio" checked={modo === 'estatico'} onChange={() => setModo('estatico')} /> Usar o seguinte endereço IP:
          </label>
          <div className={`win-campos${modo === 'dhcp' ? ' inativo' : ''}`}>
            <label>
              Endereço IP: <input value={ip} onChange={(e) => setIp(e.target.value)} disabled={modo === 'dhcp'} placeholder="192.168.1.50" />
            </label>
            <label>
              Máscara de sub-rede: <input value={mascara} onChange={(e) => setMascara(e.target.value)} disabled={modo === 'dhcp'} />
            </label>
            <label>
              Gateway padrão: <input value={gateway} onChange={(e) => setGateway(e.target.value)} disabled={modo === 'dhcp'} placeholder="192.168.1.1" />
            </label>
            <label>
              Servidor DNS preferencial: <input value={dns1} onChange={(e) => setDns1(e.target.value)} disabled={modo === 'dhcp'} />
            </label>
            <label>
              Servidor DNS alternativo: <input value={dns2} onChange={(e) => setDns2(e.target.value)} disabled={modo === 'dhcp'} />
            </label>
          </div>
        </fieldset>
        {msg && <p className={`win-msg ${msg.tipo}`}>{msg.texto}</p>}
        <div className="win-botoes">
          <button type="submit" className="botao primario">
            OK
          </button>
        </div>
      </form>
    </div>
  );
}

/* ============ Explorador de arquivos ============ */

const LETRAS = 'FGHIJKLMNOPQRSTUVWXYZ'.split('').map((l) => `${l}:`);

function iconeArquivo(nome: string) {
  if (/\.xlsx?$/i.test(nome)) return 'xls';
  if (/\.docx?$/i.test(nome)) return 'doc';
  if (/\.pdf$/i.test(nome)) return 'pdf';
  return 'arq';
}

function ErroWindows({ caminho, erro, fechar }: { caminho: string; erro: ErroAcesso; fechar: () => void }) {
  return (
    <div className="win-erro" role="alertdialog" aria-label="Erro do Windows">
      <div className="win-erro-icone" aria-hidden="true">
        ✕
      </div>
      <div>
        <strong>{caminho}</strong>
        <p>{erro === 'acesso-negado' ? `O Windows não pode acessar ${caminho}. ${MENSAGEM_ACESSO[erro]}` : MENSAGEM_ACESSO[erro]}</p>
        {erro === 'acesso-negado' && <p className="win-erro-dica">Entre em contato com o administrador da rede para pedir acesso.</p>}
      </div>
      <button type="button" className="botao" onClick={fechar}>
        Fechar
      </button>
    </div>
  );
}

export function TelaArquivos({ rede, d, agir }: PropsTela) {
  const unidades = d.unidades ?? [];
  const [aberta, setAberta] = useState<string | null>(unidades[0]?.letra ?? null);
  const [mapeando, setMapeando] = useState(false);
  const livres = LETRAS.filter((l) => !unidades.some((u) => u.letra === l));
  const [letra, setLetra] = useState(livres[0] ?? 'Z:');
  const [caminho, setCaminho] = useState('');
  const [erro, setErro] = useState<{ caminho: string; erro: ErroAcesso } | null>(null);
  const [novo, setNovo] = useState('');
  const [aviso, setAviso] = useState('');

  const concluir = (e: FormEvent) => {
    e.preventDefault();
    const unc = caminho.trim();
    const res = mapear(rede, d.id, letra, unc);
    agir(res);
    if (res.erro) {
      setErro({ caminho: unc || '(vazio)', erro: res.erro });
      return;
    }
    setMapeando(false);
    setAberta(letra);
    setCaminho('');
  };

  const conteudo = aberta ? abrirUnidade(rede, d.id, aberta) : null;
  const unidade = unidades.find((u) => u.letra === aberta);

  const criar = (e: FormEvent) => {
    e.preventDefault();
    if (!aberta || !novo.trim()) return;
    const res = criarArquivo(rede, d.id, aberta, novo.trim());
    agir(res);
    setAviso(res.ok ? `"${novo.trim()}" salvo no servidor.` : (res.mensagem ?? 'Não foi possível salvar.'));
    if (res.ok) setNovo('');
  };

  return (
    <div className="win-janela win-explorer">
      <div className="win-titulo">Explorador de Arquivos · {d.sessao ? semDominio(d.sessao.usuario) : d.nome}</div>
      <div className="win-barra">
        <button
          type="button"
          className="botao"
          onClick={() => {
            setMapeando(true);
            setLetra(livres[0] ?? 'Z:');
          }}
        >
          Mapear unidade de rede
        </button>
        {unidade && (
          <button
            type="button"
            className="botao discreto"
            onClick={() => {
              agir(desmapear(rede, d.id, unidade.letra));
              setAberta(null);
            }}
          >
            Desconectar {unidade.letra}
          </button>
        )}
      </div>
      <div className="win-explorer-corpo">
        <nav className="win-arvore" aria-label="Unidades">
          <div className="win-arvore-titulo">Este Computador</div>
          <button type="button" className="win-unidade" disabled>
            <span className="win-ic disco" /> Disco Local (C:)
          </button>
          {unidades.map((u) => (
            <button key={u.letra} type="button" className={`win-unidade${aberta === u.letra ? ' ativa' : ''}`} onClick={() => setAberta(u.letra)}>
              <span className="win-ic rede" /> {u.caminho.split('\\').pop()} ({u.caminho.split('\\')[2]}) ({u.letra})
            </button>
          ))}
          {!unidades.length && <p className="win-vazio">Nenhuma unidade de rede ainda.</p>}
        </nav>
        <div className="win-conteudo">
          {!unidade && <p className="win-vazio">Escolha uma unidade à esquerda ou use "Mapear unidade de rede".</p>}
          {unidade && conteudo && !conteudo.ok && (
            <div className="win-conteudo-erro">
              <strong>{unidade.letra} não está acessível.</strong>
              <p>{MENSAGEM_ACESSO[conteudo.erro ?? 'rede']}</p>
            </div>
          )}
          {unidade && conteudo?.ok && (
            <>
              <div className="win-caminho">{unidade.caminho}</div>
              <ul className="win-arquivos">
                {conteudo.arquivos.map((f) => (
                  <li key={f}>
                    <span className={`win-ic ${iconeArquivo(f)}`} /> {f}
                  </li>
                ))}
                {!conteudo.arquivos.length && <li className="win-vazio">Esta pasta está vazia.</li>}
              </ul>
              <form className="win-novo" onSubmit={criar}>
                <input value={novo} onChange={(e) => setNovo(e.target.value)} placeholder="Relatório de dezembro.xlsx" aria-label="Nome do arquivo novo" />
                <button type="submit" className="botao" disabled={!novo.trim()}>
                  Novo arquivo
                </button>
              </form>
              <p className="win-permissao">Sua permissão aqui: {conteudo.nivel >= 2 ? 'ler e gravar' : 'só leitura'}</p>
              {aviso && <p className="win-msg">{aviso}</p>}
            </>
          )}
        </div>
      </div>

      {mapeando && (
        <form className="win-dialogo" onSubmit={concluir}>
          <div className="win-titulo">Mapear unidade de rede</div>
          <div className="win-corpo">
            <p>Qual pasta de rede você quer mapear?</p>
            <label>
              Unidade:{' '}
              <select value={letra} onChange={(e) => setLetra(e.target.value)}>
                {livres.map((l) => (
                  <option key={l}>{l}</option>
                ))}
              </select>
            </label>
            <label>
              Pasta: <input value={caminho} onChange={(e) => setCaminho(e.target.value)} placeholder="\\servidor\compartilhamento" autoFocus spellCheck={false} />
            </label>
            <label className="win-radio">
              <input type="checkbox" defaultChecked /> Reconectar ao entrar
            </label>
            <p className="win-exemplo">Exemplo: \\SRV-ARQ01\Financeiro (duas barras, nome do servidor, uma barra, nome do compartilhamento)</p>
            <div className="win-botoes">
              <button type="submit" className="botao primario">
                Concluir
              </button>
              <button type="button" className="botao" onClick={() => setMapeando(false)}>
                Cancelar
              </button>
            </div>
          </div>
        </form>
      )}
      {erro && <ErroWindows caminho={erro.caminho} erro={erro.erro} fechar={() => setErro(null)} />}
    </div>
  );
}

/* ============ Impressoras ============ */

export function TelaImpressoras({ rede, d, agir }: PropsTela) {
  const lista = d.impressoras ?? [];
  const [passo, setPasso] = useState<0 | 1 | 2 | 3>(0);
  const [ip, setIp] = useState('');
  const [nome, setNome] = useState('Impressora da Recepção');
  const [msg, setMsg] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null);
  const [buscando, setBuscando] = useState(false);

  useEffect(() => {
    if (passo !== 1) return;
    setBuscando(true);
    const t = window.setTimeout(() => setBuscando(false), 1600);
    return () => window.clearTimeout(t);
  }, [passo]);

  const adicionar = (e: FormEvent) => {
    e.preventDefault();
    if (!ehIP(ip.trim())) return setMsg({ tipo: 'erro', texto: 'Digite o IP da impressora, por exemplo 192.168.1.50.' });
    const res = adicionarImpressora(rede, d.id, ip.trim(), nome.trim() || 'Impressora');
    agir(res);
    if (!res.ok) return setMsg({ tipo: 'erro', texto: `O Windows não encontrou uma impressora em ${ip.trim()}. Ela está ligada? O IP está certo? Teste com ping.` });
    setMsg(null);
    setPasso(3);
  };

  const testar = (n: string) => {
    const res = imprimirTeste(rede, d.id, n);
    agir(res);
    setMsg(res.ok ? { tipo: 'ok', texto: 'Página de teste enviada para a impressora.' } : { tipo: 'erro', texto: 'A impressora não respondeu na porta 9100. Ela mudou de IP ou está desligada?' });
  };

  return (
    <div className="win-janela">
      <div className="win-titulo">Configurações › Bluetooth e dispositivos › Impressoras e scanners</div>
      <div className="win-corpo">
        {passo === 0 && (
          <>
            <button type="button" className="botao primario" onClick={() => setPasso(1)}>
              + Adicionar dispositivo
            </button>
            <ul className="win-impressoras">
              {lista.map((i) => {
                const pronta = testarPorta(rede, d.id, i.ip, 9100).aberta;
                return (
                  <li key={i.nome}>
                    <span className="win-ic impressora" />
                    <div>
                      <strong>{i.nome}</strong>
                      <span className={pronta ? 'ok' : 'erro'}>
                        {pronta ? 'Pronta' : 'Offline'} · porta IP_{i.ip}
                      </span>
                    </div>
                    <button type="button" className="botao" onClick={() => testar(i.nome)}>
                      Imprimir página de teste
                    </button>
                    <button type="button" className="botao discreto" onClick={() => agir(removerImpressora(rede, d.id, i.nome))}>
                      Remover
                    </button>
                  </li>
                );
              })}
              {!lista.length && <li className="win-vazio">Nenhuma impressora instalada.</li>}
            </ul>
          </>
        )}
        {passo === 1 && (
          <div className="win-assistente">
            {buscando ? (
              <p className="win-procurando">
                <span className="lab-girando" aria-hidden="true" /> Procurando impressoras...
              </p>
            ) : (
              <p className="win-vazio">
                Nenhuma impressora encontrada automaticamente. Impressora de rede com IP fixo quase sempre se adiciona pelo
                endereço.
              </p>
            )}
            <button type="button" className="win-link" onClick={() => setPasso(2)}>
              A impressora que eu quero não está na lista
            </button>
            <div className="win-botoes">
              <button type="button" className="botao" onClick={() => setPasso(0)}>
                Cancelar
              </button>
            </div>
          </div>
        )}
        {passo === 2 && (
          <form className="win-assistente" onSubmit={adicionar}>
            <strong>Localizar uma impressora por outras opções</strong>
            <label className="win-radio apagado">
              <input type="radio" disabled /> Procurar uma impressora compartilhada pelo nome
            </label>
            <label className="win-radio">
              <input type="radio" checked readOnly /> Adicionar uma impressora usando um endereço TCP/IP ou nome de host
            </label>
            <label>
              Nome do host ou endereço IP: <input value={ip} onChange={(e) => setIp(e.target.value)} placeholder="192.168.1.50" autoFocus />
            </label>
            <label>
              Nome da impressora: <input value={nome} onChange={(e) => setNome(e.target.value)} />
            </label>
            <div className="win-botoes">
              <button type="submit" className="botao primario">
                Avançar
              </button>
              <button type="button" className="botao" onClick={() => setPasso(0)}>
                Cancelar
              </button>
            </div>
          </form>
        )}
        {passo === 3 && (
          <div className="win-assistente">
            <p className="win-msg ok">Você adicionou {nome} com êxito.</p>
            <p>O Windows criou uma porta TCP/IP apontando para {ip}, porta 9100.</p>
            <div className="win-botoes">
              <button
                type="button"
                className="botao primario"
                onClick={() => {
                  testar(nome.trim() || 'Impressora');
                  setPasso(0);
                }}
              >
                Imprimir página de teste
              </button>
              <button type="button" className="botao" onClick={() => setPasso(0)}>
                Concluir
              </button>
            </div>
          </div>
        )}
        {msg && <p className={`win-msg ${msg.tipo}`}>{msg.texto}</p>}
      </div>
    </div>
  );
}

/* ============ Sessão do usuário ============ */

export function TelaSessao({ rede, d, agir }: PropsTela) {
  const [aviso, setAviso] = useState('');
  if (!d.sessao) return <p className="win-vazio">Ninguém logado neste computador.</p>;
  const login = semDominio(d.sessao.usuario);
  const doAD = gruposNoAD(rede, d.sessao.usuario);
  const novos = doAD.filter((g) => !d.sessao!.grupos.includes(g));
  const sairam = d.sessao.grupos.filter((g) => !doAD.includes(g));

  return (
    <div className="win-janela">
      <div className="win-titulo">Sessão do Windows</div>
      <div className="win-corpo lab-sessao">
        <div className="lab-cracha">
          <div className="lab-avatar">{login.charAt(0).toUpperCase()}</div>
          <div>
            <strong>{d.sessao.usuario}</strong>
            <span>Crachá desta sessão (lido no logon)</span>
          </div>
          <ul className="lab-grupos">
            <li className="auto">Usuários do domínio</li>
            {d.sessao.grupos.map((g) => (
              <li key={g}>{g}</li>
            ))}
          </ul>
        </div>
        {(novos.length > 0 || sairam.length > 0) && (
          <p className="win-msg alerta">
            O AD já mudou os grupos de {login}
            {novos.length ? `: entrou em ${novos.join(', ')}` : ''}
            {sairam.length ? `${novos.length ? ';' : ':'} saiu de ${sairam.join(', ')}` : ''}. O crachá acima só muda no próximo logon.
          </p>
        )}
        <button
          type="button"
          className="botao primario"
          onClick={() => {
            agir(relogar(rede, d.id));
            setAviso('Logoff e logon feitos. O controlador de domínio entregou um crachá novo.');
          }}
        >
          Sair e entrar de novo
        </button>
        {aviso && <p className="win-msg ok">{aviso}</p>}
      </div>
    </div>
  );
}
