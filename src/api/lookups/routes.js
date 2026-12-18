import { getGitHubUsersController } from './controllers/get-github-users.js'
import { getEntraUsersController } from './controllers/get-entra-users.js'
import { getGitHubTeamsController } from './controllers/get-github-teams.js'

const lookups = {
  plugin: {
    name: 'lookups',
    register: (server) => {
      server.route([
        {
          method: 'GET',
          path: '/aad-users',
          ...getEntraUsersController
        },
        {
          method: 'GET',
          path: '/github-users',
          ...getGitHubUsersController
        },
        {
          method: 'GET',
          path: '/github-teams',
          ...getGitHubTeamsController
        }
      ])
    }
  }
}

export { lookups }
