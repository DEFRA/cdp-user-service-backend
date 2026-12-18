import Joi from 'joi'

import { searchEntraUsers } from '../helpers/search-entra-users.js'
import { statusCodes } from '@defra/cdp-validation-kit'

const getEntraUsersController = {
  options: {
    validate: {
      query: Joi.object({
        query: Joi.string().required()
      })
    }
  },
  handler: async (request, h) => {
    try {
      const query = request.query.query
      const users = await searchEntraUsers(request.msGraph, query)
      return h.response(users).code(statusCodes.ok)
    } catch (error) {
      request.logger.error(error, error.message)
      throw error
    }
  }
}

export { getEntraUsersController }
