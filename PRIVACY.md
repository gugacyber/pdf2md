# Política de Privacidade

Este documento descreve como o **pdf2md** trata arquivos e dados durante a conversão, tanto no uso local quanto na versão hospedada.

## 1. O que o aplicativo não faz
- **Não armazena o PDF em disco ou banco:** nem o arquivo original nem o Markdown gerado são mantidos após o envio da resposta HTTP.
- **Não cria contas:** não há cadastro, login, perfil de usuário ou histórico de conversões.
- **Não usa cookies, `localStorage`, `sessionStorage`, analytics ou rastreadores** no frontend.
- **Não usa rastreadores de terceiros** para acompanhar sua navegação.

## 2. PDF enviado: finalidade e descarte
- O PDF é enviado para `POST /api/convert` e lido em chunks diretamente para a memória (até o limite configurado em `MAX_UPLOAD_BYTES`, padrão 10 MiB). O parser multipart é configurado para não transbordar para disco dentro do limite aceito.
- A conversão via PyMuPDF roda em um subprocesso isolado (`python -m app.worker`) que recebe o PDF por `stdin` e devolve o Markdown por `stdout`, usando apenas pipes em memória e sem gravar arquivos temporários em disco.
- O PDF é tratado **exclusivamente para gerar o Markdown solicitado pelo próprio usuário** e é descartado da memória ao término da requisição. Não há banco de dados, fila persistente ou armazenamento de documentos.
- O download do arquivo `.md` acontece localmente no navegador via `Blob` e `URL.createObjectURL`, com revogação da URL temporária.

## 3. Metadados de infraestrutura
O aplicativo em si não registra endereço IP, User-Agent ou histórico de navegação. Entretanto, ao acessar a **versão hospedada**, provedores de infraestrutura podem processar metadados técnicos de rede para entregar e proteger as requisições:

- **Frontend:** por exemplo, a Vercel pode processar endereço IP, User-Agent, horário e rota dos pedidos aos arquivos estáticos e ao proxy `/api/*`.
- **Backend:** o provedor contratado para hospedar a API pode processar os mesmos tipos de metadados de rede, além de registros de acesso e erro.
- **Finalidade:** entrega da requisição, segurança, prevenção de abuso e diagnóstico de falhas.
- **Retenção:** os prazos e as regras de acesso a esses registros são definidos pelos provedores e por quem opera a instância.

## 4. Transferência internacional
O backend está configurado para implantação no **Render, região de Frankfurt, Alemanha (União Europeia)**. O frontend é estático e pode ser entregue pela rede global de CDN da Vercel; o PDF é encaminhado pelo rewrite `/api/*` para o backend em Frankfurt. Se o host ou a região do backend mudar, esta política será atualizada.

Ao acessar de outras jurisdições, metadados técnicos de rede (item 3) podem transitar e ser processados nos locais operados por esses provedores, conforme os termos e as salvaguardas de cada fornecedor.

## 5. Uso consciente
PDFs podem conter dados pessoais, dados sensíveis, informações sigilosas ou dados de terceiros. **Não envie documentos com essas características sem necessidade e sem uma base legal adequada.** Você é responsável por garantir que tem autorização para tratar o conteúdo enviado.

## 6. Direitos do titular (LGPD) e contato
A LGPD (art. 18) garante direitos como confirmação, acesso, correção, anonimização, eliminação, portabilidade e informação sobre compartilhamento de dados pessoais.

Como o pdf2md **não mantém PDFs nem perfil de usuário**, não existe base persistida de documentos ou de titular para consultar, corrigir ou excluir. Pedidos relacionados a metadados de infraestrutura devem ser dirigidos aos provedores de hospedagem responsáveis por esses registros.

- **Contato do projeto:** abra uma issue em [github.com/gugacyber/pdf2md/issues](https://github.com/gugacyber/pdf2md/issues).
- **Vulnerabilidades de segurança:** use o reporte privado descrito em [SECURITY.md](SECURITY.md).

## 7. Minimização de logs
- Em conversões bem-sucedidas, o backend registra apenas métricas agregadas (`bytes`, `pages` e `chars`), sem incluir o nome do arquivo ou o texto extraído.
- Em erros controlados de conversão, apenas o nome da classe de exceção é registrado.
- Em erros internos inesperados (`HTTP 500`), stack traces podem ser registrados no log do servidor para diagnóstico. O subprocesso de conversão não repassa o PDF nem o texto extraído para esses logs.
- Mensagens nativas do MuPDF são suprimidas no worker para evitar escrita de conteúdo do documento na saída do processo.

## 8. Frontend e segurança
- A interface não utiliza cookies, `localStorage`, `sessionStorage`, analytics ou serviços de telemetria.
- O cabeçalho `Content-Security-Policy` definido em `frontend/index.html` restringe conexões (`connect-src 'self'`), scripts (`script-src 'self'`) e fontes (`font-src 'self'`), evitando envio automático de dados para domínios externos.
- A tag `<meta name="referrer" content="no-referrer" />` e o header HTTP `Referrer-Policy: no-referrer` impedem o vazamento da URL de origem.
- Links presentes dentro de um PDF convertido são renderizados apenas para os protocolos `http:`, `https:` e `mailto:` (além de âncoras `#`), abertos em nova aba com `rel="noopener noreferrer"` apenas se a pessoa clicar.
- Imagens Markdown não são carregadas no preview: são exibidas apenas como texto alternativo, impedindo requisições automáticas a servidores externos.

## 9. Deploy público e responsabilidades
Ao disponibilizar uma instância pública para terceiros:
- Ative HTTPS no frontend e no backend.
- Defina `ENV=production` no backend para desativar `/docs`, `/redoc` e `/openapi.json`.
- Defina política de retenção/anonimização dos logs de acesso do proxy e do provedor de hospedagem.
- Configure a CSP e os demais headers de segurança no HTTP (incluindo `frame-ancestors 'none'`), não apenas no `<meta>` do HTML.
- Mantenha um canal de contato e avisos legais compatíveis com a legislação aplicável, especialmente a LGPD no Brasil.

## 10. Segurança
Consulte [SECURITY.md](SECURITY.md) para o modelo de ameaças, limites anti-DoS e instruções de reporte de vulnerabilidades.
