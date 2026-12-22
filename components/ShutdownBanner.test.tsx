import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { toast } from 'sonner';
import es from '@/lib/i18n/messages/es.json';
import { ShutdownBanner } from './ShutdownBanner';

vi.mock('@/lib/i18n/client', () => ({ useT: () => ({ t: es, locale: 'es' }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('ShutdownBanner', () => {
  it('muestra la fecha de cierre', () => {
    render(<ShutdownBanner />);
    expect(screen.getByText('Kumo cierra el 28 de febrero de 2027.')).toBeTruthy();
  });

  it('avisa si la descarga falla y permite reintentar', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 500 }));
    render(<ShutdownBanner />);
    const button = screen.getByRole('button');
    fireEvent.click(button);
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    await waitFor(() => expect(button.hasAttribute('disabled')).toBe(false));
  });
});
