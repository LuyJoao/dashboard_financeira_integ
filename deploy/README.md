# Guia do servidor (PostgreSQL + API em uma máquina da empresa)

Este guia é para quem **nunca configurou um servidor**. Siga na ordem, sem pular etapas.
Cada passo diz o que fazer, o comando exato, o que deve aparecer na tela e o que fazer se der errado.

```
App desktop (PCs da empresa) ──HTTP──► Máquina servidora: API (porta 8000) ──► PostgreSQL (só local)
```

- A **máquina servidora** guarda o banco e a API. Fica ligada o dia todo.
- Os **PCs dos usuários** só instalam o app desktop. Não instalam Python nem PostgreSQL.
- O PostgreSQL **nunca** é acessado pela rede. Só a API fala com ele, na própria máquina.
- Na rede local usamos **HTTP** (sem cadeado). É aceitável numa rede interna confiável.
  Para acesso pela internet, use VPN — **nunca** exponha a API direto na internet.

**O que você vai instalar no servidor:** PostgreSQL, Python 3.11+ e o projeto (API).
Tempo estimado: 1 a 2 horas na primeira vez.

---

## Antes de começar: checklist

- [ ] Um PC/servidor **Windows 10 ou 11** que possa ficar ligado nos horários de uso.
- [ ] Você tem acesso de **administrador** nessa máquina (para instalar programas e abrir portas).
- [ ] A máquina está na **mesma rede** dos PCs que vão usar o app (mesmo roteador/switch).
- [ ] Você sabe o **IP do roteador** (normalmente `192.168.0.1` ou `192.168.1.1`).
- [ ] A máquina **não** vai dormir/hibernar (Passo 1.3).
- [ ] A pasta do projeto pode ficar em um caminho simples, **sem OneDrive** e sem acentos.
      Exemplo usado neste guia: `C:\pagamentos`. Se o seu caminho for outro, troque nos comandos.

> Dica: use **Prompt de Comando (cmd)** ou **PowerShell**. Os comandos deste guia são de `cmd`,
> salvo quando indicado "no PowerShell". Para abrir: tecla Windows → digite `cmd` → Enter.
> Para abrir como administrador: clique com o botão direito → "Executar como administrador".

---

## Passo 1 — Preparar a máquina e fixar o IP

### 1.1 Descobrir o IP atual

No `cmd`, rode:

```
ipconfig
```

Procure o adaptador de rede que está em uso (Ethernet ou Wi-Fi) e anote:

- **Endereço IPv4** → ex.: `192.168.1.50`
- **Gateway Padrão** → ex.: `192.168.1.1` (esse é o IP do roteador)

### 1.2 Reservar esse IP no roteador (IP fixo)

Se o IP da máquina mudar, todos os apps param de conectar. Por isso ele precisa ser fixo.

1. Abra o navegador e acesse o IP do **Gateway** (ex.: `http://192.168.1.1`).
2. Entre com usuário/senha do roteador (se não souber, veja na etiqueta dele ou com quem o instalou).
3. Procure algo como **DHCP** → **Reserva de endereço / Static DHCP / Reserva de IP**.
4. Adicione uma reserva usando o **endereço MAC** da máquina servidora
   (no `cmd`: `ipconfig /all` → "Endereço Físico") e o IP anotado (ex.: `192.168.1.50`).
5. Salve. Reinicie a máquina servidora e confirme com `ipconfig` que o IP continua o mesmo.

> Se não conseguir acessar o roteador, uma alternativa é configurar IP fixo direto no Windows
> (Configurações → Rede → Propriedades do adaptador → IPv4). Mas prefira a reserva no roteador,
> que evita conflito de IP com outros aparelhos.

### 1.3 Impedir que a máquina durma

Painel de Controle → **Opções de Energia** → **Alterar configurações do plano**:

- "Colocar o computador em suspensão": **Nunca**
- "Desligar a tela": pode manter (a tela apagar não desliga a API)

Anote o IP final: **`IP_DO_SERVIDOR`**. Você vai usá-lo várias vezes daqui pra frente.

