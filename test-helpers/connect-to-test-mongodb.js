import { MongoClient } from 'mongodb'

import { config } from '#config/config.js'

/* @typedef mongo
 * @property {MongoClient} [client] - The MongoDB client instance.
 * @property {Db} [db] - The database instance.
 */
const mongo = {}

/**
 * Connects to the test file's own database in the MongoDB test container.
 * Note: Use the server and request decorators first to access the database if they are available. Otherwise, use this
 * function to connect directly to the test mongo instance.
 * @returns {Promise<{client: MongoClient, db: Db}>}
 */
async function connectToTestMongoDB() {
  if (!mongo.mongoClient) {
    const { mongoUrl, databaseName, mongoOptions } = config.get('mongo')

    mongo.mongoClient = new MongoClient(mongoUrl, mongoOptions)
    mongo.db = mongo.mongoClient.db(databaseName)

    await mongo.db.command({ ping: 1 })
  }

  return mongo
}

export { connectToTestMongoDB }
/**
 * @typedef {import('mongodb').Db} Db
 */
