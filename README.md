# realrepo

**Is this GitHub repo the real one?** A browser extension and a terminal command that warn you before you download from a copy.

[Ελληνικά](README.el.md)

![A red bar on top of a repo page warns not to download anything and lists the reasons: the download is on another site and there is no source code, 168 stars but no forks, an almost empty account, hand-typed install numbers](docs/example-en.png)

*A made-up repo, checked by the real extension.*

Fake repos borrow the name of a popular project or a well-known app, collect some stars and send you to a download page. One campaign used [about 7,600 of them](https://www.hexnode.com/threat-watch/fakegit-malware-github-repositories-smartloader-stealc/), another [292](https://arcticwolf.com/resources/blog/fake-github-repositories-deliver-boryptgrab-lineage-infostealer/).

realrepo reads what GitHub shows publicly, tells you what looks off and why, and points to the better-known project when there is one. No account, no tracking, no dependencies.

## Browser extension

For Chrome, Edge, Brave and other Chromium browsers. It is not in the store yet, so installing takes a minute:

1. Download `realrepo-extension.zip` from the [latest release](../../releases/latest) and unzip it into a folder you will keep.
2. Open `chrome://extensions` (or `edge://extensions`) and turn on **Developer mode**.
3. Choose **Load unpacked** and pick that folder.
4. Reload any GitHub page that was already open.

The first time, it tells you what it sends to GitHub and asks before it starts.

When a repo looks off, a bar appears on top of its page. When nothing looks off, the page stays as it is, because a green light would promise more than this tool knows. The toolbar button always shows the full result.

## Terminal command

You need [Node.js](https://nodejs.org) 22 or newer. It is not on npm yet, so download or clone this repo and run it from its folder:

```bash
node bin/realrepo.js owner/repo                      # or any GitHub link, or a "git clone ..." line
node bin/realrepo.js freefall                        # best-known projects with that name
node bin/realrepo.js owner/repo --json               # for scripts and coding agents
```

| Exit code | Meaning |
|---|---|
| 0 | No warning signs, or a plain fork |
| 1 | Check first, or a much better-known project has this name |
| 2 | Warning |
| 3 | The check could not be done |

The command trusts the certificates your system trusts, so it also works behind an antivirus that checks secure connections (Node.js 22.19, 24.5 or newer).

## What it looks at

| Strong signs | Weak signs |
|---|---|
| Download from another site, with no source code in the repo | Many stars and almost no forks |
| README copied from an older project without being a fork | Account with one or two repos and hardly any followers |
| The better-known project warns about this repo by name | Hand-typed download, install or rating badges |
| Asks you to turn off your antivirus | Named after a company's product, from another account |
| | Password for an archive, or a program stored among the repo files |

One weak sign alone never raises an alarm. A new repo or a new account is shown as context and does not count, because honest projects are new too and fake ones often use old accounts.

## What it cannot do

- **It does not say a repo is safe.** It does not scan code or programs for malware.
- It can miss a careful fake that ships real source code, and a real project whose account was taken over.
- It can be wrong about honest projects. Every sign is listed so you can judge for yourself.
- Its text rules understand mostly English READMEs.

## GitHub's limits

GitHub answers a limited number of questions from programs that are not signed in: 10 searches a minute and 60 other requests an hour, counted per internet connection.

- An ordinary repo takes 2 searches, so about 5 repos a minute, and none of the hourly requests.
- A repo that looks odd usually takes up to 2 of the hourly requests as well.
- When a limit is reached, the result says what could not be checked and when to try again. It never turns into "no warning signs".

In the terminal, set `GITHUB_TOKEN` to raise the limits. It is sent only to `api.github.com`, and a token with no permissions is enough. The extension does not use tokens.

## Privacy

It contacts only `api.github.com` and `raw.githubusercontent.com`. It never downloads or runs what it checks, never opens the outside links it finds, and collects nothing.

The extension runs only on `github.com` and checks only public repos. It keeps up to 200 results in memory so it does not ask GitHub again, and they are gone when you close the browser. See the [privacy policy](PRIVACY.md).

realrepo is an independent project. It is not made by, or connected to, GitHub.

## Contributing

Found an honest project with a warning, or a fake without one? [Tell us](../../issues/new/choose): that is how the rules get better. To change the code, see [CONTRIBUTING.md](CONTRIBUTING.md).

MIT licence.
