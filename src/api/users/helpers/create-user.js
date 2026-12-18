import { UTCDate } from '@date-fns/utc'

import { getUser } from './get-user.js'
import { removeNil } from '../../../helpers/remove-nil.js'

/**
 *
 * @param {{}} db
 * @param { _id: string, name: string, email: string|null, github: string|null } dbUser
 * @returns {Promise<*|null>}
 */
export async function createUser(db, dbUser) {
  const now = new UTCDate()

  const insertResult = await db.collection('users').insertOne({
    ...removeNil(dbUser),
    createdAt: now,
    updatedAt: now
  })

  return getUser(db, insertResult.insertedId)
}
