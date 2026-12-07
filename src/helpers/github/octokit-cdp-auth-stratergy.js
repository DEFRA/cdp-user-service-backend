export function createOctokitCdpAuthStrategy({
  fetchToken,
  monoLambdaUrl,
  logger,
  bufferMs = 5 * 60 * 1000
}) {
  let cachedToken = null
  let expiresAt = 0
  let inflightRefresh = null

  async function getToken(forceRefresh = false) {
    const isExpired = Date.now() >= expiresAt - bufferMs

    if (!forceRefresh && cachedToken && !isExpired) {
      logger.info('Getting cached token')
      return cachedToken
    }

    if (!inflightRefresh) {
      logger.info('Requesting new github token')
      inflightRefresh = fetchToken(monoLambdaUrl, logger)
        .then((response) => {
          logger.info(
            `Received token with keys ${JSON.stringify(Object.keys(response))}`
          )
          cachedToken = response.token
          const newExpires = response.expires_at
          expiresAt = new Date(newExpires).getTime()
          logger.info(`Token expires at ${newExpires}`)
          return cachedToken
        })
        .finally(() => {
          inflightRefresh = null
        })
    }

    return inflightRefresh
  }

  async function auth() {
    const token = await getToken()
    return { type: 'token', token }
  }

  auth.hook = async (request, route, parameters) => {
    const endpoint = request.endpoint.merge(route, parameters)
    const token = await getToken()
    endpoint.headers.authorization = `Bearer ${token}`

    try {
      return await request(endpoint)
    } catch (error) {
      if (error.status === 401) {
        const freshToken = await getToken(true)
        endpoint.headers.authorization = `Bearer ${freshToken}`
        return request(endpoint)
      }
      throw error
    }
  }

  return auth
}
