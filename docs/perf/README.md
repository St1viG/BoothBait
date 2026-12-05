# Performance and accessibility measurements

Scripts that produced the numbers in `docs/FINDINGS.md` ("Performance and accessibility of the player app"). They are not part of the app and add no dependency to `frontend/`: install what they need in a scratch folder.

```sh
# 1. A scratch folder with the scripts and their two packages
mkdir perf && cp docs/perf/*.mjs perf/ && cd perf
npm init -y && npm i lighthouse@12 puppeteer-core

# 2. The app, built and served on a port of your own
cd ../frontend && npm run build && npx vite preview --port 5311 --strictPort &

# 3. Measure (CHROME_PATH defaults to Chrome in "Program Files"; Edge works too)
cd ../perf
CHROME_PATH="C:/Program Files/Google/Chrome/Application/chrome.exe" node flow.mjs http://localhost:5311 after1
node aggregate.mjs after        # medians of after1..after3
node kbd.mjs http://localhost:5311   # tab order and accessible names of every screen
```

- `flow.mjs` plays a whole first visit (scan the booth code, register, wait out the 15 s join window, first question) against the mock in a phone-sized page throttled to Slow 4G and 4x CPU, and runs Lighthouse (mobile, simulated Slow 4G and 4x CPU, all categories) on the welcome screen and on the battle screen. It takes about a minute.
- To compare with an older commit, build it elsewhere (`git archive <commit> frontend`, link `node_modules`, `npx vite build`) and serve it on a second port. Run both alternately, three times each, and compare medians: a single run varies by 10 % or more.
- `sizes.mjs` lists the rendered size of each module group per chunk. Copy it into `frontend/`, run `node sizes.mjs <outDir>` there and delete the copy.
- Do not stop browsers with `taskkill /IM chrome.exe`: that closes your own windows too. Stop the processes whose command line contains `puppeteer_dev_chrome_profile`.
- `npm ci` fails on Windows with `EPERM` on `rolldown-binding.win32-x64-msvc.node` while a `vite preview` of that folder is still running.
