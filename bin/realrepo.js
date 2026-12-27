#!/usr/bin/env node
import { trustSystemCertificates } from '../src/certificates.js';
import { run } from '../src/cli.js';

trustSystemCertificates();
process.exitCode = await run(process.argv.slice(2));
