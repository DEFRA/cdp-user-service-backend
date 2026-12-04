import { statusCodes } from '@defra/cdp-validation-kit'
import { searchGitHubTeams } from '../lookups/helpers/search-github-teams.js'
import { searchGitHubUsers } from '../lookups/helpers/search-github-users.js'
import { fetchGitHubToken } from '../../helpers/github/github-token.js'
import { config } from '#config/config.js'

export const githubTestController = {
  handler: async (request, h) => {
    const teamLookup = await searchGitHubTeams(request.cdpOctokit, 'platform')
    const userLookup = await searchGitHubUsers(
      request.cdpOctokit,
      'christopher'
    )

    return h.response({ teamLookup, userLookup }).code(statusCodes.ok)
  }
}

export const tokenTestController = {
  handler: async (request, h) => {
    const host = config.get('monoLambda.host')
    request.logger.info(`Getting token from ${host}`)
    const token = await fetchGitHubToken(host, request.logger)
    request.logger.info(`Got token`)
    delete token.token
    return h.response(token).code(statusCodes.ok)
  }
}
