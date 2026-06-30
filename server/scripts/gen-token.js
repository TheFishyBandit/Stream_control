#!/usr/bin/env node
// Prints a fresh random token to hand out to a new moderator.
// Add it to tokens.json as: { "token": "<printed value>", "label": "<mod name>" }
const crypto = require('crypto');

console.log(crypto.randomBytes(24).toString('base64url'));