---

## Passo 2 — Instalar o PostgreSQL

1. Baixe em **https://www.postgresql.org/download/windows/** → "Download the installer".
   Use a versão **16** (ou a mais recente estável).
2. Execute o instalador. Aceite os padrões e **anote a pasta de instalação**:
   `C:\Program Files\PostgreSQL\16` (o número muda conforme a versão).
3. Na tela de senha, defina a senha do superusuário **`postgres`**.
   Guarde essa senha: você vai precisar dela no próximo passo.
4. Porta: mantenha **5432**.
5. Avance até o fim. O serviço do PostgreSQL já é iniciado automaticamente com o Windows.

Para conferir se está rodando, no `cmd`:

```
sc query postgresql-x64-16
```

Deve aparecer `STATE : 4  RUNNING`. (Se a versão for outra, o nome do serviço muda —
descubra com `sc query state= all | findstr /i postgres`.)

---

## Passo 3 — Criar o usuário e o banco

1. Menu Iniciar → **SQL Shell (psql)**.
2. Pressione **Enter** em todas as perguntas (Server, Database, Port, Username = `postgres`).
3. Digite a senha do `postgres` que você criou no Passo 2.
4. Quando aparecer `postgres=#`, cole os comandos abaixo **um por vez** (com ponto e vírgula):

```sql
CREATE USER app WITH PASSWORD 'SENHA_LONGA_AQUI';
CREATE DATABASE pagamentos OWNER app;
```

Regras para a senha:

- Use **só letras e números** (ex.: `IntegPagamentos2026`). Caracteres como `@ # % & :` quebram
  a URL de conexão e dão erro difícil de entender.
- Mínimo de 12 caracteres. Anote-a: ela vai no arquivo `.env`.

Confira se o banco foi criado:

```sql
\l
```

Deve aparecer `pagamentos` na lista. Saia com:

```sql
\q
```

> Se der `FATAL: password authentication failed`, a senha do `postgres` está errada.
> Se der `database "pagamentos" already exists`, o banco já existe — pode seguir.

---

## Passo 4 — Instalar o Python

1. Baixe em **https://www.python.org/downloads/windows/** → "Windows installer (64-bit)".
   Use **3.11 ou superior**.
2. No instalador, **marque a caixa "Add python.exe to PATH"** (importante!) e clique em
   "Install Now".
3. Feche e abra o `cmd` de novo e teste:

```
python --version
```

Deve mostrar algo como `Python 3.12.4`. Se mostrar "não é reconhecido", reinstale marcando a
caixa do PATH ou reinicie a máquina.

---

## Passo 5 — Copiar o projeto para a máquina

Escolha **uma** forma:

**A) Com Git (recomendado, permite atualizar depois):**

```
cd C:\
git clone URL_DO_REPOSITORIO pagamentos
```

**B) Sem Git:** copie a pasta do projeto para `C:\pagamentos` (pendrive, pasta de rede, etc.).
Não copie a pasta `.venv` nem `node_modules` — elas serão criadas aqui.

No fim, deve existir:

```
C:\pagamentos\backend
C:\pagamentos\desktop
C:\pagamentos\deploy
```

---

## Passo 6 — Criar o ambiente Python e instalar as dependências

No `cmd`:

```
cd C:\pagamentos\backend
python -m venv .venv
.venv\Scripts\activate
```

O prompt passa a começar com `(.venv)`. Isso significa que o ambiente está ativo.
**Sempre que abrir um `cmd` novo para mexer na API, ative de novo** com
`C:\pagamentos\backend\.venv\Scripts\activate`.

Agora instale as dependências:

```
pip install -r requirements.txt
```

Vai baixar bastante coisa (pandas, FastAPI etc.) e terminar com `Successfully installed ...`.

> Se aparecer erro de compilação, confirme que o Python é 64 bits e que tem internet.

---

## Passo 7 — Criar o arquivo de configuração `.env`

