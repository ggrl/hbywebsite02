// Sets the admin password. Usage: npm run set-password
// For automation the password can come from ADMIN_PASSWORD instead of the prompt.
import path from 'node:path';
import readline from 'node:readline';
import { openDb } from '../src/db.js';
import { setPassword } from '../src/auth.js';

const MIN_LENGTH = 10;

function ask(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  // Hide typed characters: only the question itself is written to the terminal.
  rl._writeToOutput = (s) => {
    if (s.startsWith(question)) process.stdout.write(question);
  };
  return new Promise((resolve) =>
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write('\n');
      resolve(answer);
    }),
  );
}

let password = process.env.ADMIN_PASSWORD;
if (!password) {
  password = await ask('Neues Admin-Passwort: ');
  const repeat = await ask('Passwort wiederholen: ');
  if (password !== repeat) {
    console.error('Die Passwörter stimmen nicht überein.');
    process.exit(1);
  }
}
if (password.length < MIN_LENGTH) {
  console.error(`Das Passwort muss mindestens ${MIN_LENGTH} Zeichen lang sein.`);
  process.exit(1);
}

const db = openDb(path.resolve(process.env.DATA_DIR || 'data'));
await setPassword(db, password);
// Existing logins end, so an old password cannot stay in use.
db.prepare('DELETE FROM sessions').run();
db.close();
console.log('Das Passwort wurde gespeichert. Alle bestehenden Anmeldungen wurden beendet.');
