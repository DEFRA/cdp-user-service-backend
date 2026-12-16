import { vi } from 'vitest'
import { connectToTestMongoDB } from '../../../../test-helpers/connect-to-test-mongodb.js'
import { flagUsersWithoutGithubOrg } from './flag-users-without-github-org.js'

function mockServer(db, members) {
  const getGitHubOrgMembers =
    members instanceof Error
      ? vi.fn().mockRejectedValue(members)
      : vi.fn().mockResolvedValue(members)

  return {
    db,
    logger: { info: vi.fn(), error: vi.fn() },
    methods: { getGitHubOrgMembers }
  }
}

describe('#flagUsersWithoutGithubOrg', () => {
  let db

  beforeAll(async () => {
    const mongo = await connectToTestMongoDB()
    db = mongo.db
  })

  beforeEach(async () => {
    await db.collection('users').deleteMany({})
  })

  async function getUser(userId) {
    return await db.collection('users').findOne({ _id: userId })
  }

  test('should flag users whose github login is not in the org', async () => {
    await db.collection('users').insertMany([
      { _id: 'member', name: 'Member', github: 'member-login' },
      { _id: 'non-member', name: 'Non Member', github: 'non-member-login' }
    ])

    const server = mockServer(db, [
      { github: 'member-login', name: 'Member' },
      { github: 'someone-else', name: 'Someone Else' }
    ])

    await flagUsersWithoutGithubOrg(server)

    expect((await getUser('member')).notInGitHubOrg).toBeUndefined()
    expect((await getUser('non-member')).notInGitHubOrg).toBe(true)
  })

  test('should match github logins case-insensitively', async () => {
    await db
      .collection('users')
      .insertOne({ _id: 'member', name: 'Member', github: 'Member-Login' })

    const server = mockServer(db, [{ github: 'member-login', name: 'Member' }])

    await flagUsersWithoutGithubOrg(server)

    expect((await getUser('member')).notInGitHubOrg).toBeUndefined()
  })

  test('should not match on partial logins', async () => {
    await db
      .collection('users')
      .insertOne({ _id: 'bob', name: 'Bob', github: 'bob' })

    const server = mockServer(db, [{ github: 'bobsmith', name: 'Bob Smith' }])

    await flagUsersWithoutGithubOrg(server)

    expect((await getUser('bob')).notInGitHubOrg).toBe(true)
  })

  test('should not flag users without a github login', async () => {
    await db.collection('users').insertMany([
      { _id: 'no-github', name: 'No GitHub' },
      { _id: 'null-github', name: 'Null GitHub', github: null }
    ])

    const server = mockServer(db, [{ github: 'member-login', name: 'Member' }])

    await flagUsersWithoutGithubOrg(server)

    expect((await getUser('no-github')).notInGitHubOrg).toBeUndefined()
    expect((await getUser('null-github')).notInGitHubOrg).toBeUndefined()
  })

  test('should clear the flag from users who are now in the org', async () => {
    await db.collection('users').insertMany([
      {
        _id: 'rejoined',
        name: 'Rejoined',
        github: 'rejoined-login',
        notInGitHubOrg: true
      },
      {
        _id: 'still-missing',
        name: 'Still Missing',
        github: 'still-missing-login',
        notInGitHubOrg: true
      }
    ])

    const server = mockServer(db, [
      { github: 'rejoined-login', name: 'Rejoined' }
    ])

    await flagUsersWithoutGithubOrg(server)

    expect((await getUser('rejoined')).notInGitHubOrg).toBeUndefined()
    expect((await getUser('still-missing')).notInGitHubOrg).toBe(true)
  })

  test('should leave existing flags alone when the org members cannot be fetched', async () => {
    await db.collection('users').insertMany([
      {
        _id: 'flagged',
        name: 'Flagged',
        github: 'flagged-login',
        notInGitHubOrg: true
      },
      { _id: 'unflagged', name: 'Unflagged', github: 'unflagged-login' }
    ])

    const server = mockServer(db, new Error('GitHub unavailable'))

    await expect(flagUsersWithoutGithubOrg(server)).rejects.toThrow(
      'GitHub unavailable'
    )

    expect((await getUser('flagged')).notInGitHubOrg).toBe(true)
    expect((await getUser('unflagged')).notInGitHubOrg).toBeUndefined()
  })
})
