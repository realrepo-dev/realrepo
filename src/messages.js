// Everything the command says, in English and Greek.

export const LANGS = ['en', 'el'];

export const messages = {
  en: {
    verdict: {
      warning: 'WARNING: do not download anything here before you verify it',
      caution: 'CHECK FIRST: some things look off',
      namesake: 'A much better-known project has this name',
      fork: 'This is a fork of another project',
      incomplete: 'The check could not be completed',
      clear: 'No warning signs found',
    },
    finding: {
      'download-without-source': (d) => `Offers a download from another site (${d.hosts.join(', ')}), but has no source code here`,
      'release-without-source': () => 'Offers downloads but has no source code here, so nobody can check what is inside',
      'archive-in-repo': () => 'The README links to a program or archive stored among the repo files, not to a release',
      'disable-protection': () => 'Asks you to turn off your antivirus or system protection',
      'archive-password': () => 'Gives a password for an archive, which stops antivirus from looking inside',
      'typed-badges': (d) => `Shows hand-typed numbers as badges: ${d.badges.join(', ')}`,
      'borrowed-brand': (d) => `Named after a ${d.brand} product, but this is not ${d.brand}'s account. Official site: ${d.site}`,
      'stars-without-forks': (d, n) => `${n(d.stars)} stars but ${n(d.forks)} forks, which is unusual`,
      'thin-owner': (d, n) => `The account ${d.login} has ${n(d.repos)} public repo(s) and ${n(d.followers)} follower(s)`,
      disowned: (d) => `The README of ${d.by} names this repo in a warning about copies`,
      'copied-readme': (d) => `${d.percent}% of the README matches the older ${d.from}, without being a fork`,
      'credits-original': (d) => `Its README mentions the better-known ${d.to}`,
      'best-known': (d) => `No better-known project named "${d.name}" was found`,
      'established-owner': (d, n) => `The account ${d.login} is well established (${n(d.followers)} followers)`,
      'new-repo': (d, n) => `The repo is ${n(d.days)} day(s) old`,
      'new-owner': (d, n) => `The account is ${n(d.days)} day(s) old`,
      renamed: (d) => `${d.from} now redirects to ${d.to}`,
      archived: () => 'The project is archived and no longer updated',
    },
    part: { owner: 'account', languages: 'source code', readme: 'README', search: 'projects with the same name', 'namesake-readme': 'README of similar projects' },
    ui: {
      why: 'Why', context: 'Good to know', better: 'You may be looking for', forkOf: 'Original project',
      missing: 'Could not check', stars: 'stars',
      disclaimer: 'These are signs, not proof. A clean result does not mean the software is safe.',
      nameTitle: (name) => `Best-known projects named "${name}"`,
      nameNone: (name) => `No project named "${name}" was found.`,
      nameHint: 'Most stars does not mean official. Check one with:',
      token: 'Set GITHUB_TOKEN to raise the limit.', retry: (t) => `Try again after ${t}.`,
    },
    error: {
      'bad-input': (d) => `Could not read "${d}". Give owner/repo, a GitHub link or a project name.`,
      'not-github': (d) => `Careful: this link goes to ${d}, not to github.com.`,
      'not-found': () => 'This repo does not exist, is private or was taken down.',
      'rate-limit': () => 'GitHub\'s request limit was reached.',
      'bad-token': () => 'GitHub rejected the GITHUB_TOKEN.',
      network: () => 'Could not reach GitHub. Check your connection.',
      certificate: () => 'The secure connection to GitHub could not be verified. An antivirus or company network may be checking it. Update Node.js to 24.5 or newer, or set NODE_USE_SYSTEM_CA=1.',
      http: () => 'GitHub returned an unexpected error. Try again later.',
      usage: (d) => d,
    },
    extension: {
      close: 'Close', again: 'Check again', checking: 'Checking…', language: 'Language',
      noRepo: 'Open a public GitHub repo to check it. If one is already open, reload the page.', failed: 'Something went wrong. Try again.',
      askTitle: 'Before realrepo starts checking',
      askLead: 'To check a repo, realrepo has to ask GitHub about it.',
      askPoints: [
        'It uses: the name of the public repo you are looking at on github.com, and of its owner.',
        'It sends them only to GitHub (api.github.com and raw.githubusercontent.com), to read public details of that repo and of projects with a similar name.',
        'It keeps results in this browser’s memory until you close it, and your choices on this computer.',
        'It ignores private repos and other sites. Nothing is sent to us, sold or shared.',
      ],
      agree: 'Agree and start', later: 'Not now', privacy: 'Privacy policy',
      ready: 'realrepo is on', readyText: 'Open a public GitHub repo. A bar appears on top only when something looks off. The toolbar button always shows the full result. Reload GitHub pages that were already open.',
      off: 'realrepo is off', offText: 'Nothing is sent and nothing is checked. To turn it on later, press the realrepo button in the toolbar.',
    },
    help: `realrepo: is this GitHub repo the real one?

Usage
  realrepo <owner/repo | GitHub link>   check a repo
  realrepo <name>                       list the best-known projects with that name

Options
  --json          machine-readable output
  --lang en|el    language (default: your system's)
  --no-color      plain text
  -h, --help      this help
  -v, --version   version

Exit codes
  0 no warning signs, 1 check first, 2 warning, 3 could not check

It only reads text and metadata from GitHub. It never downloads or runs what it checks.`,
  },
  el: {
    verdict: {
      warning: 'ΠΡΟΣΟΧΗ: μην κατεβάσεις τίποτα από εδώ πριν το επαληθεύσεις',
      caution: 'ΘΕΛΕΙ ΕΛΕΓΧΟ: κάποια πράγματα δεν δείχνουν σωστά',
      namesake: 'Υπάρχει πολύ πιο γνωστό project με αυτό το όνομα',
      fork: 'Είναι fork (αντίγραφο) άλλου project',
      incomplete: 'Ο έλεγχος δεν ολοκληρώθηκε',
      clear: 'Δεν βρέθηκαν προειδοποιητικά σημάδια',
    },
    finding: {
      'download-without-source': (d) => `Δίνει λήψη από άλλη σελίδα (${d.hosts.join(', ')}), αλλά εδώ δεν υπάρχει πηγαίος κώδικας`,
      'release-without-source': () => 'Δίνει αρχεία για λήψη χωρίς πηγαίο κώδικα, άρα κανείς δεν μπορεί να ελέγξει τι περιέχουν',
      'archive-in-repo': () => 'Το README οδηγεί σε πρόγραμμα ή συμπιεσμένο αρχείο μέσα στο repo και όχι σε επίσημη έκδοση (release)',
      'disable-protection': () => 'Ζητά να κλείσεις το antivirus ή την προστασία του συστήματος',
      'archive-password': () => 'Δίνει κωδικό για συμπιεσμένο αρχείο, κάτι που εμποδίζει το antivirus να δει τι έχει μέσα',
      'typed-badges': (d) => `Δείχνει αριθμούς γραμμένους με το χέρι σαν badges: ${d.badges.join(', ')}`,
      'borrowed-brand': (d) => `Έχει όνομα προϊόντος της ${d.brand}, αλλά ο λογαριασμός δεν είναι δικός της. Επίσημη σελίδα: ${d.site}`,
      'stars-without-forks': (d, n) => `${n(d.stars)} αστέρια αλλά ${n(d.forks)} forks, κάτι ασυνήθιστο`,
      'thin-owner': (d, n) => `Ο λογαριασμός ${d.login} έχει δημόσια repos: ${n(d.repos)}, followers: ${n(d.followers)}`,
      disowned: (d) => `Το README του ${d.by} αναφέρει αυτό το repo σε προειδοποίηση για αντίγραφα`,
      'copied-readme': (d) => `Το ${d.percent}% του README είναι ίδιο με το παλιότερο ${d.from}, χωρίς να είναι fork του`,
      'credits-original': (d) => `Το README του αναφέρει το πιο γνωστό ${d.to}`,
      'best-known': (d) => `Δεν βρέθηκε πιο γνωστό project με το όνομα «${d.name}»`,
      'established-owner': (d, n) => `Ο λογαριασμός ${d.login} είναι καθιερωμένος (${n(d.followers)} followers)`,
      'new-repo': (d, n) => `Ηλικία του repo σε ημέρες: ${n(d.days)}`,
      'new-owner': (d, n) => `Ηλικία του λογαριασμού σε ημέρες: ${n(d.days)}`,
      renamed: (d) => `Το ${d.from} ανακατευθύνει πλέον στο ${d.to}`,
      archived: () => 'Το project έχει αρχειοθετηθεί και δεν ενημερώνεται πια',
    },
    part: { owner: 'λογαριασμός', languages: 'πηγαίος κώδικας', readme: 'README', search: 'projects με το ίδιο όνομα', 'namesake-readme': 'README παρόμοιων projects' },
    ui: {
      why: 'Γιατί', context: 'Χρήσιμο να ξέρεις', better: 'Μάλλον ψάχνεις αυτό', forkOf: 'Αρχικό project',
      missing: 'Δεν μπόρεσα να ελέγξω', stars: 'αστέρια',
      disclaimer: 'Είναι ενδείξεις, όχι αποδείξεις. Ένα καθαρό αποτέλεσμα δεν σημαίνει ότι το λογισμικό είναι ασφαλές.',
      nameTitle: (name) => `Τα πιο γνωστά projects με το όνομα «${name}»`,
      nameNone: (name) => `Δεν βρέθηκε project με το όνομα «${name}».`,
      nameHint: 'Τα πολλά αστέρια δεν σημαίνουν ότι είναι το επίσημο. Έλεγξε ένα με:',
      token: 'Όρισε το GITHUB_TOKEN για μεγαλύτερο όριο.', retry: (t) => `Δοκίμασε ξανά μετά τις ${t}.`,
    },
    error: {
      'bad-input': (d) => `Δεν κατάλαβα το «${d}». Δώσε owner/repo, σύνδεσμο GitHub ή όνομα project.`,
      'not-github': (d) => `Προσοχή: ο σύνδεσμος πάει στο ${d}, όχι στο github.com.`,
      'not-found': () => 'Αυτό το repo δεν υπάρχει, είναι ιδιωτικό ή έχει κατέβει.',
      'rate-limit': () => 'Εξαντλήθηκε το όριο αιτημάτων του GitHub.',
      'bad-token': () => 'Το GitHub απέρριψε το GITHUB_TOKEN.',
      network: () => 'Δεν μπόρεσα να συνδεθώ στο GitHub. Έλεγξε τη σύνδεσή σου.',
      certificate: () => 'Δεν επαληθεύτηκε η ασφαλής σύνδεση με το GitHub. Ίσως την ελέγχει κάποιο antivirus ή εταιρικό δίκτυο. Ενημέρωσε το Node.js στην έκδοση 24.5 ή νεότερη, ή όρισε NODE_USE_SYSTEM_CA=1.',
      http: () => 'Το GitHub επέστρεψε απρόσμενο σφάλμα. Δοκίμασε ξανά αργότερα.',
      usage: (d) => d,
    },
    extension: {
      close: 'Κλείσιμο', again: 'Νέος έλεγχος', checking: 'Γίνεται έλεγχος…', language: 'Γλώσσα',
      noRepo: 'Άνοιξε ένα δημόσιο GitHub repo για να το ελέγξεις. Αν είναι ήδη ανοιχτό, ανανέωσε τη σελίδα.', failed: 'Κάτι πήγε στραβά. Δοκίμασε ξανά.',
      askTitle: 'Πριν ξεκινήσει το realrepo',
      askLead: 'Για να ελέγξει ένα repo, το realrepo πρέπει να ρωτήσει το GitHub γι’ αυτό.',
      askPoints: [
        'Χρησιμοποιεί: το όνομα του δημόσιου repo που βλέπεις στο github.com και του ιδιοκτήτη του.',
        'Τα στέλνει μόνο στο GitHub (api.github.com και raw.githubusercontent.com), για να διαβάσει δημόσια στοιχεία για το repo και για projects με παρόμοιο όνομα.',
        'Κρατά τα αποτελέσματα στη μνήμη του browser μέχρι να τον κλείσεις, και τις επιλογές σου σε αυτόν τον υπολογιστή.',
        'Αγνοεί τα ιδιωτικά repos και τις άλλες σελίδες. Δεν στέλνει τίποτα σε εμάς, δεν πουλά και δεν μοιράζεται δεδομένα.',
      ],
      agree: 'Συμφωνώ, ξεκίνα', later: 'Όχι τώρα', privacy: 'Πολιτική απορρήτου',
      ready: 'Το realrepo ξεκίνησε', readyText: 'Άνοιξε ένα δημόσιο GitHub repo. Μια γραμμή εμφανίζεται στην κορυφή μόνο όταν κάτι δεν δείχνει σωστό. Το κουμπί της επέκτασης δείχνει πάντα όλο το αποτέλεσμα. Ανανέωσε όσες σελίδες GitHub ήταν ήδη ανοιχτές.',
      off: 'Το realrepo είναι κλειστό', offText: 'Δεν στέλνει και δεν ελέγχει τίποτα. Για να το ανοίξεις αργότερα, πάτησε το κουμπί realrepo στη γραμμή εργαλείων.',
    },
    help: `realrepo: είναι αυτό το GitHub repo το αυθεντικό;

Χρήση
  realrepo <owner/repo | σύνδεσμος GitHub>   έλεγχος ενός repo
  realrepo <όνομα>                           τα πιο γνωστά projects με αυτό το όνομα

Επιλογές
  --json          αποτέλεσμα για προγράμματα
  --lang en|el    γλώσσα (προεπιλογή: του συστήματος)
  --no-color      χωρίς χρώματα
  -h, --help      αυτή η βοήθεια
  -v, --version   έκδοση

Κωδικοί εξόδου
  0 χωρίς προειδοποιητικά σημάδια, 1 θέλει έλεγχο, 2 προσοχή, 3 δεν έγινε ο έλεγχος

Διαβάζει μόνο κείμενο και στοιχεία από το GitHub. Δεν κατεβάζει ούτε εκτελεί αυτό που ελέγχει.`,
  },
};
