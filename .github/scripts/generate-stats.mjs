import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'

const token = process.env.GITHUB_TOKEN
if (!token) throw new Error('GITHUB_TOKEN is required')
const login = process.env.PROFILE_LOGIN || 'asots'
const headers = {
  Authorization: `Bearer ${token}`,
  Accept: 'application/vnd.github+json',
  'User-Agent': 'asots-profile-stats',
}

async function api(path) {
  const res = await fetch(`https://api.github.com${path}`, { headers })
  if (!res.ok) throw new Error(`${path}: ${res.status} ${await res.text()}`)
  return res.json()
}

const user = await api(`/users/${login}`)
const repos = await api(`/users/${login}/repos?per_page=100&type=owner`)
let contributions = null
try {
  const gql = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      query: `query($login: String!) { user(login: $login) { contributionsCollection { contributionCalendar { totalContributions } } } }`,
      variables: { login },
    }),
  })
  const body = await gql.json()
  contributions = body.data?.user?.contributionsCollection?.contributionCalendar?.totalContributions ?? null
} catch {
  contributions = null
}

const publicRepos = user.public_repos ?? repos.length
const followers = user.followers ?? 0
const since = String(user.created_at || '').slice(0, 4) || '—'
const contributionText = contributions === null ? '—' : Number(contributions).toLocaleString('en-US')
const today = new Date().toISOString().slice(0, 10)

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="250" viewBox="0 0 640 250" role="img" aria-label="GitHub stats for ${login}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="640" y2="250" gradientUnits="userSpaceOnUse">
      <stop stop-color="#0b1220"/>
      <stop offset="1" stop-color="#101a31"/>
    </linearGradient>
    <linearGradient id="accent" x1="0" y1="0" x2="0" y2="250" gradientUnits="userSpaceOnUse">
      <stop stop-color="#22d3ee"/>
      <stop offset="1" stop-color="#8b5cf6"/>
    </linearGradient>
    <radialGradient id="glow" cx="0" cy="0" r="1" gradientTransform="translate(570 25) rotate(90) scale(180)" gradientUnits="userSpaceOnUse">
      <stop stop-color="#22d3ee" stop-opacity="0.18"/>
      <stop offset="1" stop-color="#22d3ee" stop-opacity="0"/>
    </radialGradient>
    <filter id="blur"><feGaussianBlur stdDeviation="24"/></filter>
  </defs>
  <rect width="640" height="250" rx="20" fill="url(#bg)"/>
  <circle cx="570" cy="25" r="180" fill="url(#glow)" filter="url(#blur)"/>
  <g opacity="0.12" stroke="#38bdf8" stroke-width="1">
    <path d="M0 52H640M0 112H640M0 172H640"/>
    <path d="M80 0V250M240 0V250M400 0V250M560 0V250"/>
  </g>
  <rect x="0.5" y="0.5" width="639" height="249" rx="19.5" fill="none" stroke="#26344c" stroke-opacity="0.65"/>
  <text x="28" y="42" fill="#67e8f9" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="11" letter-spacing="2.5">GITHUB / SNAPSHOT</text>
  <text x="28" y="68" fill="#e2e8f0" font-family="Inter, Segoe UI, PingFang SC, Microsoft YaHei, sans-serif" font-size="17" font-weight="600">asots · DeepSeek Harness</text>
  <g font-family="Inter, Segoe UI, PingFang SC, Microsoft YaHei, sans-serif">
    <g transform="translate(28 88)">
      <rect width="132" height="82" rx="12" fill="#0f1a2e" stroke="#263a55"/>
      <text x="12" y="22" fill="#64748b" font-size="10" letter-spacing="1.5">REPOS</text>
      <text x="12" y="54" fill="#67e8f9" font-size="26" font-weight="700">${publicRepos}</text>
    </g>
    <g transform="translate(184 88)">
      <rect width="132" height="82" rx="12" fill="#0f1a2e" stroke="#263a55"/>
      <text x="12" y="22" fill="#64748b" font-size="10" letter-spacing="1.5">FOLLOWERS</text>
      <text x="12" y="54" fill="#a5b4fc" font-size="26" font-weight="700">${followers}</text>
    </g>
    <g transform="translate(340 88)">
      <rect width="132" height="82" rx="12" fill="#0f1a2e" stroke="#263a55"/>
      <text x="12" y="22" fill="#64748b" font-size="10" letter-spacing="1.5">CONTRIB / YR</text>
      <text x="12" y="54" fill="#c4b5fd" font-size="26" font-weight="700">${contributionText}</text>
    </g>
    <g transform="translate(496 88)">
      <rect width="132" height="82" rx="12" fill="#0f1a2e" stroke="#263a55"/>
      <text x="12" y="22" fill="#64748b" font-size="10" letter-spacing="1.5">SINCE</text>
      <text x="12" y="54" fill="#f0abfc" font-size="26" font-weight="700">${since}</text>
    </g>
  </g>
  <text x="28" y="206" fill="#64748b" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="10">updated ${today} · github.com/${login}</text>
  <text x="28" y="228" fill="#94a3b8" font-family="Inter, Segoe UI, PingFang SC, Microsoft YaHei, sans-serif" font-size="11">Long-term focus on performance, interaction, and maintainability of desktop AI tools.</text>
</svg>
`

const out = process.env.STATS_OUTPUT || 'assets/stats-en.svg'
mkdirSync(dirname(out), { recursive: true })
writeFileSync(out, svg, 'utf8')
console.log(`wrote ${out} (${svg.length} bytes)`)
