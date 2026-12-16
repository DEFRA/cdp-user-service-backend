import { vi } from 'vitest'
import { connectToTestMongoDB } from '../../../../test-helpers/connect-to-test-mongodb.js'
import { flagUsersWithoutAad } from './flag-users-without-aad.js'

function mockMsGraph(aadUserIds, erroringUserIds = []) {
  return {
    api: vi.fn((path) => ({
      get: vi.fn(async () => {
        const userId = path.replace('/users/', '')
        if (erroringUserIds.includes(userId)) {
          throw new Error('Graph unavailable')
        }
        if (!aadUserIds.includes(userId)) {
          throw Object.assign(new Error('Not found'), { statusCode: 404 })
        }
        return { id: userId }
      })
    }))
  }
}

describe('#flagUsersWithoutAad', () => {
  let db
  let logger

  beforeAll(async () => {
    const mongo = await connectToTestMongoDB()
    db = mongo.db
  })

  beforeEach(async () => {
    await db.collection('users').deleteMany({})
    logger = { info: vi.fn(), error: vi.fn() }
  })

  test('should flag disabled users that are not in AAD', async () => {
    await db.collection('users').insertMany([
      { _id: 'disabled-in-aad', name: 'In AAD', disabled: true },
      { _id: 'disabled-not-in-aad', name: 'Not In AAD', disabled: true }
    ])

    const msGraph = mockMsGraph(['disabled-in-aad'])

    await flagUsersWithoutAad({ db, logger, msGraph })

    const inAad = await db
      .collection('users')
      .findOne({ _id: 'disabled-in-aad' })
    const notInAad = await db
      .collection('users')
      .findOne({ _id: 'disabled-not-in-aad' })

    expect(inAad.notInAAD).toBeUndefined()
    expect(notInAad.notInAAD).toBe(true)
  })

  test('should not check or flag users that are not disabled', async () => {
    await db.collection('users').insertMany([
      { _id: 'active-user', name: 'Active User' },
      { _id: 'disabled-user', name: 'Disabled User', disabled: true }
    ])

    const msGraph = mockMsGraph([])

    await flagUsersWithoutAad({ db, logger, msGraph })

    expect(msGraph.api).toHaveBeenCalledTimes(1)
    expect(msGraph.api).toHaveBeenCalledWith('/users/disabled-user')

    const activeUser = await db
      .collection('users')
      .findOne({ _id: 'active-user' })
    const disabledUser = await db
      .collection('users')
      .findOne({ _id: 'disabled-user' })

    expect(activeUser.notInAAD).toBeUndefined()
    expect(disabledUser.notInAAD).toBe(true)
  })

  test('should not flag a user when the AAD lookup errors, and should carry on with the rest', async () => {
    await db.collection('users').insertMany([
      { _id: 'erroring-user', name: 'Erroring User', disabled: true },
      { _id: 'missing-user', name: 'Missing User', disabled: true }
    ])

    const msGraph = mockMsGraph([], ['erroring-user'])

    await flagUsersWithoutAad({ db, logger, msGraph })

    const erroringUser = await db
      .collection('users')
      .findOne({ _id: 'erroring-user' })
    const missingUser = await db
      .collection('users')
      .findOne({ _id: 'missing-user' })

    expect(erroringUser.notInAAD).toBeUndefined()
    expect(missingUser.notInAAD).toBe(true)
    expect(logger.error).toHaveBeenCalled()
  })

  test('should not write anything when every disabled user is in AAD', async () => {
    await db
      .collection('users')
      .insertOne({ _id: 'disabled-in-aad', name: 'In AAD', disabled: true })

    const msGraph = mockMsGraph(['disabled-in-aad'])

    await flagUsersWithoutAad({ db, logger, msGraph })

    const user = await db
      .collection('users')
      .findOne({ _id: 'disabled-in-aad' })

    expect(user.notInAAD).toBeUndefined()
    expect(logger.info).not.toHaveBeenCalled()
  })
})
