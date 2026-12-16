import { aadUserIdExists } from '../../lookups/helpers/aad-user-id-exists.js'

export async function flagUsersWithoutAad(server) {
  const disabledUsers = await server.db
    .collection('users')
    .find({ disabled: true }, { projection: { _id: 1, name: 1 } })
    .toArray()

  const usersWithoutAad = []

  for (const user of disabledUsers) {
    try {
      const existsInAad = await aadUserIdExists(server.msGraph, user._id)
      if (existsInAad === false) {
        usersWithoutAad.push(user._id)
      }
    } catch (error) {
      server.logger.error(error)
    }
  }

  if (usersWithoutAad.length > 0) {
    server.logger.info(
      `Found ${usersWithoutAad.length} users that are disabled and not in AAD`
    )
    await server.db.collection('users').updateMany(
      { _id: { $in: usersWithoutAad } },
      {
        $set: {
          notInAAD: true
        }
      }
    )
  }
}
