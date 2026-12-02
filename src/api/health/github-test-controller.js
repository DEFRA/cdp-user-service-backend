import { statusCodes } from '@defra/cdp-validation-kit'
import { searchGitHubTeams } from '../lookups/helpers/search-github-teams.js'
import { searchGitHubUsers } from '../lookups/helpers/search-github-users.js'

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
