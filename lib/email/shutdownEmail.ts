import { formatShutdownDate } from '@/lib/shutdown';

/**
 * Aviso de cierre para todos los usuarios. Va en español con un resumen en
 * inglés porque el idioma elegido vive en una cookie, no en la cuenta.
 */
export const renderShutdownEmail = ({ appUrl }: { appUrl: string }) => {
  const date = formatShutdownDate('es');
  const url = `${appUrl}/dashboard`;
  const subject = `Kumo cierra el ${date}: descargá tus datos`;

  const paragraphs = [
    'Hola:',
    `Te escribimos para avisarte que Kumo cierra. Vas a poder usarlo con normalidad hasta el <strong>${date}</strong>. Después de esa fecha la app deja de estar disponible.`,
    '<strong>Descargá tus datos antes.</strong> Entrá con tu cuenta y tocá «Descargar todas mis planillas», arriba de todo. Te llevás un Excel con tus gastos e ingresos, divisiones, saldos, presupuestos, recordatorios, listas de compras y contactos, de todos tus espacios.',
  ];
  const closing = [
    '<strong>Si tenés un plan pago</strong>, lo conservás mientras tanto y podés cancelarlo cuando quieras desde Configuración. Ya no vendemos planes nuevos. Si tenés dudas sobre un cobro, respondé este email.',
    'Gracias por haber usado Kumo.',
  ];
  const english = `Kumo is shutting down on ${formatShutdownDate('en')}. Please sign in before then and tap “Download all my spreadsheets” to keep a copy of your data. If you have a paid plan, you can cancel it from Settings.`;

  const p = (content: string) =>
    `<p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#475569;">${content}</p>`;

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${subject}</title>
</head>
<body style="margin:0;padding:0;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;padding:40px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="padding:32px 32px 16px;text-align:center;font-size:24px;font-weight:700;color:#8b5cf6;">☁ Kumo</td>
          </tr>
          <tr>
            <td style="padding:8px 32px 16px;">
              <h1 style="margin:0 0 16px;font-size:20px;line-height:1.4;font-weight:600;color:#0f172a;">Kumo cierra el ${date}</h1>
              ${paragraphs.map(p).join('\n              ')}
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td align="center" style="padding:8px 0 24px;">
                    <a href="${url}" style="display:inline-block;background:#7c3aed;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;padding:14px 32px;border-radius:12px;">Entrar y descargar mis datos</a>
                  </td>
                </tr>
              </table>
              ${closing.map(p).join('\n              ')}
            </td>
          </tr>
          <tr>
            <td lang="en" style="padding:20px 32px;border-top:1px solid #f1f5f9;">
              <p style="margin:0;font-size:13px;line-height:1.6;color:#64748b;"><strong>English:</strong> ${english}</p>
            </td>
          </tr>
          <tr>
            <td style="padding:20px 32px;border-top:1px solid #f1f5f9;background:#f8fafc;text-align:center;">
              <p style="margin:0;font-size:12px;line-height:1.5;color:#64748b;">
                Recibís este email porque tenés una cuenta en Kumo.<br>
                Dudas: <a href="mailto:info@kumo-app.com" style="color:#0369a1;">info@kumo-app.com</a>
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return { subject, html };
};
