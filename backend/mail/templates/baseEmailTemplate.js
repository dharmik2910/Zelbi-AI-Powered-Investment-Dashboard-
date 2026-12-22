const baseEmailTemplate = ({
  title,
  brandName = "Zelbi",
  eyebrow = "",
  heading,
  body,
  ctaText,
  ctaUrl,
  ctaBackground = "#3affa3",
  ctaColor = "#000000",
  footerNote = "If you did not request this email, you can safely ignore it.",
}) => {
  return `
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${title}</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f4f5;font-family:'Segoe UI',Roboto,Arial,Helvetica,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f4f4f5;padding:30px 10px;">
    <tr>
      <td align="center">
        <table width="480" cellpadding="0" cellspacing="0" border="0" style="background:#141414;border-radius:16px;overflow:hidden;">
          <!-- Header -->
          <tr>
            <td style="padding:28px 32px 20px;border-bottom:1px solid #2a2a2a;">
              <table width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td>
                    <h1 style="margin:0;color:#3affa3;font-size:24px;font-weight:700;letter-spacing:-0.5px;">${brandName}</h1>
                  </td>
                  ${eyebrow ? `<td align="right"><span style="display:inline-block;background:#3affa3;color:#000;font-size:11px;font-weight:700;padding:4px 12px;border-radius:20px;text-transform:uppercase;letter-spacing:0.5px;">${eyebrow}</span></td>` : ""}
                </tr>
              </table>
            </td>
          </tr>
          <!-- Body -->
          <tr>
            <td style="padding:32px;">
              <h2 style="margin:0 0 24px;color:#ffffff;font-size:22px;font-weight:600;line-height:1.3;">${heading}</h2>
              <div style="color:#a1a1aa;font-size:15px;line-height:1.7;">
                ${body}
              </div>
              ${ctaText && ctaUrl ? `
              <table width="100%" cellpadding="0" cellspacing="0" style="margin-top:28px;">
                <tr>
                  <td align="center">
                    <a href="${ctaUrl}" style="background:${ctaBackground};color:${ctaColor};padding:14px 32px;text-decoration:none;border-radius:10px;display:inline-block;font-weight:700;font-size:14px;">
                      ${ctaText}
                    </a>
                  </td>
                </tr>
              </table>` : ""}
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="border-top:1px solid #2a2a2a;padding:20px 32px;text-align:center;">
              <p style="margin:0;color:#71717a;font-size:12px;line-height:1.6;">${footerNote}</p>
              <p style="margin:10px 0 0;color:#71717a;font-size:12px;">
                Powered by <a href="https://zelbi.ai" style="color:#3affa3;text-decoration:none;">Zelbi</a>
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
};

export default baseEmailTemplate;
