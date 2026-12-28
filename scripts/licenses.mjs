import { appendFile, readFile } from 'node:fs/promises'

// Keep third-party notices with the HTML even when it is copied out of dist.
const notices = await readFile('dist/.vite/license.md', 'utf8')
await appendFile('dist/index.html', '\n<!--\n' + notices.replaceAll('-->', '--&gt;') + '\n-->\n')
