/* Uma frase curta, embaixo do desenho, contando o que acabou de acontecer na rede. */
import type { EventoLab, Rede } from './tipos';

const ERROS_MAPEAR: Record<string, string> = {
  'acesso-negado': 'o servidor conferiu o crachá do usuário e negou o acesso',
  nome: 'o nome do servidor não foi encontrado (DNS)',
  rede: 'o servidor não respondeu na porta 445',
  compartilhamento: 'esse compartilhamento não existe no servidor',
  caminho: 'o caminho está em formato errado',
};

export function narrar(r: Rede, eventos: EventoLab[]): string | null {
  const nome = (id?: string) => {
    const d = r.dispositivos.find((x) => x.id === id);
    return d ? (d.roteador?.identidade ?? d.nome) : (id ?? '');
  };
  for (const e of [...eventos].reverse()) {
    switch (e.tipo) {
      case 'dhcp':
        if (e.ok) return `${nome(e.disp)} pediu um IP ao DHCP (Discover, Offer, Request, Ack) e recebeu ${e.alvo}.`;
        if (e.alvo?.startsWith('169.254.')) return `${nome(e.disp)} pediu IP e ninguém respondeu: ficou com ${e.alvo} (APIPA), que não sai da própria placa.`;
        return `${nome(e.disp)} ficou sem IP.`;
      case 'cabo':
        return e.ok ? 'Cabo ligado: a placa de rede acendeu o link.' : 'Cabo desligado: sem link, a placa não fala com ninguém.';
      case 'energia':
        return `${nome(e.disp)} ${e.ok ? 'ligou' : 'desligou'}.`;
      case 'ping':
        return e.ok ? `Ping de ${nome(e.disp)} para ${e.texto ?? e.alvo}: respondeu.` : `Ping de ${nome(e.disp)} para ${e.texto ?? e.alvo}: sem resposta.`;
      case 'tcp':
        return `${nome(e.disp)} testou a porta ${e.alvo?.split(':')[1]} de ${e.texto ?? e.alvo?.split(':')[0]}: ${e.ok ? 'aberta, o serviço atendeu' : 'fechada, ninguém atendeu'}.`;
      case 'nslookup':
        return e.ok ? `O DNS respondeu o IP de ${e.alvo}.` : `O DNS não resolveu ${e.alvo}.`;
      case 'mapear':
        return e.ok ? `${nome(e.disp)} abriu ${e.alvo}: o servidor conferiu as permissões e liberou.` : `${nome(e.disp)} tentou abrir ${e.alvo}: ${ERROS_MAPEAR[e.texto ?? ''] ?? 'falhou'}.`;
      case 'logon':
        return `${nome(e.disp)}: logon feito. O controlador de domínio entregou um crachá novo, com os grupos de agora.`;
      case 'ad-grupo': {
        const [u, g] = (e.alvo ?? '').split('>');
        return `No AD: ${u} ${e.ok ? 'entrou no' : 'saiu do'} grupo ${g}. Quem já está logado só percebe no próximo logon.`;
      }
      case 'compartilhar':
        return e.ok ? `Pasta compartilhada como \\\\${nome(e.disp)}\\${e.alvo}.` : 'Compartilhamento removido.';
      case 'ntfs':
        return `Permissões NTFS de ${e.alvo} atualizadas.`;
      case 'impressora-adicionada':
        return e.ok ? `O Windows achou a impressora em ${e.alvo} (porta 9100) e criou a porta TCP/IP.` : `Nenhuma impressora respondeu em ${e.alvo}.`;
      case 'impressao':
        return e.ok ? 'A impressora recebeu o trabalho na porta 9100 e imprimiu a página.' : 'O trabalho de impressão não chegou na impressora.';
      case 'arquivo':
        return e.ok ? `Arquivo ${e.alvo} gravado no servidor.` : 'Não deu para gravar o arquivo.';
      case 'config-ip':
        return e.alvo === 'dhcp' ? `${nome(e.disp)} voltou a pedir IP ao DHCP.` : `${nome(e.disp)} agora tem o IP fixo ${e.alvo}.`;
      case 'start-service':
        return e.ok ? `Serviço ${e.alvo} iniciado.` : `O serviço ${e.alvo} não subiu.`;
      case 'mover':
        return `Arquivo copiado pela rede para ${e.texto} e apagado da origem.`;
    }
  }
  return null;
}
