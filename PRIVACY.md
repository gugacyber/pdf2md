# Política de Privacidade

Este documento descreve como o **pdf2md** trata os arquivos e dados enviados durante a conversão.

## 1. Nenhum armazenamento de documentos
- **Processamento em memória:** os arquivos PDF enviados para `POST /api/convert` são lidos em chunks diretamente para a memória (até o limite configurado em `MAX_UPLOAD_BYTES`, padrão 10 MiB), com o buffer do parser multipart configurado para não transbordar para disco dentro do limite aceito. A conversão via PyMuPDF roda em um subprocesso isolado (`python -m app.worker`) que recebe o PDF por `stdin` e devolve o Markdown por `stdout`, usando apenas pipes em memória e sem gravar arquivos temporários em disco.
- **Sem banco de dados ou fila persistente:** nem o PDF original nem o Markdown gerado são armazenados pelo backend após o envio da resposta HTTP.
- **Download local no navegador:** a geração do arquivo `.md` ocorre no lado do cliente via `Blob` e `URL.createObjectURL`, com revogação imediata da URL temporária.

## 2. Minimização de logs
- Em conversões bem-sucedidas, o backend registra apenas métricas agregadas (`bytes`, `pages` e `chars`), sem incluir o nome do arquivo ou o texto extraído.
- Em erros controlados de conversão, apenas o nome da classe de exceção é registrado.
- Em erros internos inesperados (`HTTP 500`), stack traces podem ser registrados no log do servidor para diagnóstico.
- **Infraestrutura externa:** ao hospedar a API publicamente, servidores HTTP (como Uvicorn) e proxies reversos podem registrar endereço IP, data/hora e rota requisitada conforme a configuração de quem opera a instância.

## 3. Sem rastreamento, cookies ou terceiros no frontend
- A interface não utiliza cookies, `localStorage`, `sessionStorage`, analytics ou serviços de telemetria.
- O cabeçalho `Content-Security-Policy` definido em `frontend/index.html` restringe conexões (`connect-src 'self'`), scripts (`script-src 'self'`) e fontes (`font-src 'self'`), evitando envio automático de dados para domínios externos.
- A tag `<meta name="referrer" content="no-referrer" />` e o header HTTP `Referrer-Policy: no-referrer` impedem o vazamento da URL de origem.
- Links presentes dentro de um PDF convertido são renderizados apenas para os protocolos `http:`, `https:` e `mailto:` (além de âncoras `#`), abertos em nova aba com `rel="noopener noreferrer"` apenas se a pessoa clicar.
- Imagens Markdown não são carregadas no preview: são exibidas apenas como texto alternativo, impedindo requisições automáticas a servidores externos.

## 4. Deploy público e responsabilidades (ex.: LGPD)
O **pdf2md** foi desenhado com foco em minimização de dados para uso local ou auto-hospedado. Caso você disponibilize uma instância pública para terceiros:
- Ative HTTPS no proxy reverso e defina política de retenção/anonimização dos logs de acesso.
- Mova a CSP de `index.html` para header HTTP e remova `'unsafe-inline'` de `style-src`.
- Publique um canal de contato e aviso legal compatível com a legislação aplicável (como a LGPD no Brasil), especialmente se processar documentos que contenham dados pessoais.

## 5. Segurança
Consulte [SECURITY.md](SECURITY.md) para o modelo de ameaças, limites anti-DoS e instruções de reporte de vulnerabilidades.
