import { SignatureV4 } from '@aws-sdk/signature-v4'
import { defaultProvider } from '@aws-sdk/credential-provider-node'
import { HttpRequest } from '@smithy/protocol-http'
import { Sha256 } from '@aws-crypto/sha256-js'

export async function fetchGitHubToken({ host, logger }) {
  const body = JSON.stringify({})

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

  const result = await response.json()

  if (response.status !== 200) {
    throw new Error(`Credentials API call failed: ${JSON.stringify(result)}`)
  }

  logger.info(
    `Token response: repositories: ${result['repositories']} permissions: ${result['permissions']}, expires_at: ${result['expires_at']}`
  )
  return result
}