O projeto traz um modelo em `backend\app\env.example`. Copie para `backend\.env`:

```
copy app\env.example .env
```

Abra para editar (Notepad):

```
notepad .env
```

Preencha assim (trocando pelos seus valores):

```ini
DATABASE_URL=postgresql+psycopg://app:SENHA_LONGA_AQUI@localhost:5432/pagamentos
SECRET_KEY=COLE_AQUI_A_CHAVE_GERADA
ACCESS_TOKEN_MINUTES=60
RESET_TOKEN_MINUTES=30
CORS_ORIGINS=["http://localhost:5173","null"]
```

- **DATABASE_URL**: usuário `app`, a senha do Passo 3, host `localhost`, porta `5432`, banco
  `pagamentos`. Não mude o `+psycopg`.
- **SECRET_KEY**: assinatura dos logins. Gere uma nova (não use a do exemplo) rodando, no `cmd`
  com o venv ativo:

```
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

Copie a saída e cole em `SECRET_KEY=`. Se você trocar essa chave depois, todos os usuários
precisarão fazer login de novo (não perde dados).

- **CORS_ORIGINS**: mantenha como está. `"null"` é a origem do app Electron instalado;
  `http://localhost:5173` é só para desenvolvimento.

Opcional — e-mail de "esqueci a senha": sem SMTP, o código aparece no console da API (serve para
testar, mas não para uso real). Para enviar e-mail de verdade, preencha:

```ini
SMTP_HOST=smtp.seudominio.com.br
SMTP_PORT=587
SMTP_SEGURANCA=starttls
SMTP_USUARIO=naoresponda@seudominio.com.br
SMTP_SENHA=senha_do_email
SMTP_REMETENTE=INTEG <naoresponda@seudominio.com.br>
```

Depois teste com:

```
python -m app.testar_email seu@email.com
```

Salve o arquivo e feche o Notepad. **Não** envie esse `.env` por WhatsApp/e-mail nem suba para o
Git — ele contém senhas.

---

## Passo 8 — Criar as tabelas do banco e o primeiro administrador

Com o venv ativo e estando em `C:\pagamentos\backend`:

```
alembic upgrade head
```

Isso cria/atualiza **todas as tabelas** e já cadastra as contas fixas e a categoria de sistema.
Deve terminar com várias linhas `Running upgrade ...`. Se aparecer erro de conexão, revise a
`DATABASE_URL` no `.env` (senha errada é o caso mais comum).

Agora crie o primeiro usuário administrador (troque e-mail, nome e senha):

```
python -m app.seed admin@empresa.com "Administrador" SenhaForte123
```

Deve mostrar `Administrador criado.` Use esse login no app depois.

> Sempre que atualizar o sistema para uma versão nova, rode `alembic upgrade head` de novo
> antes de reiniciar a API.

---

## Passo 9 — Testar a API na própria máquina

```
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

Deve aparecer `Uvicorn running on http://0.0.0.0:8000`. **Deixe essa janela aberta** e, em outra
janela, abra o navegador na própria máquina:

- **http://localhost:8000/api/health** → deve mostrar `{"ok":true}`
- **http://localhost:8000/docs** → página de documentação da API (prova que está funcionando)

Volte ao `cmd` e pare a API com **Ctrl+C** (vamos configurar o início automático adiante).

---

## Passo 10 — Liberar a porta 8000 no firewall (só rede local)

Abra o **PowerShell como administrador** e rode:

```powershell
netsh advfirewall firewall add rule name="Pagamentos API" dir=in action=allow protocol=TCP localport=8000 profile=private
```

A regra vale para redes marcadas como **Privada**. Confira como o Windows vê a rede atual:

```powershell
Get-NetConnectionProfile
```

Em `NetworkCategory` deve estar `Private`. Se estiver `Public` (rede "não identificada"), ou mude
a rede para privada (Configurações → Rede → Propriedades → Perfil de rede: Privada) ou crie a
regra com `profile=any` no lugar de `profile=private`.

