const fs = require('fs')
const path = require('path')
const low = require('lowdb')
const FileSync = require('lowdb/adapters/FileSync')

let db = null

function initDB (app) {
  if (db) return db
  
  const userData = app.getPath('userData')
  const dbPath = path.join(userData, 'copied.json')

  if (!fs.existsSync(userData)) {
    fs.mkdirSync(userData)
  }

  if (!fs.existsSync(dbPath)) {
    fs.writeFileSync(dbPath, '{}')
  }

  const adapter = new FileSync(dbPath)
  db = low(adapter)

  db.defaults({ copied: [], autoLaunch: true, firstTime: false, copiedQty: 10 })
    .write()
  
  return db
}

function getDB () {
  return db
}

module.exports = { initDB, getDB }
