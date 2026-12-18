import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { safeUrlTransform } from './components/MarkdownPreview';
import { sanitizeDownloadFilename } from './utils/download';
import { formatBytes, validatePdfFile } from './utils/validation';

describe('segurança de utilitários', () => {
  it('bloqueia protocolos perigosos em URLs do Markdown', () => {
    expect(safeUrlTransform('javascript:alert(1)')).toBe('');
    expect(safeUrlTransform('  javascript:alert(1)')).toBe('');
    expect(safeUrlTransform('JaVaScRiPt:alert(1)')).toBe('');
    expect(safeUrlTransform('//evil.example/pixel.png')).toBe('');
    expect(safeUrlTransform('data:image/svg+xml,<svg/>')).toBe('');
    expect(safeUrlTransform('https://example.com/doc')).toBe('https://example.com/doc');
    expect(safeUrlTransform('mailto:contato@example.com')).toBe('mailto:contato@example.com');
    expect(safeUrlTransform('#secao')).toBe('#secao');
  });

  it('sanitiza nomes de arquivo contra path traversal sem remover letras e dígitos', () => {
    expect(sanitizeDownloadFilename('../../segredo!.md')).toBe('segredo.md');
    expect(sanitizeDownloadFilename('RELATORIO-2026.md')).toBe('RELATORIO-2026.md');
    expect(sanitizeDownloadFilename('...')).toBe('documento.md');
  });

  it('aceita PDF com MIME genérico retornado por alguns navegadores', () => {
    const file = new File(['%PDF-1.7'], 'documento.pdf', {
      type: 'application/octet-stream',
    });
    expect(validatePdfFile(file)).toBeNull();
  });

  it('usa unidades binárias consistentes (KiB/MiB) na validação e formatação', () => {
    expect(formatBytes(1536)).toBe('1.5 KiB');
    expect(formatBytes(10 * 1024 * 1024)).toBe('10.00 MiB');
    const file = new File(['%PDF-1.7'], 'limite.pdf', { type: 'application/pdf' });
    expect(validatePdfFile(file)).toBeNull();
    Object.defineProperty(file, 'size', { value: 11 * 1024 * 1024 });
    expect(validatePdfFile(file)).toMatch(/10 MiB/);
  });
});

describe('App', () => {
  it('mantém o botão desabilitado sem arquivo e rejeita extensão inválida', async () => {
    const user = userEvent.setup({ applyAccept: false });
    render(<App />);

    const submit = screen.getByRole('button', { name: /converter para markdown/i });
    expect(submit).toBeDisabled();

    const input = screen.getByLabelText(/clique para selecionar/i);
    const badFile = new File(['texto'], 'notas.txt', { type: 'text/plain' });
    await user.upload(input, badFile);

    expect(screen.getByRole('alert')).toHaveTextContent(/extensão \.pdf/i);
    expect(submit).toBeDisabled();
  });

  it('rejeita arquivos maiores que 10 MiB', async () => {
    const user = userEvent.setup({ applyAccept: false });
    render(<App />);

    const input = screen.getByLabelText(/clique para selecionar/i);
    const hugeFile = new File(['%PDF-1.7'], 'enorme.pdf', { type: 'application/pdf' });
    Object.defineProperty(hugeFile, 'size', { value: 11 * 1024 * 1024 });
    await user.upload(input, hugeFile);

    expect(screen.getByRole('alert')).toHaveTextContent(/limite máximo de 10 MiB/i);
  });

  it('converte PDF e renderiza Markdown sem executar HTML embutido', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          markdown:
            '# Título\n\n<script>alert(1)</script>\n\n[link](javascript:alert(1))\n\n![Rastreador](https://evil.example/pixel.png)\n\n| Nome | Valor |\n| --- | --- |\n| A | 1 |',
          filename: 'relatorio.md',
          page_count: 1,
          char_count: 68,
          warnings: [],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    render(<App />);
    const input = screen.getByLabelText(/clique para selecionar/i);
    await user.upload(input, new File(['%PDF-1.7'], 'relatorio.pdf', { type: 'application/pdf' }));
    await user.click(screen.getByRole('button', { name: /converter para markdown/i }));

    expect(await screen.findByRole('heading', { name: 'Título' })).toBeInTheDocument();
    expect(document.querySelector('script')).toBeNull();
    expect(screen.getByText(/<script>alert\(1\)<\/script>/)).toBeInTheDocument();
    expect(document.querySelector('a[href^="javascript:"]')).toBeNull();
    expect(screen.getByText('[Imagem: Rastreador]')).toBeInTheDocument();
    expect(document.querySelector('img')).toBeNull();
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Nome' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'A' })).toBeInTheDocument();

    const rawTab = screen.getByRole('tab', { name: 'Código .md' });
    await user.click(rawTab);
    expect(rawTab).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('{ArrowLeft}');
    const previewTab = screen.getByRole('tab', { name: 'Pré-visualização' });
    expect(previewTab).toHaveAttribute('aria-selected', 'true');
    expect(previewTab).toHaveFocus();
  });

  it('rejeita resposta da API com contadores inválidos', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          markdown: '# ok',
          filename: 'relatorio.md',
          page_count: -1,
          char_count: 2,
          warnings: [],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    render(<App />);
    const input = screen.getByLabelText(/clique para selecionar/i);
    await user.upload(input, new File(['%PDF-1.7'], 'relatorio.pdf', { type: 'application/pdf' }));
    await user.click(screen.getByRole('button', { name: /converter para markdown/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/resposta inesperada/i);
  });
});