> ⚠️ **Não** crie redirecionamento de portas (port forwarding) no roteador.
> ⚠️ **Não** libere a porta **5432**. O banco só é acessado pela própria máquina.

---

## Passo 11 — Testar de outro computador da rede

Na máquina servidora, suba a API de novo (Passo 9) ou use o início automático do Passo 12.
Em **outro PC** da mesma rede, abra o navegador:

```
http://IP_DO_SERVIDOR:8000/api/health
```

Exemplo: `http://192.168.1.50:8000/api/health` → deve mostrar `{"ok":true}`.

Se não abrir, veja "Problemas comuns" no fim deste guia.

---

## Passo 12 — Iniciar a API automaticamente com o Windows

O script `deploy\windows\iniciar-api.bat` já ativa o venv e sobe a API. Registre-o como tarefa
do Windows (PowerShell **como administrador**):

```powershell
schtasks /create /tn "PagamentosAPI" /tr "C:\pagamentos\deploy\windows\iniciar-api.bat" /sc onstart /ru SYSTEM /rl highest
```

- `/sc onstart` → roda quando o Windows liga (não precisa ninguém logar).
- `/ru SYSTEM` → roda como serviço do sistema.
- Ajuste o caminho se o projeto não estiver em `C:\pagamentos`.

Teste sem reiniciar a máquina:

```powershell
schtasks /run /tn "PagamentosAPI"
```

Aguarde ~10 segundos e confira se a porta está escutando:

```powershell
netstat -ano | findstr :8000
```

Deve aparecer uma linha com `LISTENING`. Depois teste
`http://IP_DO_SERVIDOR:8000/api/health` no navegador.

Se precisar parar a API:

```powershell
schtasks /end /tn "PagamentosAPI"
```

> A tarefa como `SYSTEM` não mostra janela nem logs. Se a API não subir, teste o `.bat` clicando
> duas vezes nele: se aparecer erro, o problema está no script/ambiente, não na tarefa.
> Para reiniciar após atualizar o código: `schtasks /end` e depois `schtasks /run`.

---

## Passo 13 — Backup diário (obrigatório)

### 13.1 Configurar o script

Abra `C:\pagamentos\deploy\windows\backup.ps1` no Notepad e ajuste as duas primeiras variáveis:

```powershell
$PgBin  = "C:\Program Files\PostgreSQL\16\bin"   # confira a versão instalada
$Dest   = "D:\Backups\pagamentos"                # ideal: OUTRO disco ou pasta de rede
$Manter = 14                                     # quantos backups guardar
```

- `$PgBin`: pasta `bin` da versão que você instalou (veja em `C:\Program Files\PostgreSQL`).
- `$Dest`: **nunca** deixe no mesmo disco do banco. Se a máquina só tem um disco, use uma pasta
  de rede (ex.: `\\servidor-arquivos\backups\pagamentos`) ou um HD externo.

### 13.2 Testar o backup na mão (antes de agendar)

```powershell
powershell -ExecutionPolicy Bypass -File C:\pagamentos\deploy\windows\backup.ps1
```

Depois confira se o arquivo `.dump` apareceu em `$Dest`:

```powershell
dir D:\Backups\pagamentos
```

### 13.3 Agendar todo dia às 22h

```powershell
schtasks /create /tn "PagamentosBackup" /tr "powershell -ExecutionPolicy Bypass -File C:\pagamentos\deploy\windows\backup.ps1" /sc daily /st 22:00 /ru SYSTEM
```

Para testar a tarefa agora: `schtasks /run /tn "PagamentosBackup"`.

> Se `$Dest` for pasta de rede, a conta `SYSTEM` pode não ter acesso. Nesse caso, agende com
> `/ru` e `/rp` de um usuário da rede que tenha permissão na pasta, ou use uma unidade mapeada
> com credenciais salvas.

### 13.4 Testar a restauração pelo menos uma vez

Restaure em um banco **de teste**, nunca no de produção. No `cmd`, com a senha do usuário `app`:

