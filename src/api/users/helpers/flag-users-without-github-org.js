export async function flagUsersWithoutGithubOrg(server) {
  const usersWithGitHub = await server.db
    .collection('users')
    .find(
      { github: { $exists: true, $ne: null } },
      { projection: { _id: 1, github: 1 } }
    )
    .toArray()

  const notInGitHub = []

  const members = await server.methods.getGitHubOrgMembers()
  const logins = new Set(members.map((m) => m.github?.toLowerCase()))

  for (const user of usersWithGitHub) {
    if (user.github && !logins.has(user.github?.toLowerCase())) {
      notInGitHub.push(user._id)
    }
  }

  // Clear the last previous flags
  await server.db.collection('users').updateMany(
    {},
    {
      $unset: {
        notInGitHubOrg: ''
      }
    }
  )

  if (notInGitHub.length > 0) {
    server.logger.info(
      `Found ${notInGitHub.length} users who's github id is not in the org`
    )
    await server.db.collection('users').updateMany(
      { _id: { $in: notInGitHub } },
      {
        $set: {
          notInGitHubOrg: true
        }
      }
    )
  }
}
