---
id: n3-acesso-remoto
titulo: Acesso remoto seguro
tipo: desafio
nivel: 3
ordem: 3
categoria: seguranca
resumo: Dar acesso de casa sem abrir a porta para o mundo. VPN, RDP, SSH, MFA e o erro que mais derruba empresas.
relacionados: [vpn, rdp, ssh, iam-e-mfa, ransomware, firewall]
---

```questao
tipo: escolha
pergunta: O cliente pede para os funcionários acessarem o servidor de casa. Qual é o jeito mais seguro?
certa: VPN com usuário individual e MFA, e o RDP só por dentro dela
erradas:
  - Redirecionar a porta 3389 do roteador para o servidor
  - Trocar a porta do RDP para 33890 e redirecionar essa
  - Instalar um acesso remoto gratuito com a mesma senha para todos
explicacao: RDP exposto na internet é a porta de entrada mais comum de [[ransomware]]. Com [[vpn]], nada fica aberto para o mundo, cada pessoa tem o próprio acesso e o [[rdp]] só funciona para quem já está dentro.
revisar: [vpn, rdp, ransomware]
```

```questao
tipo: escolha
pergunta: Por que trocar a porta do RDP (de 3389 para 33890) **não** resolve a segurança?
certa: Robôs varrem todas as portas da internet e acham o RDP em qualquer porta, em pouco tempo
erradas:
  - Porque o Windows não aceita outra porta
  - Porque a porta 33890 é reservada
  - Porque deixa o acesso mais lento
explicacao: Mudar a porta só diminui um pouco o barulho nos logs. Um varredor encontra o serviço e tenta senhas do mesmo jeito. O que protege é não expor (VPN) e exigir MFA. Ver [[rdp]].
revisar: [rdp, ransomware]
```

```questao
tipo: escolha
pergunta: Como você confirma se o RDP do cliente está exposto na internet?
certa: De **fora** da rede do cliente (no 4G, por exemplo), roda `Test-NetConnection <ip-publico-do-cliente> -Port 3389`
erradas:
  - De dentro da rede, roda `ping 192.168.1.10`
  - Pergunta ao usuário se ele usa área de trabalho remota
  - Confere se o serviço de RDP está ligado no servidor
explicacao: Testar de dentro não diz nada sobre a exposição. Só um teste vindo da internet mostra se a porta responde para o mundo. Se o `TcpTestSucceeded` vier `True` a partir do 4G, o RDP está exposto.
revisar: [rdp, tcp-udp-portas]
```

```questao
tipo: multipla
pergunta: Quais destas medidas deixam o acesso remoto mais seguro?
certas:
  - MFA (segundo fator) no login
  - Um usuário por pessoa
  - Desativar no mesmo dia o acesso de quem saiu da empresa
erradas:
  - Um usuário compartilhado para a equipe toda
  - Anotar a senha no chamado para facilitar
explicacao: Usuário individual mostra quem fez o quê e permite cortar só uma pessoa. [[iam-e-mfa|MFA]] impede que uma senha vazada baste para entrar. Senha em chamado vira senha vazada.
revisar: [iam-e-mfa, vpn]
```

```questao
tipo: escolha
pergunta: No SSH, por que usar chave em vez de senha?
certa: A chave privada fica só com você e não dá para adivinhar por tentativa e erro como uma senha
erradas:
  - A chave deixa a conexão mais rápida
  - Com chave não precisa de firewall
  - A chave funciona mesmo sem rede
explicacao: Robôs tentam milhares de senhas por hora em todo [[ssh]] exposto. Uma chave tem tamanho que torna isso impossível. Depois de configurar a chave, desligue o login por senha.
revisar: [ssh]
```

```questao
tipo: associar
pergunta: Ligue cada protocolo à porta padrão dele.
pares:
  - [WireGuard, UDP 51820]
  - [OpenVPN, UDP 1194]
  - [IPsec, UDP 500 e 4500]
  - [RDP, TCP 3389]
explicacao: Para a [[vpn]] funcionar, essas portas precisam chegar ao equipamento que termina o túnel. Se o IPsec não sobe, uma das primeiras coisas a ver é se o UDP 500 e o 4500 estão passando.
revisar: [vpn, tcp-udp-portas]
```

```questao
tipo: escolha
pergunta: A VPN conecta, mas o usuário não acessa nada no escritório. A rede da casa dele é `192.168.1.0/24`, igual à do escritório. Qual é o problema?
certa: As redes se sobrepõem, então o PC acha que o destino está na rede de casa e não manda pelo túnel
erradas:
  - A senha da VPN está errada
  - O MTU está alto demais
  - O servidor do escritório está desligado
explicacao: Por isso se usa no cliente uma faixa pouco comum, como `192.168.37.0/24`, em vez da `192.168.0.0/24` ou `192.168.1.0/24`, que todo roteador doméstico usa. Ver [[vpn]].
revisar: [vpn, mascara-de-rede]
```
