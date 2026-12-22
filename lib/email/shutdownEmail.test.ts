import { describe, expect, it } from 'vitest';
import { renderShutdownEmail } from './shutdownEmail';

describe('renderShutdownEmail', () => {
  const { subject, html } = renderShutdownEmail({ appUrl: 'https://kumo-app.com' });

  it('dice la fecha de cierre en los dos idiomas y lleva a la descarga', () => {
    expect(subject).toBe('Kumo cierra el 28 de febrero de 2027: descargá tus datos');
    expect(html).toContain('February 28, 2027');
    expect(html).toContain('href="https://kumo-app.com/dashboard"');
  });
});
