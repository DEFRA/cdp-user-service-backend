import { SignatureV4 } from '@aws-sdk/signature-v4'
import { defaultProvider } from '@aws-sdk/credential-provider-node'
import { HttpRequest } from '@smithy/protocol-http'
import { Sha256 } from '@aws-crypto/sha256-js'

export async function fetchGitHubToken(host, logger) {
  const body = JSON.stringify({ repositories: [] })

  const request = new HttpRequest({
    method: 'POST',
    protocol: 'https:',
    hostname: host,
    path: '/management/github/token',
    headers: {
      Host: host,
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(body).toString()
    },
    body
  })

  const signer = new SignatureV4({
    credentials: defaultProvider(),
    region: 'eu-west-2',
    service: 'execute-api',
    sha256: Sha256
  })

  const signed = await signer.sign(request)

  const response = await fetch(`https://${host}${request.path}`, {
    method: signed.method,
    headers: signed.headers,
    body: signed.body
  })

  const payload = await response.json()

  if (response.status !== 200) {
    throw new Error(`Credentials API call failed: ${JSON.stringify(payload)}`)
  }

  logger.info(
    `Token response: repositories: ${payload.body?.repositories} permissions: ${payload.body?.permissions}, expires_at: ${payload.body?.expires_at}`
  )
  return payload.body
}
