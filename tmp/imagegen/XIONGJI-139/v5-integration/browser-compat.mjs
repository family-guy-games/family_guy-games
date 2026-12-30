// Local Chrome compatibility for the unchanged npm test suite. OOP srcdoc
// initialization can precede Playwright touch emulation / addInitScript hooks.
// Keep frames in the same renderer while retaining their HTML sandbox.
const {chromium}=await import(new URL('../../../../games/lengmian-junman/node_modules/playwright-core/index.mjs',import.meta.url))
const launch=chromium.launch.bind(chromium)
chromium.launch=options=>launch({...options,args:[...(options?.args||[]),'--disable-site-isolation-trials']})
