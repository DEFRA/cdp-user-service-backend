import { healthController } from './controller.js'
import { githubTestController } from './github-test-controller.js'

const health = {
  plugin: {
    name: 'health',
    register: (server) => {
      server.route({
        method: 'GET',
        path: '/health',
        ...healthController
      })

      server.route({
        method: 'GET',
        path: '/test/github',
        ...githubTestController
      })
    }
  }
}

export { health }
