// Local inference runs on the owner's device. Store only the resulting text and
// minimal metadata. No model service has access to this endpoint.
async function draftsApi(request, db, url, send) {
  try {
    await db.prepare(`CREATE TABLE IF NOT EXISTS ai_drafts(
      id TEXT PRIMARY KEY, project TEXT, title TEXT, engine TEXT,
      answer TEXT, created INTEGER, taskrev INTEGER
    )`).run()
    if (request.method === 'GET') {
      const rows = await db.prepare(
        'SELECT * FROM ai_drafts ORDER BY created DESC LIMIT 50'
      ).all()
      return send({drafts: rows.results})
    }
    const headers = request.headers
    if (request.method !== 'POST' || headers.get('Origin') !== url.origin ||
        headers.get('X-BriefHarbor') !== 'draft' || headers.get('Content-Type') !== 'application/json')
      return send({}, 403)
    const size = Number(headers.get('Content-Length'))
    if (!size || size > 65536) return send({}, 413)
    const data = await request.json().catch(()=>null)
    if (!data || typeof data.id !== 'string' || !/^[a-f0-9-]{36}$/.test(data.id)) return send({},400)
    if (data.delete === true) {
      await db.prepare('DELETE FROM ai_drafts WHERE id=?').bind(data.id).run()
      return send({ok:true})
    }
    if (typeof data.project !== 'string' || !/^(custom|(task|job|brief)-[1-9][0-9]{0,12})$/.test(data.project) ||
        !['browser','smol'].includes(data.engine) ||
        typeof data.title !== 'string' || !data.title.trim() || data.title.length>140 ||
        typeof data.answer !== 'string' || !data.answer.trim() || data.answer.length>15000)
      return send({},400)
    const rev = Number.isSafeInteger(data.taskrev) ? data.taskrev : 0
    await db.batch([
      db.prepare('INSERT OR IGNORE INTO ai_drafts(id,project,title,engine,answer,created,taskrev) VALUES(?,?,?,?,?,?,?)')
        .bind(data.id, data.project, data.title.trim(), data.engine, data.answer.trim(), Date.now(), rev),
      db.prepare('DELETE FROM ai_drafts WHERE id NOT IN (SELECT id FROM ai_drafts ORDER BY created DESC LIMIT 50)')
    ])
    return send({ok:true})
  } catch {
    return send({},503)
  }
}