```
"C:\Program Files\PostgreSQL\16\bin\createdb.exe" -h localhost -U app pagamentos_teste
"C:\Program Files\PostgreSQL\16\bin\pg_restore.exe" -h localhost -U app -d pagamentos_teste --clean --if-exists "D:\Backups\pagamentos\pagamentos_20260101_2200.dump"
```

Abra o `psql` e confira que as tabelas existem:

```sql
\c pagamentos_teste
\dt
```

Se as tabelas aparecerem, o backup é válido. Depois pode apagar o banco de teste:

```sql
\c postgres
DROP DATABASE pagamentos_teste;
```

Guarde cópias **fora da máquina servidora** (outro disco, pasta de rede ou nuvem). Backup no
mesmo disco não protege contra falha do disco.

---

## Passo 14 — Gerar o instalador do app apontando para o servidor

Isso é feito em uma máquina de desenvolvimento (a que tem Node.js), **não** no servidor.

1. Instale o Node.js LTS (https://nodejs.org) na máquina de desenvolvimento.
2. Edite `desktop\.env` (copie de `desktop\.env.example` se não existir) e coloque o IP do
   servidor:

```ini
VITE_API_URL=http://192.168.1.50:8000
```

3. (Para atualizações automáticas funcionarem) em `desktop\package.json`, troque a URL de
   `publish` de `http://localhost:8000/atualizacoes` para o IP do servidor:

```json
"publish": [{ "provider": "generic", "url": "http://192.168.1.50:8000/atualizacoes" }]
```

4. Gere o instalador:

```
cd C:\pagamentos\desktop
npm install
npm run electron:build
```

O instalador sai em **`C:\pagamentos\backend\atualizacoes`** (o `package.json` redireciona a
saída para lá, e a API publica essa pasta em `/atualizacoes`). Distribua o `.exe` para os PCs
dos usuários.

> ⚠️ O IP fica **gravado dentro do instalador**. Se o IP do servidor mudar, é preciso gerar e
> distribuir um instalador novo. Por isso a reserva de IP do Passo 1 é importante.
> Para publicar uma atualização, aumente `version` no `package.json` antes do build.

---

## Segurança

- Na rede interna a API usa HTTP (sem criptografia): senha e token trafegam em texto na rede
  local. Aceitável para uma rede interna pequena e confiável; para endurecer, coloque HTTPS na
  frente (ex.: Caddy como proxy reverso).
- Use senhas fortes no banco, no `postgres` e nos usuários do app. Troque a `SECRET_KEY`.
- Mantenha o Windows e o PostgreSQL atualizados.
- Não compartilhe o arquivo `backend\.env` e não o suba para o Git (ele já está no `.gitignore`).
- Acesso remoto (de casa, celular etc.): use uma **VPN**. Não exponha a API na internet.
- Restrinja quem tem acesso de administrador à máquina servidora.

---

## Problemas comuns

| Sintoma | Causa provável | O que fazer |
|---|---|---|
| `python não é reconhecido` | Python sem PATH | Reinstale marcando "Add python.exe to PATH" e reabra o `cmd` |
| `alembic: command not found` | venv não ativado | `cd C:\pagamentos\backend` e `.venv\Scripts\activate` |
| `connection refused` ao rodar alembic | PostgreSQL parado | `sc query postgresql-x64-16`; se parado, `net start postgresql-x64-16` |
| `password authentication failed for user "app"` | Senha errada na `DATABASE_URL` | Confira a senha no `.env`; se necessário, `ALTER USER app WITH PASSWORD '...';` no psql |
| `database "pagamentos" does not exist` | Banco não criado | Refaça o Passo 3 |
| `[Errno 10048] address already in use` | Já existe algo na porta 8000 | `netstat -ano | findstr :8000` e finalize o PID com `taskkill /PID NUMERO /F`, ou reinicie a máquina |
| `{"ok":true}` funciona no servidor mas não em outro PC | Firewall ou IP errado | Confira a regra do Passo 10 e o perfil de rede (Private); teste `ping IP_DO_SERVIDOR` |
| API sobe na mão mas não no boot | Caminho errado na tarefa ou venv quebrado | Rode o `.bat` com duplo clique; recrie a tarefa com o caminho certo |
| App abre mas não loga / erro de rede | `VITE_API_URL` errado no build | Corrija `desktop\.env`, rode `npm run electron:build` e reinstale |
| Erro de CORS no navegador | Origem não permitida | Adicione a origem em `CORS_ORIGINS` no `.env` e reinicie a API |
| Backup não gera arquivo | `$PgBin` com versão errada | Confira a pasta em `C:\Program Files\PostgreSQL` |
| `pg_dump: error: connection ...` no backup | `DATABASE_URL` com caractere especial | Use senha só com letras/números |

Depois de qualquer mudança no `.env`, **reinicie a API**:

```powershell
schtasks /end /tn "PagamentosAPI"
schtasks /run /tn "PagamentosAPI"
```

---

## Checklist final

- [ ] IP do servidor reservado no roteador e máquina sem suspensão.
- [ ] PostgreSQL instalado e serviço `RUNNING`.
- [ ] Usuário `app` e banco `pagamentos` criados.
- [ ] `backend\.env` com `DATABASE_URL` e `SECRET_KEY` próprios.
- [ ] `alembic upgrade head` executado sem erros.
- [ ] Administrador criado com `python -m app.seed`.
- [ ] `http://IP_DO_SERVIDOR:8000/api/health` abre em outro PC.
- [ ] Tarefa `PagamentosAPI` criada e testada (`schtasks /run`).
- [ ] Backup diário agendado, testado e restauração conferida.
- [ ] Instalador gerado com o IP correto e distribuído.
- [ ] Senhas guardadas em local seguro.

---

## Apêndice — Linux (Ubuntu/Debian)

Se o servidor for Linux, os mesmos passos valem, com estes comandos:

```bash
# 1. PostgreSQL
sudo apt update && sudo apt install -y postgresql
sudo -u postgres psql -c "CREATE USER app WITH PASSWORD 'SENHA_LONGA_AQUI';"
sudo -u postgres psql -c "CREATE DATABASE pagamentos OWNER app;"

# 2. Projeto e dependências
sudo mkdir -p /opt/pagamentos && sudo chown $USER /opt/pagamentos
# copie/clone o projeto para /opt/pagamentos
cd /opt/pagamentos/backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp app/env.example .env    # edite DATABASE_URL e SECRET_KEY
alembic upgrade head
python -m app.seed admin@empresa.com "Administrador" SenhaForte123

# 3. Firewall (apenas rede local)
sudo ufw allow 8000/tcp

# 4. Iniciar com a máquina (systemd)
sudo tee /etc/systemd/system/pagamentos-api.service > /dev/null <<'EOF'
[Unit]
Description=Pagamentos API
After=network.target postgresql.service

[Service]
User=SEU_USUARIO
WorkingDirectory=/opt/pagamentos/backend
ExecStart=/opt/pagamentos/backend/.venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 8000
Restart=always

[Install]
WantedBy=multi-user.target
EOF
sudo systemctl daemon-reload
sudo systemctl enable --now pagamentos-api
systemctl status pagamentos-api

# 5. Backup diário (crontab -e)
# 0 22 * * * /opt/pagamentos/deploy/linux/backup.sh
```

Para o backup no Linux, crie `/opt/pagamentos/deploy/linux/backup.sh` com:

```bash
#!/usr/bin/env bash
set -euo pipefail
DEST="/var/backups/pagamentos"
mkdir -p "$DEST"
cd /opt/pagamentos/backend
URL=$(grep -E '^DATABASE_URL=' .env | cut -d= -f2- | sed 's/+psycopg//')
pg_dump -F c -f "$DEST/pagamentos_$(date +%Y%m%d_%H%M).dump" --dbname="$URL"
find "$DEST" -name '*.dump' -mtime +14 -delete
```

Dê permissão de execução com `chmod +x` e ajuste o horário no `crontab`.
