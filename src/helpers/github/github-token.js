import { SignatureV4 } from '@aws-sdk/signature-v4'
import { defaultProvider } from '@aws-sdk/credential-provider-node'
import { HttpRequest } from '@smithy/protocol-http'
import { Sha256 } from '@aws-crypto/sha256-js'

export async function fetchGitHubToken(monoLambdaUrl, logger) {
  const url = URL.parse(monoLambdaUrl)
  const body = JSON.stringify({ repositories: [] })
  const request = new HttpRequest({
    method: 'POST',
    protocol: url.protocol,
    hostname: url.host,
    path: url.pathname,
    headers: {
      Host: url.host,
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

  const signedRequest = await signer.sign(request)

  const response = await fetch(url, {
    method: signedRequest.method,
    headers: signedRequest.headers,
    body: signedRequest.body
  })

  const payload = await response.json()

  if (response.status !== 200) {
    throw new Error(`Credentials API call failed: ${response.status}`)
  }

  logger.info(
    `Token response: repositories: ${payload.body?.repositories} permissions: ${payload.body?.permissions}, expires_at: ${payload.body?.expires_at}`
  )
  return payload.body
}
