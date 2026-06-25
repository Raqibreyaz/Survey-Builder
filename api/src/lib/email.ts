/**
 * Email utility — in dev mode logs the magic link to console.
 * In production, integrate with Resend/SendGrid.
 */
export async function sendMagicLink(env: Env, email: string, token: string): Promise<void> {
  const link = `${env.APP_URL}/auth/verify?token=${token}`

  // Dev mode: log to console so developers can copy the link
  console.log(`\n🔗 Magic Link for ${email}:\n${link}\n`)

  // Production: uncomment and configure your email provider
  // Example with Resend:
  // await fetch('https://api.resend.com/emails', {
  //   method: 'POST',
  //   headers: {
  //     Authorization: `Bearer ${env.RESEND_API_KEY}`,
  //     'Content-Type': 'application/json',
  //   },
  //   body: JSON.stringify({
  //     from: env.EMAIL_FROM,
  //     to: email,
  //     subject: 'Your Survey Builder login link',
  //     html: `<p>Click to log in: <a href="${link}">${link}</a></p><p>Expires in 15 minutes.</p>`,
  //   }),
  // })
}
