/**
 * Relais local vers OpenRouter (serveur de développement et `vite preview`).
 *
 * La clé reste côté serveur : elle est lue dans `.env.local` (OPENROUTER_API_KEY, sans préfixe VITE_)
 * et n'est jamais envoyée au navigateur. Le navigateur ne choisit ni le modèle ni les réglages :
 * il envoie seulement les messages et le schéma de réponse attendu.
 *
 *   GET  /api/ia/statut   → { actif, modele }
 *   POST /api/ia          → flux SSE d'OpenRouter (chat/completions, stream: true)
 */
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'

/**
 * Modèles gratuits par défaut : le premier, puis deux secours si le premier est saturé.
 * Mesuré le 27/11/2026 sur l'alerte Durban : ERNIE 5.5 Flash 5,9 s (9 citations), Nemotron 3.5 Super 6,6 s (3 citations).
 */
export const MODELES_PAR_DEFAUT = ['baidu/ernie-5.5-flash-preview:free', 'nvidia/nemotron-3.5-super-vl:free', 'google/gemma-4-31b-it:free']

const URL_OPENROUTER = 'https://openrouter.ai/api/v1/chat/completions'
const TAILLE_MAX = 400_000 // octets acceptés depuis le navigateur

function lireCorps(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let n = 0
    const parts: Buffer[] = []
    req.on('data', (c: Buffer) => {
      n += c.length
      if (n > TAILLE_MAX) {
        reject(new Error('requête trop volumineuse'))
        req.destroy()
      } else parts.push(c)
    })
    req.on('end', () => resolve(Buffer.concat(parts).toString('utf8')))
    req.on('error', reject)
  })
}

const json = (res: ServerResponse, code: number, body: unknown) => {
  res.statusCode = code
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.end(JSON.stringify(body))
}

export function iaProxy(env: Record<string, string | undefined>): Plugin {
  const cle = env.OPENROUTER_API_KEY?.trim()
  // Adresse compatible OpenAI facultative (passerelle locale, tests) ; OpenRouter par défaut.
  const url = env.OPENROUTER_BASE_URL?.trim() ? `${env.OPENROUTER_BASE_URL.trim().replace(/\/$/, '')}/chat/completions` : URL_OPENROUTER
  const modeles = (env.OPENROUTER_MODEL?.trim() ? env.OPENROUTER_MODEL.split(',') : MODELES_PAR_DEFAUT).map((m) => m.trim()).filter(Boolean)

  const handler = async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const chemin = req.url ?? ''
    if (!chemin.startsWith('/api/ia')) return next()
    if (chemin.startsWith('/api/ia/statut')) return json(res, 200, { actif: !!cle, modele: modeles[0] })
    if (req.method !== 'POST') return json(res, 405, { erreur: 'méthode non autorisée' })
    if (!cle) return json(res, 503, { erreur: 'Clé OpenRouter absente : ajoutez OPENROUTER_API_KEY dans .env.local puis relancez npm run dev.' })

    let corps: { messages?: unknown; schema?: unknown }
    try {
      corps = JSON.parse(await lireCorps(req))
    } catch (e) {
      return json(res, 400, { erreur: (e as Error).message || 'corps illisible' })
    }
    if (!Array.isArray(corps.messages) || corps.messages.length === 0) return json(res, 400, { erreur: 'messages manquants' })

    const abort = new AbortController()
    res.on('close', () => abort.abort())
    let amont: Response
    try {
      amont = await fetch(url, {
        method: 'POST',
        signal: abort.signal,
        headers: { Authorization: `Bearer ${cle}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: modeles[0],
          ...(modeles.length > 1 ? { models: modeles.slice(0, 3) } : {}),
          messages: corps.messages,
          stream: true,
          temperature: 0.2,
          max_tokens: 6000,
          // Sans raisonnement : sinon Nemotron épuise les tokens à réfléchir (40 s, aucune réponse).
          reasoning: { enabled: false },
          response_format: corps.schema
            ? { type: 'json_schema', json_schema: { name: 'analyse_de_crise', strict: true, schema: corps.schema } }
            : { type: 'json_object' },
        }),
      })
    } catch (e) {
      if (abort.signal.aborted) return
      return json(res, 502, { erreur: `OpenRouter injoignable : ${(e as Error).message}` })
    }
    if (!amont.ok || !amont.body) {
      const t = await amont.text().catch(() => '')
      let msg = t
      try {
        msg = JSON.parse(t)?.error?.message ?? t
      } catch {
        /* texte brut */
      }
      return json(res, amont.status || 502, { erreur: `OpenRouter ${amont.status} : ${String(msg).slice(0, 300)}` })
    }
    res.statusCode = 200
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8')
    res.setHeader('Cache-Control', 'no-cache')
    const lecteur = amont.body.getReader()
    try {
      for (;;) {
        const { done, value } = await lecteur.read()
        if (done) break
        res.write(value)
      }
    } catch {
      /* client parti */
    }
    res.end()
  }

  return {
    name: 'technopuce-ia-proxy',
    configureServer(server) {
      server.middlewares.use(handler)
    },
    configurePreviewServer(server) {
      server.middlewares.use(handler)
    },
  }
}
