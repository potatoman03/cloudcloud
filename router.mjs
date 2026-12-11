// Pure routing proposals. The caller owns authorization, billing, deduplication
// and execution. No inspector state or records from other projects are used.
const running = /^(?:active|running|in progress|working|streaming|busy|queued)$/i
const question = /^(?:what|which|who|where|why|when|how|did|does|is|are|has|have (?:we|you|they)|show me|summari[sz]e|status|progress|any updates?)\b/i
const statusRequest = /^(?:please\s+)?(?:(?:can|could|will|would) you\s+)?(?:show me|tell me|give me (?:an? |the )?(?:status|update|summary|latest)|summari[sz]e|report (?:back )?on)\b/i
const unresolvedFollowUp = /^(?:(?:please|now|then|also)\s+)*(?:continue|resume|retry|stop|cancel|yes|no|keep going|try again|(?:fix|change|make|test|review|redo|update|revert)\s+(?:it|them|both|that|those))\b/i
const pullRequests = text => Array.from(text.matchAll(/\b(?:PR|pull request)\s*#?\s*(\d+)\b/gi), match => match[1])
const followUp = /\b(?:that|those|both|same|again|it|these|this|them|the other|the last|previous|above|which one|the result|the candidate)\b|^(?:continue|resume|retry|stop|cancel|yes|no|keep going|try again)\b/i
const providerName = /\b(codex|claude|antigravity|agy|devin)\b/i
const requestAgent = /(?:^(?:please )?@?|\b(?:to|with|using|via|by|have|ask|use|get|let|switch|delegate|handoff|sub-?agent|assign|spawn|run|on) @?|@)(codex|claude|antigravity|agy|devin)\b/i
const separate = /\b(?:in parallel|parallel|separately|sub[- ]?agent|separate (?:task|thread|agent)|new (?:child|agent|thread|task)|child (?:thread|task|agent)|independently)\b/i
// Preserve "in parallel" in the new clause. It changes the routing decision.
const separator = /(?:;\s*|\n+|,\s+(?=in parallel\b)|\s+(?:and(?: then)?|also|then)\s+|\s+(?=in parallel\b))(?=(?:please |also )?(?:(?:in parallel|separately)[,:]? )?(?:fix|implement|add|change|build|write|update|remove|create|audit|review|test|check|redesign|debug|have|ask|use|switch|spawn|assign|delegate|@?(?:codex|claude|antigravity|agy|devin))\b)/i

function requestedProvider(text) {
  const explicit = text.replace(/^(?:in parallel|separately)[,:]?\s+/i, '').match(requestAgent)
  const provider = (explicit || (separate.test(text) && text.match(providerName)))?.[1]?.toLowerCase()
  return provider === 'agy' ? 'antigravity' : provider ?? null
}

const common = new Set(('a an the for of to in on with at by and or our my your please can could you we try get do make change update fix add create build new implement remove test tests qa review check run start continue resume thread task work now switch handoff hand off via by using with delegate assign code parallel separately separate agent subagent child independently more less it this that those these again have ask let use using both').split(' '))

const normalized = s => s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
const keywords = s => new Set(normalized(s).split(' ').filter(w => w.length > 1 && !common.has(w) && !providerName.test(w)))
const shortTitle = text => Array.from(text.replace(/\s+/g, ' ').trim()).slice(0, 80).join('')

function rank(text, threads) {
  const phrase = ' ' + normalized(text) + ' '
  const words = keywords(text)
  const references = new Set(pullRequests(text))
  return threads.map(thread => {
    const labels = [thread.title, ...(thread.aliases || [])]
    // An explicit PR number is stronger than lexical overlap on the word "PR".
    if (references.size) {
      const matched = labels.some(label => pullRequests(label).some(id => references.has(id)))
      return {thread,score:matched ? 1 : 0}
    }
    const exact = labels.map(normalized).filter(label => label.length > 1 && phrase.includes(' ' + label + ' '))
    const vocabulary = keywords(labels.join(' '))
    const hits = [...words].filter(word => vocabulary.has(word))
    // Full artifact names outrank fuzzy title matches. Equal scores remain
    // unresolved instead of letting array order select a writer.
    const score = exact.length ? 1000 + Math.max(...exact.map(s => s.split(' ').length)) : hits.length
    return { thread, score }
  }).filter(candidate => candidate.score > 0).sort((a,b) => b.score - a.score)
}

/**
 * route({projectId, text, threads, threadId?, replyToThreadId?, recentThreadId?})
 * Threads require id, projectId, title and may include aliases, provider, status.
 * threadId means a direct message to a worker. recentThreadId is the last
 * relevant project outcome, never the worker currently open in the inspector.
 */
export function route({ projectId, text, threads = [], threadId, replyToThreadId, recentThreadId }) {
  if (projectId == null || projectId === '' || typeof text !== 'string' || !text.trim()) throw new TypeError('A project and non-empty message are required')
  const local = threads.filter(t => t.projectId === projectId && t.id != null)
  const lookup = id => local.find(t => t.id === id)
  const message = text.trim()

  function decide(input, previous = lookup(recentThreadId)) {
    const base = { threadId: null, parentThreadId: null, provider: null, candidateIds: [], tasks: [], text: input, title: shortTitle(input), readOnly: false }
    const inspect = (reason, candidates = []) => ({ ...base, action: 'inspect', reason, readOnly: true, candidateIds: candidates.map(t => t.id) })
    const provider = requestedProvider(input.replace(/^(?:\/new|new thread)\b[:\s]*/i, ''))
    const target = (thread, reason) => {
      if (separate.test(input)) {
        return { ...base, action: 'create', provider, parentThreadId: thread.id, reason: 'Separate child task requested' }
      }
      // The logical thread owns history. A provider change may start a new
      // runtime session, but must not fork the user's conversation.
      return {
        ...base, action: running.test(thread.status) ? 'steer' : 'continue',
        threadId: thread.id, title: thread.title, provider: provider ?? thread.provider ?? null,
        reason: provider ? 'Requested provider in the existing thread' : reason,
      }
    }
    if (threadId != null) return lookup(threadId) ? target(lookup(threadId), 'Direct worker message') : inspect('Thread unavailable in this project')

    const mention = input.match(/^(?:\/thread\s+|@)([\w.-]+(?::[\w.-]+)*)(?=[,:\s]|$)/i)
    if (mention && (lookup(mention[1]) || !/^@(codex|claude|devin|antigravity|agy)$/i.test(mention[0]))) {
      const direct = lookup(mention[1])
      return direct ? target(direct, 'Explicit thread reference') : inspect('Thread unavailable in this project')
    }
    if (/^(?:\/thread\b|@[^\s]+)/i.test(input) && !mention) return inspect('Invalid thread reference')
    const fresh = /^(?:\/new|new thread)\b[:\s]*/i
    const body = input.replace(fresh, '')
    if (!body) return inspect('A task description is required')
    if (fresh.test(input)) return { ...base, text: body, title: shortTitle(body), action: 'create', provider, reason: 'New thread requested' }

    const reply = lookup(replyToThreadId)
    if (replyToThreadId != null) return reply ? target(reply, 'Reply to a worker question') : inspect('Reply target unavailable in this project')
    const ranked = rank(body, local)
    const tied = ranked.filter(item => item.score === ranked[0].score).map(item => item.thread)
    const recent = previous
    const context = followUp.test(body) || separate.test(body) || (provider && !keywords(body).size) ? recent : null
    const unmatchedPR = !tied.length && pullRequests(body).length > 0
    const owner = tied[0] || (unmatchedPR ? null : context)
    if (question.test(body) || statusRequest.test(body) || (/\?\s*$/.test(body) && !/^(?:can|could|would|will) you\b/i.test(body))) {
      const evidence = unmatchedPR ? null : (owner || recent)
      return { ...base, action: 'answer', readOnly: true, threadId: tied.length > 1 ? null : evidence?.id ?? null,
        candidateIds: tied.length ? tied.map(t => t.id) : evidence ? [evidence.id] : [], reason: 'Use project evidence without starting a worker' }
    }
    if (unmatchedPR) return inspect('No matching pull request in this project')
    if (tied.length > 1) return inspect('Several project threads match. Check ownership before writing.', tied)
    if (owner) return target(owner, tied.length ? 'Matched project thread or artifact' : 'Follow-up to a project outcome')
    if (unresolvedFollowUp.test(body)) return inspect('No verified project target for this follow-up')
    return { ...base, action: 'create', provider, reason: 'New project task' }
  }

  const pinned = threadId != null || replyToThreadId != null || /^(?:\/thread\b|\/new\b|new thread\b|@(?!(?:codex|claude|agy|antigravity|devin)\b))/i.test(message)
  // Keep a question intact. A coordinated clause in a status query is not
  // authorization to start a second worker.
  const inquiry = question.test(message) || statusRequest.test(message)
  const parts = pinned || inquiry ? [message] : message.split(separator).map(s => s.trim()).filter(Boolean)
  if (parts.length < 2) return decide(message)
  const tasks = []
  const byOwner = new Map()
  let previous = lookup(recentThreadId)
  for (const part of new Set(parts)) {
    const task = decide(part, previous)
    // A follow-up in the same message must never inherit the inspector's or
    // an unrelated earlier conversation's context.
    previous = lookup(task.threadId ?? task.parentThreadId) ?? null
    if (task.threadId != null && !task.readOnly) {
      const first = byOwner.get(task.threadId)
      if (first && first.provider === task.provider) {
        first.text += '\n' + part
        first.reason = 'Combined instructions for the same worker'
        continue
      }
      byOwner.set(task.threadId, task)
    }
    tasks.push(task)
  }
  if (tasks.length === 1) return { ...tasks[0], text: message }
  return { action: 'split', threadId: null, parentThreadId: null, provider: null, title: shortTitle(message), text: message,
    candidateIds: [], tasks, readOnly: tasks.every(task => task.readOnly), reason: 'Separate assignments in one project message' }
}
