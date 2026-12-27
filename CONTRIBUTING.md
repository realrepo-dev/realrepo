# Contributing

The most useful help is an example: an honest project that got a warning, or a fake that got none. There is an issue form for each.

## Changing the code

You need Node.js 22 or newer. There is nothing to install.

```bash
npm test                   # all tests, without network access
npm run build:extension    # puts the extension in dist/extension
```

- Rules live in `src/check.js` and `src/readme.js`, texts in `src/messages.js`, the extension in `extension/`.
- A new rule needs two tests: a fake it catches and an honest project it leaves alone.
- Use made-up names in tests and examples. Do not add real accounts to the code, not even suspicious ones.
- README files are hostile input. Keep patterns bounded; the "hostile input" test fails if one gets slow.
- Every text needs English and Greek. If you know only one, say so in the pull request.
- No dependencies. A tool that asks for trust should be easy to read in full.

## Words we choose

realrepo describes what it sees and lets people decide. It never calls a repo "safe", "malware" or "fake".
