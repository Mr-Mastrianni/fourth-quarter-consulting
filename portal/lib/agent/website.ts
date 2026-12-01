import 'server-only'

/**
 * The public website (fourthquarterconsulting.net) is one page, index.html, in the GitHub repo.
 * The assistant reads it from GitHub and publishes edits as commits. Vercel then rebuilds the site
 * (automatically when the branch is the website project's production branch, or through SITE_DEPLOY_HOOK_URL).
 */
const REPO = () => process.env.GITHUB_REPO?.trim() || 'Mr-Mastrianni/fourth-quarter-consulting'
const BRANCH = () => process.env.SITE_BRANCH?.trim() || 'portal-app'
const PATH = () => process.env.SITE_PATH?.trim() || 'index.html'

export const websiteReady = () => !!process.env.GITHUB_TOKEN
export const websiteWhere = () => `${REPO()} · ${BRANCH()} · ${PATH()}`

type GhFile = { content: string; sha: string }

async function gh(path: string, init?: RequestInit) {
  const token = process.env.GITHUB_TOKEN
  if (!token) throw new Error('Website editing is not switched on yet. Add GITHUB_TOKEN in Vercel (see Settings).')
  const res = await fetch(`https://api.github.com/repos/${REPO()}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    signal: AbortSignal.timeout(30_000),
    cache: 'no-store',
  })
  if (res.status === 401 || res.status === 403) throw new Error('GitHub refused the token. Check GITHUB_TOKEN has Contents read and write on the repository.')
  if (res.status === 404) throw new Error(`GitHub could not find ${websiteWhere()}.`)
  if (res.status === 409) throw new Error('The website changed while saving. Ask again so the assistant can re-read it.')
  if (!res.ok) throw new Error(`GitHub error ${res.status}.`)
  return res.json()
}

export async function readWebsite(): Promise<GhFile> {
  const data = (await gh(`/contents/${encodeURIComponent(PATH())}?ref=${encodeURIComponent(BRANCH())}`)) as { content: string; sha: string; encoding: string }
  return { content: Buffer.from(data.content, 'base64').toString('utf8'), sha: data.sha }
}

/** Commits new page content. Returns the commit SHA and URL. */
export async function writeWebsite(content: string, sha: string, message: string, author: string) {
  const data = (await gh(`/contents/${encodeURIComponent(PATH())}`, {
    method: 'PUT',
    body: JSON.stringify({
      message: `${message}\n\nMade with the portal assistant by ${author}.`,
      content: Buffer.from(content, 'utf8').toString('base64'),
      sha,
      branch: BRANCH(),
    }),
  })) as { commit: { sha: string; html_url: string } }
  const hook = process.env.SITE_DEPLOY_HOOK_URL?.trim()
  if (hook?.startsWith('https://')) await fetch(hook, { method: 'POST', signal: AbortSignal.timeout(15_000) }).catch(() => null)
  return { commit: data.commit.sha, url: data.commit.html_url }
}

/** Applies exact find/replace edits. Every "find" must appear exactly once, so edits never land in the wrong place. */
export function applyEdits(content: string, edits: { find: string; replace: string }[]): { ok: true; content: string } | { ok: false; error: string } {
  let out = content
  for (const [i, e] of edits.entries()) {
    if (!e.find) return { ok: false, error: `Edit ${i + 1} has nothing to find.` }
    const first = out.indexOf(e.find)
    if (first === -1) return { ok: false, error: `Edit ${i + 1}: that text was not found on the page. Re-read the website and copy the exact text.` }
    if (out.indexOf(e.find, first + 1) !== -1) return { ok: false, error: `Edit ${i + 1}: that text appears more than once. Include more surrounding text so it is unique.` }
    out = out.slice(0, first) + e.replace + out.slice(first + e.find.length)
  }
  return { ok: true, content: out }
}
